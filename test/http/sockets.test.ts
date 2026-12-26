/** Служба `admin` целиком: HTTP, сокеты и SSE; событие проходит через настоящий NATS. */
import { afterAll, afterEach, beforeAll, expect, spyOn, test } from "bun:test";
import { nats } from "@/config/nats";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";

const url = process.env.ADMIN_API_HOST!;
let g: Graph;
let server: { stop(): Promise<void> };

beforeAll(async () => {
  server = (await import("@/modules/admin")).default;
  await nats.flush();
  g = await materialize(
    world((w) => {
      staff(["Items_Live", "Item_Patch"])(w);
      w.role("reader", { points: ["Items_Index"] });
      w.user("reader1", { roles: ["reader"] });
      w.item("лампа");
      w.item("стол");
    }),
  );
});
const opened: (() => unknown)[] = [];
afterEach(() => opened.splice(0).forEach((close) => close()));
afterAll(async () => {
  await g.dispose();
  await server.stop();
});

const authorization = (user: string) => ({ authorization: `Bearer ${g.token(user)}` });

/** сокет, как его открывает браузер: заголовки — в имени подпротокола */
function connect(path: string, user?: string) {
  const protocols = user ? [encodeURIComponent(JSON.stringify(authorization(user)))] : [];
  const socket = new WebSocket(`${url.replace("http", "ws")}${path}`, protocols);
  const inbox: any[] = [];
  socket.addEventListener("message", ({ data }) => inbox.push(JSON.parse(String(data))));
  opened.push(() => socket.close());
  return new Promise<any[]>((resolve, reject) => {
    socket.addEventListener("open", () => resolve(inbox));
    socket.addEventListener("error", () => reject(new Error("соединение оборвано")));
    socket.addEventListener("close", () => reject(new Error("соединение оборвано")));
  });
}

/** следующий кадр потока SSE */
async function stream(user: string) {
  const response = await fetch(`${url}/api/events`, { headers: authorization(user) });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  opened.push(() => reader.cancel());
  return { response, next: async () => (await reader.read()).value };
}

const rename = (name: string, user = "editor") =>
  fetch(`${url}/api/items/id-${g.ids[name]}`, {
    method: "PATCH",
    headers: { ...authorization(user), "Content-Type": "application/json" },
    body: JSON.stringify({ name: `${name}!` }),
  });

async function until(done: () => boolean) {
  for (let left = 100; !done() && left; left--) await Bun.sleep(20);
  expect(done()).toBe(true);
}

test("правка товара доходит сокету списка, сокету этого товара и в поток SSE", async () => {
  const all = await connect("/api/items/live", "editor");
  const lamp = await connect(`/api/items/id-${g.ids.лампа}/live`, "root");
  const table = await connect(`/api/items/id-${g.ids.стол}/live`, "root");
  const events = await stream("reader1");
  expect(events.response.headers.get("content-type")).toStartWith("text/event-stream");
  expect(await events.next()).toBe(": connected\n\n");

  expect((await rename("лампа")).status).toBe(200);
  const event = { id: g.ids.лампа, action: "updated" };
  await until(() => all.length > 0 && lamp.length > 0);
  expect({ all, lamp, table }).toEqual({ all: [event], lamp: [event], table: [] });
  expect(await events.next()).toBe(`data: ${JSON.stringify({ type: "item", item: event })}\n\n`);
});

test("сокет без токена, без точки доступа и у несуществующего товара обрывается", async () => {
  const quiet = spyOn(console, "error").mockImplementation(() => {});
  try {
    await expect(connect("/api/items/live")).rejects.toThrow("оборвано");
    await expect(connect("/api/items/live", "reader1")).rejects.toThrow("оборвано");
    await expect(connect(`/api/items/id-${g.ids.лампа}/live`, "editor")).rejects.toThrow("оборвано");
    await expect(connect(`/api/items/id-${crypto.randomUUID()}/live`, "root")).rejects.toThrow("оборвано");
  } finally {
    quiet.mockRestore();
  }
});

test("поток событий без токена — 401, сотруднику без включённой роли — 403", async () => {
  expect((await fetch(`${url}/api/events`)).status).toBe(401);
  expect((await fetch(`${url}/api/events`, { headers: authorization("noRole") })).status).toBe(403);
});
