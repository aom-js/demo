import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { CurrentUser } from "@/common/controllers/current-user";
import { createSuperAdmin, issueToken, setPassword } from "@/common/auth";
import { hashToken } from "@/common/functions/secrets";
import { LoginTypes } from "@/common/types";
import { db } from "@/config/db";
import { Logins, LoginsSecrets, LoginsTokens, Users } from "@/entities";
import { PusherIsolator } from "@/isolators/pusher";
import { router } from "@/modules/auth/router";
import { Auth } from "@/modules/auth/routes";
import { context } from "~test/helpers/context";

const PASSWORD = "correct-horse-1";
let em: typeof db.em;
let user: Users;
let plain: Logins;
let email: Logins;
/** письма вместо отправки */
let sent: { to: string; body: string }[];

const call = (method: Function, body: object = {}, values: object = {}) =>
  router.routeOf(method).apply(context({ body, ...values })) as Promise<any>;
const bearer = (token: string) => ({ headers: { authorization: `Bearer ${token}` } });
const code = () => sent.at(-1)!.body.match(/\d{6}/)![0];
const consents = { policyConfirmed: true, privacyConfirmed: true };

beforeEach(async () => {
  em = db.em.fork() as typeof db.em;
  sent = [];
  spyOn(PusherIsolator, "Send").mockImplementation(async (_type, to, message) => {
    sent.push({ to, body: message.body });
    return true;
  });
  const tail = crypto.randomUUID().slice(0, 8);
  user = Object.assign(new Users(), { enabled: true });
  plain = Object.assign(new Logins(), { user, type: LoginTypes.PLAIN, value: `auth-${tail}`, enabled: true });
  email = Object.assign(new Logins(), {
    user,
    type: LoginTypes.EMAIL,
    value: `auth-${tail}@example.com`,
    enabled: true,
  });
  await em.persist([user, plain, email]).flush();
  await setPassword(em, plain, PASSWORD);
});

afterEach(async () => {
  mock.restore();
  const own = { login: { user: user.id } };
  const clean = db.em.fork();
  await clean.nativeDelete(LoginsTokens, own);
  await clean.nativeDelete(LoginsSecrets, own);
  await clean.nativeDelete(Logins, { user: user.id });
  await clean.nativeDelete(Users, user.id);
});

