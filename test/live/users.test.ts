import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { findToken, issueToken } from "@/common/auth";
import { db } from "@/config/db";
import { Logins, Users as UsersEntity } from "@/entities";
import { router } from "@/modules/admin/router";
import { UserLogin, UserLogins } from "@/modules/admin/routes/users/logins/routes";
import { UserPermissions } from "@/modules/admin/routes/users/permissions/routes";
import { User, Users } from "@/modules/admin/routes/users/routes";
import { router as authRouter } from "@/modules/auth/router";
import { Auth } from "@/modules/auth/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";
import { context } from "~test/helpers/context";

let g: Graph;
const phone = `+7912${String(Date.now()).slice(-7)}`;
beforeEach(async () => {
  const def = world((w) => {
    staff(["Items_Index"])(w);
    w.user("ivan", { profile: { name: "Иван", surname: "Петров" }, email: "ivan@example.com", phone });
    w.user("anna", { profile: { name: "Анна", surname: "100%" } });
  });
  g = await materialize(def);
});
afterEach(() => g.dispose());

const call = (method: Function, values: object = {}) =>
  router.routeOf(method).apply(g.as("root", values)) as Promise<any>;
const own = (query: object) => call(Users.Index, { query: { ...query, id: Object.values(g.ids) } });
const loginOf = async (user: string, type = "plain") =>
  (await call(UserLogins.Index, { params: { userId: g.ids[user] } })).find((login: any) => login.type === type);

describe("пользователи", () => {
  test("создаются с профилем и номером; правка профиля не стирает остальное", async () => {
    const user = await call(Users.Add, { body: { enabled: true, profile: { name: "Пётр", surname: "Сидоров" } } });
    g.adopt(UsersEntity, user.id);
    expect(user.ident).toBeGreaterThan(0);
    const params = { userId: user.id };
    const patched = await call(User.Patch, { params, body: { profile: { surname: "Иванов" } } });
    expect(patched.profile).toMatchObject({ name: "Пётр", surname: "Иванов" });
    expect(patched.enabled).toBe(true);
  });

  test("поля не из описания в запись не попадают", async () => {
    const user = await call(Users.Add, { body: { enabled: true, isSuperAdmin: true, ident: 1 } });
    g.adopt(UsersEntity, user.id);
    expect(user.isSuperAdmin).toBe(false);
    expect(user.ident).not.toBe(1);
  });

  test("фильтры: имя, фамилия, логин, почта, телефон, «ни разу не входили»", async () => {
    expect(g.names(await own({ username: "ива" }))).toEqual(["ivan"]);
    expect(g.names(await own({ username: "петр анна" }))).toEqual(["ivan", "anna"]);
    expect(g.names(await own({ username: "%" }))).toEqual(["anna"]);
    expect(g.names(await own({ username: "editor" }))).toEqual(["editor"]);
    expect(g.names(await own({ phone: phone.replace("+7", "8 ") }))).toEqual(["ivan"]);
    const { value } = await loginOf("ivan", "email");
    expect(g.names(await own({ email: value.toUpperCase() }))).toEqual(["ivan"]);
    const { id } = await loginOf("anna");
    await issueToken(db.em.fork(), await db.em.fork().findOneOrFail(Logins, id));
    const login = await db.em.fork().findOneOrFail(Logins, id);
    await db.em.fork().nativeUpdate(Logins, login.id, { lastLoginAt: new Date() });
    expect(g.names(await own({ unauthorized: "true" }))).not.toContain("anna");
    expect(g.names(await own({ unauthorized: "true" }))).toContain("ivan");
  });

  test("страница и число строк согласованы", async () => {
    const all = await own({});
    const total = await call(Users.Total, { query: { id: Object.values(g.ids) } });
    expect(total.value).toBe(all.length);
    const page = await own({ limit: "2", offset: "1" });
    expect(page.map(({ id }: any) => id)).toEqual(all.slice(1, 3).map(({ id }: any) => id));
    await expect(own({ limit: "abc" })).rejects.toMatchObject({ status: 400 });
  });

  test("выключенный пользователь теряет токены и после включения входит заново", async () => {
    const params = { userId: g.ids.editor };
    await call(User.Patch, { params, body: { enabled: false } });
    await call(User.Patch, { params, body: { enabled: true } });
    expect(await findToken(db.em.fork(), g.token("editor")!)).toBeNull();
  });
});

