import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { Marketplaces } from "@/entities";
import { MarketplaceBodyDTO, MarketplacePatchDTO, MarketplacesFilterDTO } from "./schemas";

@Controller()
export class MarketplaceID extends UUIDParam("marketplaceId") {}

@Controller()
export class MarketplaceBody extends BodyBuilder(MarketplaceBodyDTO) {}

@Controller()
export class MarketplacePatchBody extends BodyBuilder(MarketplacePatchDTO) {}

@Controller()
export class MarketplacesData extends EntityData(Marketplaces, MarketplaceID) {}

/** свой отбор площадок — поверх общего для справочников */
@Controller()
export class MarketplacesFilter extends QueryStringBuilder(MarketplacesFilterDTO) {
  @Middleware()
  @Before(MarketplacesFilter.Query)
  static async Apply(@This() { query }: MarketplacesFilter, @This(MarketplacesData) data: MarketplacesData) {
    data.filter({}, { ...query });
  }
}
