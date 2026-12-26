/** Весь путь по сети: вход по коду → админка → товар → открытый каталог. Четыре процесса, как на сервере. */
import { afterAll, beforeAll, expect, test } from "bun:test";
import { Items } from "@/entities";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { world } from "~test/fixtures/world";
import { startService, type Service } from "~test/helpers/service";

const PHONE = "+79990003344";
const { AUTH_API_HOST, ADMIN_API_HOST, PUBLIC_API_HOST } = process.env;
const services: Service[] = [];
let admin: Service;
let worker: Service;
let g: Graph;

beforeAll(async () => {
  g = await materialize(
    world((w) => {
      w.role("editing", { points: ["Items_Add"] });
      w.user("editor", { phone: PHONE, roles: ["editing"], token: "none" });
      w.currency("rub");
    }),
  );
  for (const name of ["auth", "admin", "public"]) services.push(await startService(name));
  admin = services[1];
  services.push((worker = await startService("worker")));
}, 40_000);
afterAll(async () => {
  for (const service of services) await service.stop();
  await g.dispose();
}, 20_000);

const post = async (url: string, body: unknown, headers: Record<string, string> = {}) => {
  const response = await fetch(url, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  });
  return { status: response.status, body: (await response.json()) as any };
};

test("код из сообщения → токен → товар → каталог и MCP", async () => {
  expect((await post(`${AUTH_API_HOST}/request`, { login: PHONE })).status).toBe(200);
  // отправка SMS выключена, поэтому работник пишет сообщение в свой журнал
  const code = worker.log().match(/Код для входа: (\d{6})/)![1];
  const consents = { policyConfirmed: true, privacyConfirmed: true };
  const login = await post(`${AUTH_API_HOST}/confirm`, { login: PHONE, code, ...consents });
  expect(login.status).toBe(200);

  const authorization = `Bearer ${login.body.accessToken}`;
  const name = `Лампа ${crypto.randomUUID()}`;
  const item = { name, enabled: true, prices: [{ currencyId: g.ids.rub, value: 100.5 }] };
  expect((await post(`${ADMIN_API_HOST}/api/items`, item)).status).toBe(401);
  const added = await post(`${ADMIN_API_HOST}/api/items`, item, { authorization });
  expect(added.status).toBe(200);
  g.adopt(Items, added.body.id);

  const shown = await fetch(`${PUBLIC_API_HOST}/api/items/id-${added.body.id}`);
  expect(await shown.json()).toMatchObject({ name, prices: [{ value: 100.5 }] });

  const journal = () => admin.log().split("\n").filter((line) => line.includes('"path":"/api/items"'));
  // запись делается, когда ответ уже ушёл
  for (let n = 0; n < 100 && journal().length < 2; n++) await Bun.sleep(20);
  expect(journal().map((line) => JSON.parse(line))).toMatchObject([
    { method: "post", path: "/api/items", status: 401 },
    { method: "post", path: "/api/items", status: 200, ms: expect.any(Number) },
  ]);
  expect(admin.log()).not.toContain(login.body.accessToken);

  const tools = await post(
    `${PUBLIC_API_HOST}/api/mcp`,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    },
    { accept: "application/json, text/event-stream", "mcp-protocol-version": "2026-07-28", "mcp-method": "tools/list" },
  );
  expect(tools.status).toBe(200);
  expect(tools.body.result.tools.length).toBeGreaterThan(0);
}, 20_000);

test("Aom-Locale переводит ошибку", async () => {
  const wrong = { login: "nobody-here", password: "wrong-password" };
  const answer = async (locale: string) =>
    (await post(`${AUTH_API_HOST}/login`, wrong, { "aom-locale": locale })).body.message;
  expect(await answer("en")).toBe("Wrong login or password");
  expect(await answer("ru")).toBe("Неверный логин или пароль");
});

test("тело больше предела — 413", async () => {
  const body = { login: "a".repeat(1024 * 1024), password: "x" };
  expect((await post(`${AUTH_API_HOST}/login`, body)).status).toBe(413);
});
