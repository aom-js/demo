import { TransformToArray } from "@aom-js/api";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { IDFilterDTO } from "@/common/controllers/query";

@ComponentSchema({ description: "Отбор товаров" })
export class ItemsFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть названия", isOptional: true })
  name?: string;

  @PropertySchema.String({
    description: "ID категорий",
    isArray: true,
    isOptional: true,
    decorators: [TransformToArray(), IsUUID("all", { each: true })],
  })
  categoryId?: string[];
}
