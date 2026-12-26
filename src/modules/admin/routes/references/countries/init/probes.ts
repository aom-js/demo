/**
 * Зонды: шаги маршрута выполняются без сети и базы, а проверка читает то, что они собрали.
 * Живой тест покажет «список не тот», зонд — «фильтр не дошёл до запроса».
 */
import { Observe, Probe, Report, Tester, type TesterReport } from "@aom-js/router/testing";
import { Countries as CountriesEntity } from "@/entities";
import { Countries } from "../routes";
import { CountriesData } from "./data";

/** SQL, который уйдёт в базу за страницей списка */
const sqlOf = (data: CountriesData) =>
  data.db.em
    .createQueryBuilder(CountriesEntity)
    .where({ $and: data.where } as never)
    .getFormattedQuery();

@Tester(Countries.Index)
export class CountriesIndexProbes {
  @Probe("без отбора: только правило видимости")
  static async all(@Observe(CountriesData) data: CountriesData, @Report() report: TesterReport) {
    report.check("удалённые скрыты", sqlOf(data).includes(`"deleted_at" is null`));
    report.check("поиска по названию нет", !sqlOf(data).includes("ilike"));
  }

  @Probe("?name= и ?code= стоят рядом с правилом видимости", { query: { name: "100%", code: "RU" } })
  static async filtered(@Observe(CountriesData) data: CountriesData, @Report() report: TesterReport) {
    const sql = sqlOf(data);
    report.check("удалённые скрыты", sql.includes(`"deleted_at" is null`));
    report.check("условия отбора", sql.includes("ilike") && sql.includes("100") && sql.includes(`"code" = 'RU'`));
  }
}
