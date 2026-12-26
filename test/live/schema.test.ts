import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MikroORM } from "@mikro-orm/postgresql";
import { db, dbOptions } from "@/config/db";
import { AttachmentTypes, LoginTypes } from "@/common/types";
import {
  Currencies,
  Items,
  ItemsPrices,
  Logins,
  Publications,
  PublicationsAttachments,
  Users,
} from "@/entities";

const scratch = "aom_demo_mig_" + process.pid;

describe("миграции", () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init(dbOptions(scratch));
    await orm.schema.ensureDatabase();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase(scratch);
    await orm.close(true);
  });

  test("накатываются, откатываются до нуля и накатываются снова; схема совпадает с сущностями", async () => {
    await orm.migrator.up();
    await orm.migrator.down({ to: 0 });
    await orm.migrator.up();
    expect(await orm.schema.getUpdateSchemaSQL({ wrap: false })).toBe("");
  });
});

describe("ограничения базы", () => {
  // каждая проверка — в своей транзакции с откатом: строк после себя не оставляет
  const rolledBack = async (work: (em: typeof db.em) => Promise<void>) => {
    const em = db.em.fork();
    await em.begin();
    try {
      await work(em as typeof db.em);
    } finally {
      await em.rollback();
    }
  };

  const make = <T extends object>(entity: new () => T, values: Partial<T>): T =>
    Object.assign(new entity(), values);

  test("занятый логин второй раз не создать, удалённый — можно", () =>
    rolledBack(async (em) => {
      const user = make(Users, { enabled: true });
      const login = (deletedAt: Date | null = null) =>
        make(Logins, { user, type: LoginTypes.EMAIL, value: "schema@test", enabled: true, deletedAt });
      await em.persist([user, login(new Date()), login()]).flush();
      await expect(em.persist(login()).flush()).rejects.toThrow(/unique/);
    }));

  test("номера пользователей выдаёт база, они разные", () =>
    rolledBack(async (em) => {
      const [a, b] = [make(Users, { enabled: true }), make(Users, { enabled: true })];
      await em.persist([a, b]).flush();
      expect(a.ident).toBeGreaterThan(0);
      expect(b.ident).not.toBe(a.ident);
    }));

  test("у товара одна цена в каждой валюте", () =>
    rolledBack(async (em) => {
      const item = make(Items, { name: "Лампа", enabled: true });
      const currency = make(Currencies, { name: "Рубль", symbol: "₽", isoName: "RUB", isoCode: 643 });
      const price = (value: number) => make(ItemsPrices, { item, currency, value });
      await em.persist([item, currency, price(10.5)]).flush();
      await expect(em.persist(price(20)).flush()).rejects.toThrow(/unique/);
    }));

  test.each(["ни одной ссылки", "две ссылки"])("вложение публикации: %s — ошибка", (kind) =>
    rolledBack(async (em) => {
      const user = make(Users, { enabled: true });
      const item = make(Items, { name: "Лампа", enabled: true });
      const publication = make(Publications, { title: "Новость", enabled: true, user });
      const links = kind === "две ссылки" ? { user, item } : {};
      await em.persist([user, item, publication]).flush();
      const attachment = make(PublicationsAttachments, {
        publication,
        referenceName: AttachmentTypes.ITEMS,
        ...links,
      });
      await expect(em.persist(attachment).flush()).rejects.toThrow(/check/);
    }),
  );
});
