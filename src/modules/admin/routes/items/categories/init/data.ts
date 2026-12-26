import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { checkReferences, IMAGE } from "@/common/functions/references";
import { Files, ItemsCategories } from "@/entities";
import { CategoriesFilterDTO, CategoryBodyDTO, CategoryPatchDTO } from "./schemas";

@Controller()
export class CategoryID extends UUIDParam("categoryId") {}

@Controller()
export class CategoryBody extends BodyBuilder(CategoryBodyDTO) {}

@Controller()
export class CategoryPatchBody extends BodyBuilder(CategoryPatchDTO) {}

@Controller()
export class CategoriesData extends EntityData(ItemsCategories, CategoryID, ["files"]) {
  async write({ filesId, ...fields }: CategoryPatchDTO) {
    const files = filesId && (await checkReferences(this.db.em, Files, "filesId", filesId, IMAGE));
    await this.save({ ...fields, files });
  }
}

@Controller()
export class CategoriesFilter extends QueryStringBuilder(CategoriesFilterDTO) {
  @Middleware()
  @Before(CategoriesFilter.Query, CategoriesData.Query)
  static async Apply(@This() { query }: CategoriesFilter, @This(CategoriesData) data: CategoriesData) {
    data.filter(query, { name: contains(query.name), enabled: query.enabled });
  }
}
