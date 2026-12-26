/** Открытое API: видно ровно то, что должно быть видно по описанию мира, — списком, карточкой и числом. */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { db } from "@/config/db";
import { PublicationsAttachments } from "@/entities";
import { router } from "@/modules/public/router";
import { Categories, Category } from "@/modules/public/routes/items/categories/routes";
import { Item, Items } from "@/modules/public/routes/items/routes";
import { Attachment, Attachments, Publication, Publications } from "@/modules/public/routes/publications/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import {
  ANONYMOUS,
  visibleAttachments,
  visibleCategories,
  visibleItems,
  visiblePublications,
} from "~test/fixtures/rules";
import { world, type WorldDef } from "~test/fixtures/world";

const def = world((w) => {
  w.user("author", { profile: { name: "Тайна", surname: "Фамилия" } });
  w.user("gone", { enabled: false });
  w.currency("рубль");
  w.category("open");
  w.category("closed", { enabled: false });
  w.item("lamp", { category: "open", prices: { рубль: 10.5 } });
  w.item("loose");
  w.item("off", { category: "open", enabled: false });
  w.item("hidden", { category: "closed" });
  w.item("deleted", { deleted: true });
  w.publication("full", {
    author: "author",
    attachments: ["lamp", "off", "hidden", "deleted", "loose"]
      .map((item): { item: string } | { user: string } => ({ item }))
      .concat({ user: "author" }, { user: "gone" }),
  });
  w.publication("empty", { author: "gone" });
  w.publication("draft", { author: "author", enabled: false, attachments: [{ item: "lamp" }] });
});

let g: Graph;
beforeAll(async () => void (g = await materialize(def)));
afterAll(() => g.dispose());

const call = (method: Function, values: object = {}) =>
  router.routeOf(method).apply(g.as(ANONYMOUS, values)) as Promise<any>;
const page = { limit: "1000" };

describe.each([
  ["товары", "items", visibleItems, Items, Item, "itemId"],
  ["категории", "categories", visibleCategories, Categories, Category, "categoryId"],
  ["публикации", "publications", visiblePublications, Publications, Publication, "publicationId"],
] as const)("%s", (_title, kind, rule, List, Card, param) => {
  const visible = rule(def).sort();
  const all = Object.keys(def[kind as keyof WorldDef]);

  test("список и число строк — ровно видимое", async () => {
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(all.length);
    const id = all.map((name) => g.ids[name]);
    expect(g.names(await call(List.Index, { query: page })).sort()).toEqual(visible);
    expect((await call(List.Total, { query: { id } })).value).toBe(visible.length);
  });

  test.each(all)("карточка %s открывается, только если она есть в списке", async (name) => {
    const card = await call(Card.Index, { params: { [param]: g.ids[name] } }).catch(({ status }) => status);
    expect(card.id ?? card).toBe(visible.includes(name) ? g.ids[name] : 404);
  });
});

test("вложения: только видимые товары и включённые пользователи — и в карточке, и в списке, и отдельно", async () => {
  const names = (rows: any) => [...rows].map(({ referenceId }: any) => Object.keys(g.ids).find((k) => g.ids[k] === referenceId));
  const expected = visibleAttachments(def, "full");
  expect(expected).toEqual(["lamp", "loose", "author"]);
  const params = { publicationId: g.ids.full };
  expect(names((await call(Publication.Index, { params })).attachments)).toEqual(expected);
  const [listed] = await call(Publications.Index, { query: { id: g.ids.full } });
  expect(names(listed.attachments)).toEqual(expected);
  expect(names(await call(Attachments.Index, { params }))).toEqual(expected);
  expect((await call(Attachments.Total, { params })).value).toBe(expected.length);
  await expect(call(Attachments.Index, { params: { publicationId: g.ids.draft } })).rejects.toMatchObject({ status: 404 });
});

test("карточка вложения открывается, только если вложение видно", async () => {
  const publicationId = g.ids.full;
  const rows = await db.em.fork().find(PublicationsAttachments, { publication: publicationId });
  const shown = (await call(Attachments.Index, { params: { publicationId } })).map(({ id }: any) => id);
  expect(rows.length).toBeGreaterThan(shown.length);
  for (const { id } of rows) {
    const card = call(Attachment.Index, { params: { publicationId, attachmentId: id } });
    if (shown.includes(id)) expect(await card).toMatchObject({ id });
    else await expect(card).rejects.toMatchObject({ status: 404 });
  }
});

test("пустая строка поиска — это «без отбора», а не пустой каталог", async () => {
  for (const [List, field] of [[Items, "name"], [Categories, "name"], [Publications, "title"]] as const) {
    const id = Object.values(g.ids);
    const all = await call(List.Index, { query: { ...page, id } });
    expect(all.length).toBeGreaterThan(0);
    expect(await call(List.Index, { query: { ...page, id, [field]: "" } })).toEqual(all);
  }
});

test("об авторе открытое API не говорит ничего", async () => {
  const publication = JSON.stringify(await call(Publication.Index, { params: { publicationId: g.ids.empty } }));
  expect(publication).not.toContain("user");
  expect(publication).not.toContain(g.ids.gone);
  const full = JSON.stringify(await call(Publications.Index, { query: page }));
  expect(full).not.toContain("Тайна");
});

test("отбор: категория, название, заголовок", async () => {
  expect(g.names(await call(Items.Index, { query: { categoryId: g.ids.open } }))).toEqual(["lamp"]);
  expect(await call(Items.Index, { query: { categoryId: g.ids.closed } })).toEqual([]);
  expect(g.names(await call(Items.Index, { query: { ...page, name: "LOO" } }))).toEqual(["loose"]);
  expect(g.names(await call(Categories.Index, { query: { ...page, name: "ope" } }))).toEqual(["open"]);
  expect(g.names(await call(Publications.Index, { query: { ...page, title: "ful" } }))).toEqual(["full"]);
  await expect(call(Items.Index, { query: { name: ["a", "b"] } })).rejects.toMatchObject({ status: 400 });
});

test("цена приходит числом, вместе с валютой", async () => {
  const item = JSON.parse(JSON.stringify(await call(Item.Index, { params: { itemId: g.ids.lamp } })));
  expect(item.prices).toMatchObject([{ value: 10.5, currency: { isoName: "RUB" } }]);
});
