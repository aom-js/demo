import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { IDFilterDTO } from "@/common/controllers/query";
import { ItemsCategories } from "@/entities";

@ComponentSchema({ description: "Категория товаров" })
export class CategoryBodyDTO extends PickType(ItemsCategories, ["name", "description", "alias", "enabled"]) {
  @PropertySchema.String({
    description: "ID картинок по порядку: список заменяется целиком",
    isArray: true,
    isOptional: true,
    decorators: [IsUUID("all", { each: true })],
  })
  filesId?: string[];
}

@ComponentSchema({ description: "Изменения категории" })
export class CategoryPatchDTO extends PartialType(CategoryBodyDTO) {}

@ComponentSchema({ description: "Отбор категорий" })
export class CategoriesFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть названия", isOptional: true })
  name?: string;

  @PropertySchema.Boolean({ description: "Включена", isOptional: true })
  enabled?: boolean;
}