describe("вход по паролю", () => {
  test("верный пароль даёт токен на 30 дней; в базе — только его хеш", async () => {
    const { accessToken, type, expiredAt } = await call(Auth.Login, { login: plain.value, password: PASSWORD });
    expect(type).toBe("Bearer");
    const days = (expiredAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
    const [row] = await db.em.fork().find(LoginsTokens, { login: plain.id });
    expect(row.hash).toBe(hashToken(accessToken));
    expect(JSON.stringify(await db.em.fork().getConnection().execute("select * from logins_tokens"))).not.toContain(
      accessToken,
    );
  });

  test("неверный логин и неверный пароль неотличимы", async () => {
    const wrong = async (login: string, password: string) =>
      call(Auth.Login, { login, password }).catch((e) => ({ status: e.status, message: e.message }));
    const answer = await wrong(plain.value, "wrong-password");
    expect(answer).toEqual({ status: 400, message: "AUTH_WRONG_CREDENTIALS" });
    expect(await wrong("nobody-here", PASSWORD)).toEqual(answer);
  });

  test("вход запоминает дату последнего входа", async () => {
    await call(Auth.Login, { login: plain.value, password: PASSWORD });
    const login = await db.em.fork().findOneOrFail(Logins, plain.id);
    expect(login.lastLoginAt).toBeInstanceOf(Date);
  });

  test("смена пароля гасит выданные токены", async () => {
    const { accessToken } = await call(Auth.Login, { login: plain.value, password: PASSWORD });
    await setPassword(em, plain, "another-horse-2");
    await expect(call(Auth.Logout, {}, bearer(accessToken))).rejects.toMatchObject({ status: 401 });
    await expect(call(Auth.Login, { login: plain.value, password: PASSWORD })).rejects.toMatchObject({ status: 400 });
  });
});

describe("токен", () => {
  const who = async (token: string) => {
    const self = new CurrentUser({ em: db.em.fork() } as never);
    await self.define(token);
    return self.user.id;
  };

  test("действующий — с датой в будущем; истёкший не пускает", async () => {
    const { accessToken } = await issueToken(em, plain);
    expect(await who(accessToken)).toBe(user.id);
    await em.nativeUpdate(LoginsTokens, { login: plain.id }, { expiredAt: new Date(Date.now() - 1000) });
    await expect(who(accessToken)).rejects.toMatchObject({ status: 401 });
  });

  test.each([
    ["пользователь выключен", () => em.nativeUpdate(Users, user.id, { enabled: false })],
    ["логин выключен", () => em.nativeUpdate(Logins, plain.id, { enabled: false })],
    ["логин удалён", () => em.nativeUpdate(Logins, plain.id, { deletedAt: new Date() })],
    ["токен погашен", () => em.nativeUpdate(LoginsTokens, { login: plain.id }, { deletedAt: new Date() })],
  ])("%s — 401", async (_title, turnOff) => {
    const { accessToken } = await issueToken(em, plain);
    await turnOff();
    await expect(who(accessToken)).rejects.toMatchObject({ status: 401 });
  });

  test("выход гасит только свой токен", async () => {
    const [mine, other] = [await issueToken(em, plain), await issueToken(em, plain)];
    await call(Auth.Logout, {}, bearer(mine.accessToken));
    await expect(who(mine.accessToken)).rejects.toMatchObject({ status: 401 });
    expect(await who(other.accessToken)).toBe(user.id);
  });

  test("без токена выход — 401", async () => {
    await expect(call(Auth.Logout)).rejects.toMatchObject({ status: 401 });
  });
});

describe("вход по коду", () => {
  const request = () => call(Auth.RequestCode, { login: email.value });
  const confirm = (value: string, extra: object = consents) =>
    call(Auth.ConfirmCode, { login: email.value, code: value, ...extra });

  test("код приходит на адрес логина и меняется на токен один раз", async () => {
    const answer = await request();
    expect(answer).toMatchObject({
      loginType: "email",
      policyConfirmationRequired: true,
      privacyConfirmationRequired: true,
    });
    expect(sent[0].to).toBe(email.value);
    expect((await confirm(code())).accessToken).toBeString();
    await expect(confirm(code())).rejects.toMatchObject({ status: 400, message: "AUTH_WRONG_CODE" });
  });

  test("незнакомый адрес — «логин не найден»", async () => {
    await expect(call(Auth.RequestCode, { login: "nobody@example.com" })).rejects.toMatchObject({
      message: "AUTH_LOGIN_NOT_FOUND",
    });
  });

  test("второй код раньше минуты — 409", async () => {
    await request();
    await expect(request()).rejects.toMatchObject({ status: 409, message: "AUTH_CODE_TOO_OFTEN" });
    expect(sent.length).toBe(1);
  });

  test("два запроса разом — письмо одно", async () => {
    const results = await Promise.allSettled([request(), request()]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(sent.length).toBe(1);
  });

  test("после пяти неверных вводов не подходит и верный код", async () => {
    await request();
    const right = code();
    const wrong = right === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) await confirm(wrong).catch(() => {});
    await expect(confirm(right)).rejects.toMatchObject({ message: "AUTH_WRONG_CODE" });
  });

  test("просроченный код не подходит", async () => {
    await request();
    await em.nativeUpdate(LoginsSecrets, { login: email.id }, { expiredAt: new Date(Date.now() - 1000) });
    await expect(confirm(code())).rejects.toMatchObject({ message: "AUTH_WRONG_CODE" });
  });

  test.each([
    ["работник не ответил", () => Promise.reject(new Error("timeout"))],
    ["почта отказала", () => Promise.resolve(false)],
  ])("%s — 503, и новый код можно запросить сразу", async (_title, answer) => {
    spyOn(console, "error").mockImplementation(() => {});
    spyOn(PusherIsolator, "Send").mockImplementationOnce(answer as never);
    expect(await request().catch((e) => e.status)).toBe(503);
    expect((await request()).loginType).toBe("email");
  });

  test("согласия нужны при первом входе и больше не спрашиваются", async () => {
    await request();
    await expect(confirm(code(), {})).rejects.toMatchObject({ status: 409, message: "AUTH_POLICY_REQUIRED" });
    await expect(confirm(code(), { policyConfirmed: true })).rejects.toMatchObject({ message: "AUTH_PRIVACY_REQUIRED" });
    await confirm(code());
    const answer = await request();
    expect(answer).toMatchObject({ policyConfirmationRequired: false, privacyConfirmationRequired: false });
    expect((await confirm(code(), {})).accessToken).toBeString();
  });

  test("два подтверждения разом — токен один", async () => {
    await request();
    const results = await Promise.allSettled([confirm(code()), confirm(code())]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await db.em.fork().count(LoginsTokens, { login: email.id })).toBe(1);
  });
});

describe("частота", () => {
  test("31-й запрос с одного адреса за минуту — 429 с Retry-After", async () => {
    const headers: Record<string, string> = {};
    const ctx = {
      req: { socket: { remoteAddress: "203.0.113.7" } },
      res: { on() {}, setHeader: (name: string, value: string) => void (headers[name] = value) },
    };
    const attempt = (i: number) =>
      call(Auth.Login, { login: `nobody-${i}`, password: "x" }, { ctx }).catch((e) => e.status);
    for (let i = 0; i < 30; i++) expect(await attempt(i)).toBe(400);
    expect(await attempt(30)).toBe(429);
    expect(Number(headers["Retry-After"])).toBeGreaterThan(0);
  });

  test("перебор одного логина с разных адресов тоже ограничен", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push(await call(Auth.Login, { login: plain.value, password: "wrong" }).catch((e) => e.status));
    }
    expect(statuses.at(-2)).toBe(400);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("первый суперадминистратор", () => {
  test("входит по паролю; занятый логин и негодное имя — ошибка", async () => {
    const value = `root-${crypto.randomUUID().slice(0, 8)}`;
    const login = await createSuperAdmin(em, ` ${value.toUpperCase()} `, PASSWORD);
    try {
      expect(login.user.isSuperAdmin).toBe(true);
      expect((await call(Auth.Login, { login: value, password: PASSWORD })).accessToken).toBeString();
      await expect(createSuperAdmin(em, value, PASSWORD)).rejects.toThrow(/занят/);
      await expect(createSuperAdmin(em, "два слова", PASSWORD)).rejects.toThrow(/логин/);
      await expect(createSuperAdmin(em, `${value}-2`, "short")).rejects.toThrow(/парол/);
    } finally {
      const clean = db.em.fork();
      await clean.nativeDelete(LoginsTokens, { login: login.id });
      await clean.nativeDelete(LoginsSecrets, { login: login.id });
      await clean.nativeDelete(Logins, login.id);
      await clean.nativeDelete(Users, login.user.id);
    }
  });
});
