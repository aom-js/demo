/** MCP: инструмент — тот же маршрут, поэтому результат и отказы у них общие. */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Items as ItemsEntity } from "@/entities";
import { router as admin } from "@/modules/admin/router";
import { Mcp as AdminMcp } from "@/modules/admin/routes/mcp";
import { router as open } from "@/modules/public/router";
import { Mcp as PublicMcp } from "@/modules/public/routes/mcp";
import { Items } from "@/modules/public/routes/items/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { ANONYMOUS } from "~test/fixtures/rules";
import { staff, world } from "~test/fixtures/world";
import { publications } from "~test/helpers/setup";

let g: Graph;
beforeEach(async () => {
  g = await materialize(
    world((w) => {
      staff(["Items_Index"])(w);
      w.item("lamp");
      w.item("dark", { enabled: false });
      w.publication("news", { author: "root", attachments: [{ item: "lamp" }] });
      w.category("light");
    }),
  );
});
afterEach(() => g.dispose());

/** один запрос MCP: заголовки и тело — как их шлёт клиент */
const rpc = async (service: "admin" | "public", method: string, params: Record<string, unknown> = {}, user = ANONYMOUS) => {
  const [router, Mcp] = service === "admin" ? [admin, AdminMcp] : [open, PublicMcp];
  const headers = {
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": method,
    ...(params.name ? { "mcp-name": String(params.name) } : {}),
  };
  const _meta = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  const values = g.as(user, { headers, body: { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } } });
  // `identify` читает заголовки самого запроса
  values.ctx = { ...values.ctx, req: { ...values.ctx.req, headers: values.headers } };
  return (await router.routeOf(Mcp.Handle).apply(values)) as any;
};
const tools = async (service: "admin" | "public", user?: string) =>
  (await rpc(service, "tools/list", {}, user)).result.tools as any[];
const use = (service: "admin" | "public", name: string, args: object, user?: string) =>
  rpc(service, "tools/call", { name, arguments: args }, user);

describe("открытый вход", () => {
  test("инструменты только читают", async () => {
    expect((await tools("public")).map(({ name }) => name).sort()).toEqual([
      "Categories_Index",
      "Category_Index",
      "Item_Index",
      "Items_Index",
      "Publication_Index",
      "Publications_Index",
    ]);
    for (const { route } of PublicMcp.tools.list) expect(route!.method).toBe("get");
  });

  test("результат равен ответу маршрута и подходит под объявленную схему", async () => {
    const query = { id: [g.ids.lamp, g.ids.dark] };
    const answer = await open.routeOf(Items.Index).apply(g.as(ANONYMOUS, { query }));
    const { result } = await use("public", "Items_Index", query);
    expect(result.structuredContent).toEqual(JSON.parse(JSON.stringify(answer)));
    expect(result.structuredContent).toHaveLength(1);

    const list = await tools("public");
    const cards = { Item_Index: { itemId: g.ids.lamp }, Category_Index: { categoryId: g.ids.light }, Publication_Index: { publicationId: g.ids.news } };
    for (const [name, args] of Object.entries(cards)) {
      const { structuredContent } = (await use("public", name, args)).result;
      const { required } = list.find((tool) => tool.name === name).outputSchema;
      expect(Object.keys(structuredContent)).toEqual(expect.arrayContaining(required));
    }
  });

  test("скрытый товар — отказ, который модель может прочесть", async () => {
    const { result } = await use("public", "Item_Index", { itemId: g.ids.dark });
    expect(result.isError).toBe(true);
    expect(JSON.parse(result.content[0].text).status).toBe(404);
  });
});

describe("вход сотрудника", () => {
  test("без токена — 401, без ролей — 403", async () => {
    await expect(rpc("admin", "tools/list")).rejects.toMatchObject({ status: 401 });
    await expect(rpc("admin", "tools/list", {}, "noRole")).rejects.toMatchObject({ status: 403 });
  });

  test("видны только инструменты, которые открывает роль", async () => {
    expect((await tools("admin", "editor")).map(({ name }) => name)).toEqual(["Items_Index"]);
    expect((await tools("admin", "root")).map(({ name }) => name).sort()).toEqual([
      "Item_Index",
      "Item_Patch",
      "Items_Add",
      "Items_Index",
    ]);
  });

  test("вызов закрытого инструмента неотличим от несуществующего", async () => {
    const closed = await use("admin", "Items_Add", { name: "Люстра", enabled: true }, "editor");
    const absent = await use("admin", "Items_Nope", {}, "editor");
    expect(closed.error.code).toBe(absent.error.code);
    expect(closed.error.message.replace("Items_Add", "Items_Nope")).toBe(absent.error.message);
  });

  test("Items_Add создаёт товар, об этом уходит событие; ошибку в полях модель видит", async () => {
    const { result } = await use("admin", "Items_Add", { name: "Люстра", enabled: true }, "root");
    g.adopt(ItemsEntity, result.structuredContent.id);
    expect(result.structuredContent).toMatchObject({ name: "Люстра", enabled: true });
    expect(publications.map(({ topic }) => topic)).toEqual([expect.stringContaining("ItemsEventsIsolator.Changed")]);

    const wrong = (await use("admin", "Items_Add", { name: "", enabled: true }, "root")).result;
    expect(wrong.isError).toBe(true);
    expect(JSON.parse(wrong.content[0].text)).toMatchObject({ status: 400, data: [{ property: "name" }] });
  });
});
