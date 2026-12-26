import { afterEach, beforeEach, expect, test } from "bun:test";
import { Roles as RolesEntity } from "@/entities";
import { router } from "@/modules/admin/router";
import { Role, Roles } from "@/modules/admin/routes/roles/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";

let g: Graph;
beforeEach(async () => void (g = await materialize(world(staff(["Roles_Add", "Items_Index"])))));
afterEach(() => g.dispose());

const call = (method: Function, user: string, values: object = {}) =>
  router.routeOf(method).apply(g.as(user, values)) as Promise<any>;

test("роль создаётся, правится по частям и находится в списке", async () => {
  const role = await call(Roles.Add, "root", { body: { name: "Кладовщик", enabled: true, points: ["Items_Index"] } });
  g.adopt(RolesEntity, role.id);
  const params = { roleId: role.id };
  const patched = await call(Role.Patch, "root", { params, body: { enabled: false } });
  expect(patched).toMatchObject({ name: "Кладовщик", enabled: false, points: ["Items_Index"] });
  const list = await call(Roles.Index, "root", { query: { name: "кладов", enabled: "false" } });
  expect(list.map(({ id }: any) => id)).toContain(role.id);
  expect((await call(Roles.Total, "root", { query: { id: role.id } })).value).toBe(1);
});

test("точка Roles_Add в роли сотруднику не помогает: роли раздаёт только суперадминистратор", async () => {
  await expect(
    call(Roles.Add, "editor", { body: { name: "Себе", enabled: true, points: [] } }),
  ).rejects.toMatchObject({ status: 403 });
});

test("назначенная роль не удаляется, свободная — удаляется и пропадает из списка", async () => {
  await expect(call(Role.Delete, "root", { params: { roleId: g.ids.editing } })).rejects.toMatchObject({
    status: 409,
  });
  const free = await call(Roles.Add, "root", { body: { name: "Лишняя", enabled: true, points: [] } });
  g.adopt(RolesEntity, free.id);
  await call(Role.Delete, "root", { params: { roleId: free.id } });
  await expect(call(Role.Index, "root", { params: { roleId: free.id } })).rejects.toMatchObject({ status: 404 });
});
