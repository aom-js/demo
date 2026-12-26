import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { checkReferences } from "@/common/functions/references";
import { Countries, Marketplaces } from "@/entities";
import { CountriesFilterDTO, CountryBodyDTO, CountryPatchDTO } from "./schemas";

@Controller()
export class CountryID extends UUIDParam("countryId") {}

@Controller()
export class CountryBody extends BodyBuilder(CountryBodyDTO) {}

@Controller()
export class CountryPatchBody extends BodyBuilder(CountryPatchDTO) {}

@Controller()
export class CountriesData extends EntityData(Countries, CountryID, ["marketplaces"]) {
  async write({ marketplacesId, ...fields }: CountryPatchDTO) {
    const marketplaces =
      marketplacesId && (await checkReferences(this.db.em, Marketplaces, "marketplacesId", marketplacesId));
    await this.save({ ...fields, marketplaces });
  }
}

/** свой отбор стран — поверх общего для справочников */
@Controller()
export class CountriesFilter extends QueryStringBuilder(CountriesFilterDTO) {
  @Middleware()
  @Before(CountriesFilter.Query)
  static async Apply(@This() { query }: CountriesFilter, @This(CountriesData) data: CountriesData) {
    data.filter({}, { ...query, code: query.code || undefined });
  }
}
