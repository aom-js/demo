import { UUIDParam } from "@aom-js/api";
import { Controller } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { Currencies } from "@/entities";
import { CurrencyBodyDTO, CurrencyPatchDTO } from "./schemas";

@Controller()
export class CurrencyID extends UUIDParam("currencyId") {}

@Controller()
export class CurrencyBody extends BodyBuilder(CurrencyBodyDTO) {}

@Controller()
export class CurrencyPatchBody extends BodyBuilder(CurrencyPatchDTO) {}

@Controller()
export class CurrenciesData extends EntityData(Currencies, CurrencyID) {}
