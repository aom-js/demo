import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { FileKinds } from "@/common/types";
import { db } from "@/config/db";
import * as entities from "@/entities";
import { router } from "@/modules/admin/router";
import { Categories, Category } from "@/modules/admin/routes/items/categories/routes";
import { ItemsData } from "@/modules/admin/routes/items/init/data";
import { Item, Items } from "@/modules/admin/routes/items/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";
import { publications } from "~test/helpers/setup";

let g: Graph;
beforeEach(async () => {
  g = await materialize(
    world((w) => {
      staff(["Items_Add"])(w);
      w.currency("рубль");
      w.currency("доллар", "USD");
      w.category("свет");
      w.category("пустая");
      w.item("лампа", { category: "свет", prices: { рубль: 10, доллар: 1 } });
      w.item("стол", { enabled: false });
      w.publication("обзор", { author: "root", attachments: [{ item: "лампа" }] });
    }),
  );
});
afterEach(() => g.dispose());

const call = (method: Function, values: object = {}, user = "root") =>
  router.routeOf(method).apply(g.as(user, values)) as Promise<any>;
const params = (name: string) => ({ itemId: g.ids[name] });
const prices = (item: any) => Object.fromEntries([...item.prices].map((p: any) => [p.currency.id, p.value]));
const events = () => publications.filter(({ topic }) => topic.endsWith("ItemsEventsIsolator.Changed")).map((p) => p.data.value[0]);

test("товар создаётся с ценами и категорией; о нём уходит событие", async () => {
  const body = {
    name: "Люстра",
    enabled: true,
    categoryId: g.ids.свет,
    prices: [{ currencyId: g.ids.рубль, value: 1999.99 }],
  };
  const item = await call(Items.Add, { body }, "editor");
  g.adopt(entities.Items, item.id);
  expect(item.category.id).toBe(g.ids.свет);
  expect(prices(item)).toEqual({ [g.ids.рубль]: 1999.99 });
  expect(events()).toEqual([{ id: item.id, action: "created" }]);
});

test("цены заменяются всем набором; не переданы — не тронуты", async () => {
  const renamed = await call(Item.Patch, { params: params("лампа"), body: { name: "Лампа" } });
  expect(prices(renamed)).toEqual({ [g.ids.рубль]: 10, [g.ids.доллар]: 1 });
  const body = { prices: [{ currencyId: g.ids.рубль, value: 0.1 }] };
  expect(prices(await call(Item.Patch, { params: params("лампа"), body }))).toEqual({ [g.ids.рубль]: 0.1 });
  expect(events().map(({ action }) => action)).toEqual(["updated", "updated"]);
});

test("одновременная замена цен: остаётся один из наборов целиком", async () => {
  const write = (value: number) =>
    call(Item.Patch, {
      params: params("лампа"),
      body: { prices: [g.ids.рубль, g.ids.доллар].map((currencyId) => ({ currencyId, value })) },
    });
  await Promise.all([1, 2, 3, 4, 5].map(write));
  const values = Object.values(prices(await call(Item.Index, { params: params("лампа") })));
  expect(values.length).toBe(2);
  expect(new Set(values).size).toBe(1);
});

test("две цены в одной валюте и чужая валюта — 400; ни имя, ни цены не изменились, события нет", async () => {
  const price = { currencyId: g.ids.рубль, value: 5 };
  const wrong = [[price, { ...price, value: 6 }], [price, { currencyId: g.ids.лампа, value: 1 }]];
  for (const list of wrong) {
    await expect(
      call(Item.Patch, { params: params("лампа"), body: { name: "Не та", prices: list } }),
    ).rejects.toMatchObject({ status: 400 });
  }
  const item = await call(Item.Index, { params: params("лампа") });
  expect(item.name).toStartWith("лампа");
  expect(prices(item)).toEqual({ [g.ids.рубль]: 10, [g.ids.доллар]: 1 });
  expect(events()).toEqual([]);
});

test("сбой посреди записи отменяет её целиком, события нет", async () => {
  const { save } = ItemsData.prototype;
  const broken = spyOn(ItemsData.prototype, "save").mockImplementation(async function (this: ItemsData, values) {
    await save.call(this, values);
    throw new Error("сбой");
  });
  try {
    await expect(call(Item.Patch, { params: params("лампа"), body: { name: "Не та" } })).rejects.toThrow("сбой");
  } finally {
    broken.mockRestore();
  }
  expect((await call(Item.Index, { params: params("лампа") })).name).toStartWith("лампа");
  expect(events()).toEqual([]);
});

test("categoryId: null снимает категорию, чужой id — 400", async () => {
  const item = await call(Item.Patch, { params: params("лампа"), body: { categoryId: null } });
  expect(item.category).toBeNull();
  await expect(
    call(Item.Patch, { params: params("лампа"), body: { categoryId: g.ids.рубль } }),
  ).rejects.toMatchObject({ status: 400, data: [{ property: "categoryId" }] });
});

test("отбор: категория, часть названия, «включён»; число строк согласовано", async () => {
  const found = async (query: object) => {
    const list = g.names(await call(Items.Index, { query }));
    expect((await call(Items.Total, { query })).value).toBe(list.length);
    return list;
  };
  expect(await found({ categoryId: g.ids.свет })).toEqual(["лампа"]);
  expect(await found({ id: [g.ids.лампа, g.ids.стол], enabled: "false" })).toEqual(["стол"]);
  expect(await found({ id: [g.ids.лампа, g.ids.стол], name: "ЛАМ" })).toEqual(["лампа"]);
});

test("товар во вложении не удаляется — 409; свободный удаляется, и об этом уходит событие", async () => {
  await expect(call(Item.Delete, { params: params("лампа") })).rejects.toMatchObject({ status: 409 });
  await call(Item.Delete, { params: params("стол") });
  await expect(call(Item.Index, { params: params("стол") })).rejects.toMatchObject({ status: 404 });
  expect(events()).toEqual([{ id: g.ids.стол, action: "deleted" }]);
});

test("категория с товарами не удаляется — 409, пустая — удаляется", async () => {
  const categoryId = (name: string) => ({ params: { categoryId: g.ids[name] } });
  await expect(call(Category.Delete, categoryId("свет"))).rejects.toMatchObject({ status: 409 });
  await call(Category.Delete, categoryId("пустая"));
  expect(g.names(await call(Categories.Index))).toEqual(["свет"]);
});

test("картинки категории хранят порядок; файл не картинка — 400", async () => {
  const em = db.em.fork();
  const file = (name: string, type: string) =>
    Object.assign(new entities.Files(), { name, type, size: 1, kind: FileKinds.ORIGINAL });
  const [a, b, c, text] = [..."abc"].map((name) => file(name, "image/png")).concat(file("t", "text/plain"));
  await em.persist([a, b, c, text]).flush();
  [a, b, c, text].forEach(({ id }) => g.adopt(entities.Files, id));
  const patch = async (filesId: string[]) => {
    const category = await call(Category.Patch, { params: { categoryId: g.ids.пустая }, body: { filesId } });
    return [...category.files].map(({ name }: any) => name).join("");
  };
  expect(await patch([c.id, a.id, b.id])).toBe("cab");
  expect(await patch([b.id, c.id, a.id])).toBe("bca");
  await expect(patch([a.id, text.id])).rejects.toMatchObject({ status: 400, data: [{ property: "filesId" }] });
});
