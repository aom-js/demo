/** Запись мира в базу и уборка: `dispose` удаляет только строки этого мира и то, что к ним прикреплено. */
import type { HttpContextValues } from "@aom-js/router";
import { issueToken } from "@/common/auth";
import type { DefaultEntity } from "@/common/entities";
import { AttachmentTypes, LoginTypes } from "@/common/types";
import { db } from "@/config/db";
import * as entities from "@/entities";
import { context } from "~test/helpers/context";
import { ANONYMOUS } from "./rules";
import type { WorldDef } from "./world";

export type Graph = {
  /** имя из описания → id строки */
  ids: Record<string, string>;
  /** значения запроса от имени участника; `anonymous` — без токена */
  as(user: string, values?: Partial<HttpContextValues>): HttpContextValues;
  token(user: string): string | null;
  /** имена строк мира среди ответа списка */
  names(rows: { id: string }[]): string[];
  /** строка, созданная самим тестом через API: её уберёт `dispose` */
  adopt(entity: typeof DefaultEntity, id: string): void;
  dispose(): Promise<void>;
  /** сколько строк мира осталось в базе, по таблицам; после `dispose` — пусто */
  leftovers(): Promise<Record<string, number>>;
};

const make = <T extends object>(entity: new () => T, values: Partial<T>): T => Object.assign(new entity(), values);

