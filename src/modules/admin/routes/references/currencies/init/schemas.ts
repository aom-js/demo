import { ComponentSchema, PartialType, PickType } from "@aom-js/schemer";
import { Currencies } from "@/entities";

@ComponentSchema({ description: "Валюта" })
export class CurrencyBodyDTO extends PickType(Currencies, ["name", "symbol", "isoName", "isoCode"]) {}

@ComponentSchema({ description: "Изменения валюты" })
export class CurrencyPatchDTO extends PartialType(CurrencyBodyDTO) {}
