import { Before, Bridge, Controller, MergeNextTags, Middleware, Title, UseTag } from "@aom-js/router";
import { Countries } from "./countries/routes";
import { Currencies } from "./currencies/routes";
import { Marketplaces } from "./marketplaces/routes";

@Controller()
@Title("Справочники")
@Before(References.Tag)
@Bridge("/countries", Countries)
@Bridge("/currencies", Currencies)
@Bridge("/marketplaces", Marketplaces)
export class References {
  /** в OpenAPI справочники собраны в одну группу, внутри — по разделам */
  @Middleware()
  @UseTag(References)
  @MergeNextTags()
  static async Tag() {}
}
