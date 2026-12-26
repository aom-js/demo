import { afterEach, beforeEach, expect, test } from "bun:test";
import * as entities from "@/entities";
import { router } from "@/modules/admin/router";
import { Countries, Country } from "@/modules/admin/routes/references/countries/routes";
import { Currencies, Currency } from "@/modules/admin/routes/references/currencies/routes";
import { Marketplace, Marketplaces } from "@/modules/admin/routes/references/marketplaces/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";

let g: Graph;
beforeEach(async () => {
  const everyone = staff(["Currencies_Index", "Currencies_Total"]);
  g = await materialize(
    world((w) => {
      everyone(w);
      w.currency("рубль");
      w.currency("доллар", "USD");
      w.item("лампа", { prices: { рубль: 10 } });
    }),
  );
});
afterEach(() => g.dispose());

const call = (method: Function, values: object = {}, user = "root") =>
  router.routeOf(method).apply(g.as(user, values)) as Promise<any>;
const add = async (method: Function, entity: typeof entities.Countries | typeof entities.Marketplaces, body: object) => {
  const row = await call(method, { body: { enabled: true, ...body } });
  g.adopt(entity, row.id);
  return row;
};
const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);

test("список валют возвращает валюты, а не страны; сотруднику с точкой он открыт", async () => {
  const country = await add(Countries.Add, entities.Countries, { name: "Россия", code: "RU" });
  const query = { id: [g.ids.рубль, g.ids.доллар, country.id] };
  const list = await call(Currencies.Index, { query }, "editor");
  expect(g.names(list).sort()).toEqual(["доллар", "рубль"]);
  expect(list[0]).toMatchObject({ isoName: "USD", symbol: "¤", isoCode: 1 });
  expect((await call(Currencies.Total, { query }, "editor")).value).toBe(2);
});

test("знаки % и _ в поиске — обычные: «100%» не находит «100 рублей»", async () => {
  const percent = await add(Marketplaces.Add, entities.Marketplaces, { name: "Скидка 100%" });
  const rubles = await add(Marketplaces.Add, entities.Marketplaces, { name: "Скидка 100 рублей" });
  const id = [percent.id, rubles.id];
  expect(ids(await call(Marketplaces.Index, { query: { id, name: "100%" } }))).toEqual([percent.id]);
  expect(ids(await call(Marketplaces.Index, { query: { id, name: "скидка_" } }))).toEqual([]);
  expect(ids(await call(Marketplaces.Index, { query: { id, name: "СКИДКА" } }))).toEqual([rubles.id, percent.id]);
});

test("число строк равно длине списка без страницы; негодная страница — 400", async () => {
  for (const name of ["А", "Б", "В"]) await add(Marketplaces.Add, entities.Marketplaces, { name });
  const all = await call(Marketplaces.Index, { query: { limit: "1000" } });
  expect((await call(Marketplaces.Total)).value).toBe(all.length);
  const page = await call(Marketplaces.Index, { query: { limit: "2", offset: "1" } });
  expect(ids(page)).toEqual(ids(all).slice(1, 3));
  for (const query of [{ limit: "abc" }, { limit: "1.5" }, { offset: "0.5" }]) {
    await expect(call(Marketplaces.Index, { query })).rejects.toMatchObject({ status: 400 });
  }
  const currency = { name: "Дробь", symbol: "?", isoName: "XXX", isoCode: 1.5 };
  await expect(call(Currencies.Add, { body: currency })).rejects.toMatchObject({ status: 400 });
});

test("отбор стран: код и «включена» действуют вместе", async () => {
  const on = await add(Countries.Add, entities.Countries, { name: "Включена", code: "QX" });
  const off = await add(Countries.Add, entities.Countries, { name: "Выключена", code: "QX", enabled: false });
  expect(ids(await call(Countries.Index, { query: { code: "QX" } }))).toEqual([off.id, on.id]);
  expect(ids(await call(Countries.Index, { query: { code: "QX", enabled: "true" } }))).toEqual([on.id]);
  expect(ids(await call(Countries.Index, { query: { id: [on.id], code: "", name: "" } }))).toEqual([on.id]);
});

test("площадки страны заменяются списком; чужой id — 400 с именем поля", async () => {
  const shop = await add(Marketplaces.Add, entities.Marketplaces, { name: "Лавка" });
  const country = await add(Countries.Add, entities.Countries, { name: "Россия", marketplacesId: [shop.id] });
  expect(ids(country.marketplaces)).toEqual([shop.id]);
  const params = { countryId: country.id };
  // поле не передано — площадки не тронуты
  const renamed = await call(Country.Patch, { params, body: { name: "РФ" } });
  expect({ name: renamed.name, shops: ids(renamed.marketplaces) }).toEqual({ name: "РФ", shops: [shop.id] });
  await expect(call(Country.Patch, { params, body: { marketplacesId: [country.id] } })).rejects.toMatchObject({
    status: 400,
    data: [{ property: "marketplacesId", value: [country.id] }],
  });
  expect((await call(Country.Patch, { params, body: { marketplacesId: [] } })).marketplaces.length).toBe(0);
});

test("площадка в стране не удаляется — 409; свободная пропадает из списка и карточки", async () => {
  const shop = await add(Marketplaces.Add, entities.Marketplaces, { name: "Лавка" });
  const country = await add(Countries.Add, entities.Countries, { name: "Россия", marketplacesId: [shop.id] });
  const params = { marketplaceId: shop.id };
  await expect(call(Marketplace.Delete, { params })).rejects.toMatchObject({ status: 409 });
  await call(Country.Delete, { params: { countryId: country.id } });
  await expect(call(Country.Index, { params: { countryId: country.id } })).rejects.toMatchObject({ status: 404 });
  // удалённая страна площадку больше не держит
  await call(Marketplace.Delete, { params });
  await expect(call(Marketplace.Index, { params })).rejects.toMatchObject({ status: 404 });
  expect(await call(Marketplaces.Index, { query: { id: shop.id } })).toEqual([]);
});

test("валюта с ценами не удаляется — 409, без цен — удаляется", async () => {
  await expect(call(Currency.Delete, { params: { currencyId: g.ids.рубль } })).rejects.toMatchObject({ status: 409 });
  await call(Currency.Delete, { params: { currencyId: g.ids.доллар } });
  expect(g.names(await call(Currencies.Index))).toEqual(["рубль"]);
});
