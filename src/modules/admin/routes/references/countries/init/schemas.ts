import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { Countries } from "@/entities";

@ComponentSchema({ description: "Страна" })
export class CountryBodyDTO extends PickType(Countries, ["name", "code", "enabled"]) {
  @PropertySchema.String({
    description: "ID площадок: список заменяется целиком",
    isArray: true,
    isOptional: true,
    decorators: [IsUUID("all", { each: true })],
  })
  marketplacesId?: string[];
}

@ComponentSchema({ description: "Изменения страны" })
export class CountryPatchDTO extends PartialType(CountryBodyDTO) {}

@ComponentSchema({ description: "Отбор стран" })
export class CountriesFilterDTO {
  @PropertySchema.String({ description: "Код страны", isOptional: true })
  code?: string;

  @PropertySchema.Boolean({ description: "Включена", isOptional: true })
  enabled?: boolean;
}
