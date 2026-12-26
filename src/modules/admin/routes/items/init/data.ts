import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { LockMode } from "@mikro-orm/postgresql";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { checkReference, checkReferences } from "@/common/functions/references";
import { Currencies, Items, ItemsCategories, ItemsPrices } from "@/entities";
import { ItemBodyDTO, ItemPatchDTO, ItemsFilterDTO } from "./schemas";

@Controller()
export class ItemID extends UUIDParam("itemId") {}

@Controller()
export class ItemBody extends BodyBuilder(ItemBodyDTO) {}

@Controller()
export class ItemPatchBody extends BodyBuilder(ItemPatchDTO) {}

@Controller()
export class ItemsData extends EntityData(Items, ItemID, ["category.files", "prices.currency"]) {
  /** товар и его цены — одной транзакцией: либо записано всё, либо ничего */
  async write({ categoryId, prices, ...fields }: ItemPatchDTO) {
    const { em } = this.db;
    const category = await checkReference(em, ItemsCategories, "categoryId", categoryId);
    const currencies =
      prices && (await checkReferences(em, Currencies, "prices", prices.map(({ currencyId }) => currencyId)));

    await this.db.transaction(async () => {
      // блокировка строки товара: вторая одновременная замена цен подождёт первую
      if (this.value) await em.lock(this.value, LockMode.PESSIMISTIC_WRITE);
      const item = await this.save({ ...fields, category });
      if (!prices || !currencies) return;
      await em.nativeDelete(ItemsPrices, { item: item.id });
      prices.forEach(({ value }, index) => {
        em.persist(Object.assign(new ItemsPrices(), { item, currency: currencies[index], value }));
      });
      await em.flush();
    });
  }
}

@Controller()
export class ItemsFilter extends QueryStringBuilder(ItemsFilterDTO) {
  @Middleware()
  @Before(ItemsFilter.Query, ItemsData.Query)
  static async Apply(@This() { query }: ItemsFilter, @This(ItemsData) data: ItemsData) {
    const { name, categoryId, enabled } = query;
    data.filter(query, { name: contains(name), category: categoryId && { $in: categoryId }, enabled });
  }
}
