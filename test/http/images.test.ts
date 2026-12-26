/** Служба `files` и работник — два процесса: заказ идёт через NATS, результат — через общий каталог. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { config } from "@/config/config";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { world } from "~test/fixtures/world";
import { startService, type Service } from "~test/helpers/service";

const url = `${process.env.FILES_API_HOST}/api`;
const services: Service[] = [];
let dir: string;
let g: Graph;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "aom-demo-http-"));
  const CONFIG_FILE = join(dir, "config.json");
  await Bun.write(CONFIG_FILE, JSON.stringify({ ...config, files: { ...config.files, dir } }));
  g = await materialize(world((w) => w.user("ivan")));
  services.push(await startService("files", { CONFIG_FILE }), await startService("worker", { CONFIG_FILE }));
}, 20_000);
afterAll(async () => {
  for (const service of services) await service.stop();
  await g.dispose();
  await rm(dir, { recursive: true });
});

test("превью готовит работник; повреждённая картинка — 409, а не ошибка сервера", async () => {
  const upload = async (content: BlobPart) => {
    const body = new FormData();
    body.append("file", new File([content], "a.png", { type: "image/png" }));
    const response = await fetch(url, { method: "POST", body, headers: { authorization: `Bearer ${g.token("ivan")}` } });
    return `${url}/id-${((await response.json()) as { id: string }[])[0].id}`;
  };
  const picture = await sharp({ create: { width: 800, height: 400, channels: 3, background: "#fff" } }).png().toBuffer();
  const preview = await fetch(`${await upload(picture as Buffer<ArrayBuffer>)}/preview`);
  expect(preview.status).toBe(200);
  expect((await sharp(Buffer.from(await preview.arrayBuffer())).metadata()).height).toBe(200);
  expect((await fetch(`${await upload("не картинка")}/preview`)).status).toBe(409);
}, 20_000);
