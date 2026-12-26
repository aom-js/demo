/** Правила, которым подчиняются все маршруты сразу: новый маршрут попадает под них сам. */
import { describe, expect, test } from "bun:test";
import { constructorThisRefs, identCollisions, serializationErrors, sharedEndpoints } from "@aom-js/router/testing";
import { routers } from "@/modules/routers";
import { ANONYMOUS, gate, nameOf, pathOf, STAFF_ONLY } from "~test/fixtures/rules";
import { world } from "~test/fixtures/world";
import { context } from "~test/helpers/context";
import { manifestOf, manifestPath } from "~test/helpers/manifest";

const admin = [...routers.admin.routes, ...routers.admin.sockets];

describe("админка", () => {
  const api = routers.admin.routes.filter((route) => pathOf(route).startsWith("/api"));

  test.each(api.map((route) => [nameOf(route), route] as const))("%s без токена — 401", async (_name, route) => {
    expect(gate(world(() => {}), ANONYMOUS, route)).toBe(401);
    await expect(route.apply(context())).rejects.toMatchObject({ status: 401 });
  });

  test("у каждого маршрута есть точка доступа, кроме названных исключений", () => {
    const open = admin.filter((route) => pathOf(route).startsWith("/api") && !route.markers.access).map(nameOf);
    expect(open.sort()).toEqual(STAFF_ONLY.filter((name) => api.some((route) => nameOf(route) === name)).sort());
  });

  test("у каждой точки доступа указаны типы прав: без них маршрут закрыт для всех", () => {
    const untyped = admin.filter(({ markers }) => markers.access && !markers.access.accessTypes.length);
    expect(untyped.map(nameOf)).toEqual([]);
  });

  test("проверка доступа идёт раньше тела и загрузки записи", () => {
    for (const route of admin.filter(({ markers }) => markers.access)) {
      const names = route.cursors.map(({ $ }) => $.toString());
      const steps = names.slice(names.indexOf("CurrentStaff_Required"));
      const check = steps.indexOf("AccessController_Required");
      const work = steps.findIndex((name) => /_(Body|PathID|ById|Query|Define|Apply)$/.test(name));
      expect({ route: nameOf(route), checked: check >= 0 && (work < 0 || check < work) }).toEqual({
        route: nameOf(route),
        checked: true,
      });
    }
  });
});

describe.each(Object.entries(routers))("служба %s", (name, router) => {
  test("маршруты не делят обработчик, точки доступа не совпадают, цепочки сериализуются", () => {
    // вход MCP движка сам отвечает 405 на GET и DELETE одним методом
    expect(sharedEndpoints(router).filter((line) => !line.startsWith("endpoint Mcp_PostOnly "))).toEqual([]);
    expect(identCollisions(router)).toEqual([]);
    expect(serializationErrors(router)).toEqual([]);
    expect(constructorThisRefs(router).found).toEqual([]);
  });

  test("описание OpenAPI собирается", async () => {
    const docs = router.routes.find(({ path }) => path === "/openapi.json")!;
    expect(JSON.stringify(await docs.apply(context()))).toContain('"openapi"');
  });

  test("дамп цепочек свежий — иначе `bun run manifests`", async () => {
    const saved = Bun.file(manifestPath(name));
    expect((await saved.exists()) && (await saved.text()) === manifestOf(router)).toBe(true);
  });
});