export async function materialize(def: WorldDef): Promise<Graph> {
  const em = db.em.fork();
  const tail = crypto.randomUUID().slice(0, 8);
  const rows: Record<string, DefaultEntity> = {};
  const tokens: Record<string, string> = {};
  const logins: Record<string, entities.Logins> = {};
  const each = <T>(records: Record<string, T>, build: (name: string, value: T) => DefaultEntity) => {
    for (const [name, value] of Object.entries(records)) em.persist((rows[name] = build(name, value)));
  };
  const row = <T>(name: string) => rows[name] as T;

  each(def.roles, (name, { enabled, points }) => make(entities.Roles, { name: `${name} ${tail}`, enabled, points }));
  each(def.users, (_name, { enabled, superAdmin, roles, profile }) => {
    const user = make(entities.Users, { enabled, isSuperAdmin: superAdmin });
    if (profile) user.profile = make(entities.UserProfile, profile);
    user.roles.set(roles.map((role) => row<entities.Roles>(role)));
    return user;
  });
  for (const [name, { email, phone }] of Object.entries(def.users)) {
    const login = (type: LoginTypes, value: string) =>
      make(entities.Logins, { user: row<entities.Users>(name), type, value, enabled: true });
    logins[name] = login(LoginTypes.PLAIN, `${name}-${tail}`.toLowerCase());
    em.persist(logins[name]);
    if (email) em.persist(login(LoginTypes.EMAIL, `${tail}.${email}`));
    if (phone) em.persist(login(LoginTypes.PHONE, phone));
  }
  each(def.currencies, (name, { isoName }) =>
    make(entities.Currencies, { name: `${name} ${tail}`, symbol: "¤", isoName, isoCode: 1 }),
  );
  each(def.categories, (name, { enabled }) => make(entities.ItemsCategories, { name: `${name} ${tail}`, enabled }));
  each(def.items, (name, { enabled, deleted, category, prices }) => {
    const item = make(entities.Items, { name: `${name} ${tail}`, enabled });
    item.deletedAt = deleted ? new Date() : null;
    item.category = category ? row<entities.ItemsCategories>(category) : null;
    for (const [currency, value] of Object.entries(prices)) {
      item.prices.add(make(entities.ItemsPrices, { item, currency: row<entities.Currencies>(currency), value }));
    }
    return item;
  });
  each(def.publications, (name, { enabled, author, attachments }) => {
    const publication = make(entities.Publications, {
      title: `${name} ${tail}`,
      enabled,
      user: row<entities.Users>(author),
    });
    for (const link of attachments) {
      const reference =
        "item" in link
          ? { referenceName: AttachmentTypes.ITEMS, item: row<entities.Items>(link.item) }
          : { referenceName: AttachmentTypes.USERS, user: row<entities.Users>(link.user) };
      em.persist(make(entities.PublicationsAttachments, { publication, ...reference }));
    }
    return publication;
  });
  await em.flush();

  for (const [name, { token }] of Object.entries(def.users)) {
    if (token === "none") continue;
    tokens[name] = (await issueToken(em, logins[name])).accessToken;
    if (token === "expired") {
      await em.nativeUpdate(entities.LoginsTokens, { login: logins[name].id }, { expiredAt: new Date(0) });
    }
  }
  // вход в мире не засчитан: фильтр «ни разу не входили» должен видеть его участников новыми
  await em.nativeUpdate(entities.Logins, { id: { $in: Object.values(logins).map(({ id }) => id) } }, { lastLoginAt: null });

  const ids = Object.fromEntries(Object.entries(rows).map(([name, { id }]) => [name, id]));
  const owned = new Map<typeof DefaultEntity, string[]>();
  const adopt = (entity: typeof DefaultEntity, id: string) => {
    owned.set(entity, [...(owned.get(entity) ?? []), id]);
  };
  for (const { constructor, id } of Object.values(rows)) adopt(constructor as typeof DefaultEntity, id);
  const own = (entity: typeof DefaultEntity) => ({ $in: owned.get(entity) ?? [] });

  // сначала зависимое: порядок удаления — от ссылающихся строк к тем, на кого ссылаются
  const sweep = (): [typeof DefaultEntity, object][] => {
    const users = own(entities.Users);
    return [
      [entities.PublicationsAttachments, { publication: { $or: [{ id: own(entities.Publications) }, { user: users }] } }],
      [entities.PublicationsAttachments, { user: users }],
      [entities.Publications, { $or: [{ id: own(entities.Publications) }, { user: users }] }],
      [entities.ItemsPrices, { $or: [{ item: own(entities.Items) }, { currency: own(entities.Currencies) }] }],
      [entities.Items, { id: own(entities.Items) }],
      [entities.ItemsCategories, { id: own(entities.ItemsCategories) }],
      [entities.Countries, { id: own(entities.Countries) }],
      [entities.Marketplaces, { id: own(entities.Marketplaces) }],
      [entities.Currencies, { id: own(entities.Currencies) }],
      [entities.LoginsTokens, { login: { user: users } }],
      [entities.LoginsSecrets, { login: { user: users } }],
      [entities.Logins, { user: users }],
      [entities.Files, { $or: [{ id: own(entities.Files) }, { user: users }], original: { $ne: null } }],
      [entities.Files, { $or: [{ id: own(entities.Files) }, { user: users }] }],
      [entities.Users, { id: users }],
      [entities.Roles, { id: own(entities.Roles) }],
    ];
  };

  return {
    ids,
    adopt,
    token: (user) => tokens[user] ?? null,
    as(user, values = {}) {
      if (user !== ANONYMOUS && !(user in def.users)) throw new Error(`в мире нет участника "${user}"`);
      const token = tokens[user];
      const headers = { ...(token && { authorization: `Bearer ${token}` }), ...values.headers };
      return context({ ...values, headers });
    },
    names: (list) => {
      const found = new Set(list.map(({ id }) => id));
      return Object.keys(ids).filter((name) => found.has(ids[name]));
    },
    async dispose() {
      const clean = db.em.fork();
      for (const [entity, where] of sweep()) await clean.nativeDelete(entity, where as never);
    },
    async leftovers() {
      const counts: Record<string, number> = {};
      for (const [entity, where] of sweep()) {
        const count = await db.em.fork().count(entity, where as never);
        if (count) counts[entity.name] = count;
      }
      return counts;
    },
  };
}
