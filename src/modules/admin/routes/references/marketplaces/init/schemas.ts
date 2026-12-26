import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { Marketplaces } from "@/entities";

@ComponentSchema({ description: "Торговая площадка" })
export class MarketplaceBodyDTO extends PickType(Marketplaces, ["name", "url", "fontColor", "bgColor", "enabled"]) {}

@ComponentSchema({ description: "Изменения торговой площадки" })
export class MarketplacePatchDTO extends PartialType(MarketplaceBodyDTO) {}

@ComponentSchema({ description: "Отбор торговых площадок" })
export class MarketplacesFilterDTO {
  @PropertySchema.Boolean({ description: "Включена", isOptional: true })
  enabled?: boolean;
}
