import { afterAll, beforeAll, expect, test } from "bun:test";
import { db } from "@/config/db";
import { router } from "@/modules/public/router";
import { Items } from "@/modules/public/routes/items/routes";
import { Publications } from "@/modules/public/routes/publications/routes";
import { seed, unseed } from "../../scripts/seed";
import { context } from "~test/helpers/context";

// и до прогона: прошлый могли оборвать
beforeAll(() => unseed(db.em.fork()));
afterAll(() => unseed(db.em.fork()));

const rows = async () => {
  const tables = ["items", "items_prices", "items_categories", "publications", "publications_attachments", "currencies", "countries", "marketplaces", "users"];
  const counts = await Promise.all(tables.map((table) => db.em.fork().getConnection().execute(`select count(*)::int as n from ${table}`)));
  return Object.fromEntries(tables.map((table, index) => [table, counts[index][0].n]));
};

test("повторный запуск ничего не добавляет; каталог не пуст", async () => {
  expect(await seed(db.em.fork())).toBe(true);
  const after = await rows();
  expect(await seed(db.em.fork())).toBe(false);
  expect(await rows()).toEqual(after);

  const items = (await router.routeOf(Items.Index).apply(context())) as any[];
  expect(items.length).toBeGreaterThan(0);
  const publications = (await router.routeOf(Publications.Index).apply(context())) as any[];
  expect(publications.some(({ attachments }) => attachments.length)).toBe(true);
});
