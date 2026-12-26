import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { EntityData } from "@/common/controllers/entity";
import { IDFilterDTO } from "@/common/controllers/query";
import { contains } from "@/common/functions/ilike";
import { VISIBLE } from "@/common/visible";
import { ItemsCategories } from "@/entities";

@ComponentSchema({ description: "Отбор категорий" })
export class CategoriesFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть названия", isOptional: true })
  name?: string;
}

@Controller()
export class CategoryID extends UUIDParam("categoryId") {}

@Controller()
export class CategoriesData extends EntityData(ItemsCategories, CategoryID, ["files"]) {
  conditions() {
    return VISIBLE;
  }
}

@Controller()
export class CategoriesFilter extends QueryStringBuilder(CategoriesFilterDTO) {
  @Middleware()
  @Before(CategoriesFilter.Query, CategoriesData.Query)
  static async Apply(@This() { query }: CategoriesFilter, @This(CategoriesData) data: CategoriesData) {
    data.filter(query, { name: query.name && contains(query.name) });
  }
}
