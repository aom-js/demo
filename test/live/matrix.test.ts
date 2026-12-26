/** Матрица доступа: каждый участник на каждом маршруте админки. Ожидание — `gate`, а не код приложения. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { routers } from "@/modules/routers";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { ANONYMOUS, gate, nameOf, pathOf, pointOf } from "~test/fixtures/rules";
import { staff, world } from "~test/fixtures/world";

const routes = routers.admin.routes.filter((route) => pathOf(route).startsWith("/api"));

// роли открыта каждая вторая точка: так видно и пропуск лишнего, и отказ в разрешённом
const points = routes.map(pointOf).filter((_, index) => index % 2 === 0);
const def = world(staff([...points, "Roles_Add", "Users_Index"]));
const who = [...Object.keys(def.users), ANONYMOUS];

let g: Graph;
beforeAll(async () => void (g = await materialize(def)));
afterAll(async () => {
  await g.dispose();
  expect(await g.leftovers()).toEqual({});
});

/** чужие id в адресе и пустое тело: дальше проверки доступа ни один запрос ничего не меняет */
const stranger = (path: string) =>
  Object.fromEntries([...path.matchAll(/:(\w+)/g)].map(([, name]) => [name, crypto.randomUUID()]));

describe.each(who)("%s", (user) => {
  test.each(routes.map((route) => [nameOf(route), route] as const))("%s", async (_name, route) => {
    const status = await route.apply(g.as(user, { params: stranger(pathOf(route)) })).then(
      () => 200,
      (error: any) => {
        if (!error.status) throw error;
        return [401, 403].includes(error.status) ? error.status : 200;
      },
    );
    expect(status).toBe(gate(def, user, route));
  });
});

test("в матрице есть и открытые, и закрытые клетки", () => {
  const answers = routes.map((route) => gate(def, "editor", route));
  expect(answers).toContain(200);
  expect(answers).toContain(403);
});
