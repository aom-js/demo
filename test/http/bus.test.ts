/** Настоящий NATS: отправку делает отдельный процесс `worker`, код запрашивает служба `auth`. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { unlink } from "node:fs/promises";
import { LoginTypes } from "@/common/types";
import { config } from "@/config/config";
import { db } from "@/config/db";
import { LoginsSecrets } from "@/entities";
import { PusherIsolator } from "@/isolators/pusher";
import { router } from "@/modules/auth/router";
import { Auth } from "@/modules/auth/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { world } from "~test/fixtures/world";
import { startService } from "~test/helpers/service";

const PHONE = "+79990001122";
const settings = `/tmp/aom-demo-test-${process.pid}.json`;
const sms: string[] = [];
let g: Graph;
let provider: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  provider = Bun.serve({
    port: 0,
    async fetch(request) {
      sms.push(new URLSearchParams(await request.text()).get("mes")!);
      return Response.json({ id: 1 });
    },
  });
  // у работника отправка включена и направлена в заглушку
  await Bun.write(
    settings,
    JSON.stringify({ ...config, sms: { ...config.sms, enabled: true, url: provider.url.href } }),
  );
  g = await materialize(world((w) => w.user("ivan", { phone: PHONE })));
});
afterAll(async () => {
  await g.dispose();
  await provider.stop(true);
  await unlink(settings);
});

const request = () => router.routeOf(Auth.RequestCode).apply(g.as("ivan", { body: { login: PHONE } })) as Promise<any>;

test("работник не запущен: клиент получает 503 вместо «отправлено», код погашен", async () => {
  await expect(request()).rejects.toMatchObject({ status: 503 });
  expect(await db.em.fork().count(LoginsSecrets, { login: { user: g.ids.ivan } })).toBe(0);
}, 15_000);

test("два работника: каждое сообщение отправляет ровно один", async () => {
  const workers = [
    await startService("worker", { CONFIG_FILE: settings }),
    await startService("worker", { CONFIG_FILE: settings }),
  ];
  try {
    expect((await request()).loginType).toBe(LoginTypes.PHONE);
    expect(sms).toHaveLength(1);
    expect(sms[0]).toMatch(/\d{6}/);
    sms.length = 0;
    const texts = Array.from({ length: 20 }, (_, n) => `сообщение ${n}`);
    await Promise.all(texts.map((body) => PusherIsolator.Send(LoginTypes.PHONE, PHONE, { title: "", body })));
    // ответ пришёл — значит, отправлено; лишних копий нет
    expect(sms.sort()).toEqual(texts.sort());
  } finally {
    for (const worker of workers) await worker.stop();
  }
}, 30_000);

test("ошибка работника доходит до вызывающего", async () => {
  const worker = await startService("worker");
  try {
    await expect(PusherIsolator.Send(LoginTypes.PLAIN, "ivan", { title: "", body: "" })).rejects.toThrow(
      "логину-имени",
    );
  } finally {
    await worker.stop();
  }
}, 20_000);
