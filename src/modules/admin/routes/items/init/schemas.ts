import { TransformToArray } from "@aom-js/api";
import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { ArrayUnique, IsUUID } from "class-validator";
import { IDFilterDTO } from "@/common/controllers/query";
import { Items, ItemsPrices } from "@/entities";

@ComponentSchema({ description: "Цена в одной валюте" })
export class ItemPriceDTO extends PickType(ItemsPrices, ["value"]) {
  @PropertySchema.String({ description: "ID валюты", decorators: [IsUUID()] })
  currencyId: string;
}

@ComponentSchema({ description: "Товар" })
export class ItemBodyDTO extends PickType(Items, ["name", "description", "enabled"]) {
  @PropertySchema.String({
    description: "ID категории; null — без категории",
    isOptional: true,
    nullable: true,
    decorators: [IsUUID()],
  })
  categoryId?: string | null;

  @PropertySchema.Type({
    value: () => ItemPriceDTO,
    isArray: true,
    isOptional: true,
    description: "Цены, по одной на валюту: набор заменяется целиком",
    decorators: [ArrayUnique((price: ItemPriceDTO) => price.currencyId)],
  })
  prices?: ItemPriceDTO[];
}

@ComponentSchema({ description: "Изменения товара" })
export class ItemPatchDTO extends PartialType(ItemBodyDTO) {}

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

  @PropertySchema.Boolean({ description: "Включён", isOptional: true })
  enabled?: boolean;
}