describe("логины", () => {
  test("новый логин хранится в нормальном виде; занятый — 409, негодный — 400", async () => {
    const params = { userId: g.ids.anna };
    const value = `Anna.${crypto.randomUUID().slice(0, 8)}@Example.com`;
    const login = await call(UserLogins.Add, { params, body: { type: "email", value, enabled: true } });
    expect(login.value).toBe(value.toLowerCase());
    const list = await call(UserLogins.Index, { params });
    expect((await call(UserLogins.Total, { params })).value).toBe(list.length);
    await expect(
      call(UserLogins.Add, { params: { userId: g.ids.ivan }, body: { type: "email", value, enabled: true } }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      call(UserLogins.Add, { params, body: { type: "email", value: "не почта", enabled: true } }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(call(Users.CheckLogin, { body: { type: "email", value } })).rejects.toMatchObject({ status: 409 });
    expect((await call(Users.CheckLogin, { body: { type: "email", value: `x${value}` } })).message).toBe("LOGIN_FREE");
  });

  test("по чужому пользователю логин не открыть", async () => {
    const { id } = await loginOf("ivan");
    await expect(call(UserLogin.Index, { params: { userId: g.ids.anna, loginId: id } })).rejects.toMatchObject({
      status: 404,
    });
  });

  test("пароль ставится имени, с ним входят; прежние токены гаснут", async () => {
    const { id, value } = await loginOf("editor");
    const params = { userId: g.ids.editor, loginId: id };
    const password = "new-password-1";
    await call(UserLogin.Password, { params, body: { password, passwordConfirm: password } });
    expect(await findToken(db.em.fork(), g.token("editor")!)).toBeNull();
    const token: any = await authRouter
      .routeOf(Auth.Login)
      .apply(context({ body: { login: value, password } }));
    expect(token.accessToken).toBeString();
    await expect(
      call(UserLogin.Password, { params, body: { password, passwordConfirm: "другой-пароль" } }),
    ).rejects.toMatchObject({ status: 400 });
    const email = await loginOf("ivan", "email");
    await expect(
      call(UserLogin.Password, {
        params: { userId: g.ids.ivan, loginId: email.id },
        body: { password, passwordConfirm: password },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  test.each([
    ["выключенный", (params: object) => call(UserLogin.Patch, { params, body: { enabled: false } })],
    ["удалённый", (params: object) => call(UserLogin.Delete, { params })],
  ])("%s логин теряет токены", async (_title, turnOff) => {
    const { id } = await loginOf("editor");
    await turnOff({ userId: g.ids.editor, loginId: id });
    expect(await findToken(db.em.fork(), g.token("editor")!)).toBeNull();
  });
});

describe("полномочия", () => {
  test("роли заменяются списком; чужой id — 400 с именем поля", async () => {
    const params = { userId: g.ids.noRole };
    const given = await call(UserPermissions.Patch, { params, body: { rolesId: [g.ids.editing, g.ids.closed] } });
    expect(given.roles.map(({ id }: any) => id).sort()).toEqual([g.ids.editing, g.ids.closed].sort());
    const missing = crypto.randomUUID();
    await expect(
      call(UserPermissions.Patch, { params, body: { rolesId: [missing] } }),
    ).rejects.toMatchObject({ status: 400, data: [{ property: "rolesId", value: [missing] }] });
    expect((await call(UserPermissions.Index, { params })).roles.length).toBe(2);
    expect((await call(UserPermissions.Patch, { params, body: { rolesId: [] } })).roles.length).toBe(0);
  });
});
