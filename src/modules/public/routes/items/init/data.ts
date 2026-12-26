import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { VISIBLE_ITEM } from "@/common/visible";
import { Items } from "@/entities";
import { ItemsFilterDTO } from "./schemas";

@Controller()
export class ItemID extends UUIDParam("itemId") {}

@Controller()
export class ItemsData extends EntityData(Items, ItemID, ["category.files", "prices.currency"]) {
  conditions() {
    return VISIBLE_ITEM;
  }
}

@Controller()
export class ItemsFilter extends QueryStringBuilder(ItemsFilterDTO) {
  @Middleware()
  @Before(ItemsFilter.Query, ItemsData.Query)
  static async Apply(@This() { query }: ItemsFilter, @This(ItemsData) data: ItemsData) {
    const { name, categoryId } = query;
    data.filter(query, { name: name && contains(name), category: categoryId && { $in: categoryId } });
  }
}
