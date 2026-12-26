import { describe, expect, test } from "bun:test";
import { routers } from "@/modules/routers";
import { context } from "~test/helpers/context";

describe.each(Object.entries(routers))("служба %s", (name, router) => {
  test("в корне — карта маршрутов, схема OpenAPI, Swagger и карта API", () => {
    const roots = router.routes.map(({ method, path }) => `${method} ${path}`);
    expect(roots).toContain("get /");
    expect(roots).toContain("get /openapi.json");
    expect(roots).toContain("get /swagger.html");
    expect(roots).toContain("get /visualizer");
  });

  test("GET / называет службу и перечисляет маршруты", async () => {
    const index = router.routes.find(({ method, path }) => method === "get" && path === "/")!;
    const answer: any = await index.apply(context());
    expect(answer.ident).toBe(name);
    expect(answer.routes.length).toBe(router.routes.length + router.sockets.length);
  });

  test("роутер сериализуется: его читают карта API и дамп маршрутов", () => {
    expect(() => JSON.stringify(router)).not.toThrow();
  });
});
