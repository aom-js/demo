/* данные для показа: bun run seed. Повторный запуск ничего не меняет */
import type { EntityManager } from "@mikro-orm/postgresql";
import type { DefaultEntity } from "@/common/entities";
import { AttachmentTypes } from "@/common/types";
import { db } from "@/config/db";
import * as entities from "@/entities";

/** id постоянные: по ним повторный запуск узнаёт свои записи */
let next = 0;
const make = <T extends DefaultEntity>(entity: new () => T, values: Partial<T>): T =>
  Object.assign(new entity(), { id: `01890000-0000-7000-8000-${String(++next).padStart(12, "0")}` }, values);

function rows(): DefaultEntity[] {
  next = 0;
  const enabled = true;
  const rub = make(entities.Currencies, { name: "Рубль", symbol: "₽", isoName: "RUB", isoCode: 643 });
  const usd = make(entities.Currencies, { name: "Доллар США", symbol: "$", isoName: "USD", isoCode: 840 });
  const shop = make(entities.Marketplaces, { name: "Лавка на площади", url: "https://example.com", enabled });
  const fair = make(entities.Marketplaces, { name: "Ярмарка", bgColor: "#fff4d6", fontColor: "#4a3000", enabled });
  const russia = make(entities.Countries, { name: "Россия", code: "RU", enabled });
  const armenia = make(entities.Countries, { name: "Армения", code: "AM", enabled });
  russia.marketplaces.set([shop, fair]);
  armenia.marketplaces.set([fair]);

  const light = make(entities.ItemsCategories, { name: "Свет", alias: "light", enabled });
  const furniture = make(entities.ItemsCategories, { name: "Мебель", alias: "furniture", enabled });
  const archive = make(entities.ItemsCategories, { name: "Архив", description: "Выключена: в каталоге не видна", enabled: false });

  const item = (name: string, category: entities.ItemsCategories, roubles: number, dollars?: number) => {
    const row = make(entities.Items, { name, category, enabled });
    row.prices.add(make(entities.ItemsPrices, { item: row, currency: rub, value: roubles }));
    if (dollars) row.prices.add(make(entities.ItemsPrices, { item: row, currency: usd, value: dollars }));
    return row;
  };
  const lamp = item("Настольная лампа", light, 2490, 29.9);
  const garland = item("Гирлянда", light, 790.5);
  const table = item("Письменный стол", furniture, 15900, 189);
  const chair = item("Стул", furniture, 4200, 49.5);
  const old = item("Керосиновая лампа", archive, 1200);

  // без логина: войти этим автором нельзя
  const author = make(entities.Users, { enabled });
  author.profile = Object.assign(new entities.UserProfile(), { name: "Редакция" });
  const publication = (title: string, content: string, items: entities.Items[]) => {
    const row = make(entities.Publications, { title, content, user: author, enabled });
    return [
      row,
      ...items.map((attached) =>
        make(entities.PublicationsAttachments, { publication: row, referenceName: AttachmentTypes.ITEMS, item: attached }),
      ),
    ];
  };
  return [
    rub, usd, shop, fair, russia, armenia, light, furniture, archive, lamp, garland, table, chair, old, author,
    ...publication("Рабочее место за вечер", "Стол, стул и правильный свет.", [table, chair, lamp]),
    ...publication("Готовим дом к зиме", "Гирлянда вместо верхнего света.", [garland]),
  ];
}

/** `false` — данные уже есть */
export async function seed(em: EntityManager): Promise<boolean> {
  const all = rows();
  if (await em.count(entities.Currencies, { id: all[0].id })) return false;
  // одна транзакция: наполовину записанных данных не бывает
  await em.persist(all).flush();
  return true;
}

/** убирает только эти записи — для тестов */
export async function unseed(em: EntityManager) {
  const own = rows();
  const ids = (entity: Function) => ({ id: { $in: own.filter((row) => row instanceof entity).map(({ id }) => id) } });
  await em.nativeDelete(entities.PublicationsAttachments, ids(entities.PublicationsAttachments));
  await em.nativeDelete(entities.Publications, ids(entities.Publications));
  await em.nativeDelete(entities.ItemsPrices, { item: ids(entities.Items) });
  await em.nativeDelete(entities.Items, ids(entities.Items));
  await em.nativeDelete(entities.ItemsCategories, ids(entities.ItemsCategories));
  await em.nativeDelete(entities.Countries, ids(entities.Countries));
  await em.nativeDelete(entities.Marketplaces, ids(entities.Marketplaces));
  await em.nativeDelete(entities.Currencies, ids(entities.Currencies));
  await em.nativeDelete(entities.Users, ids(entities.Users));
}

if (import.meta.main) {
  console.log((await seed(db.em.fork())) ? "данные для показа записаны" : "данные для показа уже есть");
  await db.close();
}
