/* пароли и токены: одно место и для службы входа, и для админки, и для проверки запроса */
import { CommonResponse } from "@aom-js/api";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import type { EntityManager, FilterQuery } from "@mikro-orm/postgresql";
import { config } from "@/config/config";
import { Logins, LoginsSecrets, LoginsTokens, Users } from "@/entities";
import { normalizeLogin } from "./functions/logins";
import { hashSecret, hashToken, newToken } from "./functions/secrets";
import { LoginTypes, SecretTypes } from "./types";

export const MIN_PASSWORD = 8;

@ComponentSchema({ description: "Токен входа" })
export class TokenDTO extends CommonResponse {
  @PropertySchema.String({ description: "Тип токена", examples: ["Bearer"] })
  type = "Bearer";

  @PropertySchema.String({ description: "Токен: показывается один раз, в базе хранится только его хеш" })
  accessToken: string;

  @PropertySchema.Date({ description: "Действует до" })
  expiredAt: Date;
}

/** условия, при которых логин пускает: включён сам и включён его пользователь */
export const activeLogin = { enabled: true, deletedAt: null, user: { enabled: true, deletedAt: null } };

export async function issueToken(em: EntityManager, login: Logins): Promise<TokenDTO> {
  const accessToken = newToken();
  const token = new LoginsTokens();
  token.login = login;
  token.hash = hashToken(accessToken);
  token.expiredAt = new Date(Date.now() + config.tokens.lifetimeDays * 86_400_000);
  login.lastLoginAt = new Date();
  await em.persist(token).flush();
  return Object.assign(new TokenDTO(), { accessToken, expiredAt: token.expiredAt });
}

/** действующий токен вместе с логином и пользователем */
export const findToken = (em: EntityManager, accessToken: string) =>
  em.findOne(
    LoginsTokens,
    { hash: hashToken(accessToken), deletedAt: null, expiredAt: { $gt: new Date() }, login: activeLogin },
    { populate: ["login.user"] },
  );

/** гасит токены логинов, которые подходят под условие: одного — `{ id }`, всех у человека — `{ user }` */
export const revokeTokens = (em: EntityManager, login: FilterQuery<Logins>) =>
  em.nativeUpdate(LoginsTokens, { login, deletedAt: null }, { deletedAt: new Date() });

/** новый пароль логина; выданные токены гаснут */
export async function setPassword(em: EntityManager, login: Logins, password: string): Promise<void> {
  const hash = await hashSecret(password);
  await em.transactional(async (tx) => {
    await tx.upsert(
      LoginsSecrets,
      { ...new LoginsSecrets(), login: login.id, type: SecretTypes.PASSWORD, hash },
      { onConflictFields: ["login", "type"], onConflictMergeFields: ["hash", "updatedAt"] },
    );
    await revokeTokens(tx, { id: login.id });
  });
}

/** первый вход в пустую базу: дальше пользователей заводят через админку */
export async function createSuperAdmin(em: EntityManager, value: string, password: string): Promise<Logins> {
  const normalized = normalizeLogin(LoginTypes.PLAIN, value);
  if (!normalized) throw new Error("логин — одно слово без пробелов");
  if (password.length < MIN_PASSWORD) throw new Error(`пароль — не короче ${MIN_PASSWORD} знаков`);
  if (await em.count(Logins, { type: LoginTypes.PLAIN, value: normalized, deletedAt: null })) {
    throw new Error(`логин "${normalized}" занят`);
  }
  const user = new Users();
  user.enabled = true;
  user.isSuperAdmin = true;
  const login = new Logins();
  login.user = user;
  login.type = LoginTypes.PLAIN;
  login.value = normalized;
  login.enabled = true;
  await em.persist([user, login]).flush();
  await setPassword(em, login, password);
  return login;
}
