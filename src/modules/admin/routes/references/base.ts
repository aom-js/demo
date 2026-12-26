import { QueryStringBuilder } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import type { EntityData } from "@/common/controllers/entity";
import { IDFilterDTO } from "@/common/controllers/query";
import { contains } from "@/common/functions/ilike";

@ComponentSchema({ description: "Отбор в справочнике" })
export class ReferencesFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть названия", isOptional: true })
  name?: string;
}

@Controller()
export class ReferencesFilter extends QueryStringBuilder(ReferencesFilterDTO) {}

/**
 * Общее для всех справочников: отбор по `id` и части названия. Наследник объявляет, что за
 * справочник, — перегружает `Setup` — и пишет свои маршруты: точку доступа и её типы прав
 * маршрут базового класса наследнику целиком не передаёт.
 */
@Controller()
export class ReferencesBase {
  /** выборка справочника: её кладёт `Setup` наследника */
  data: InstanceType<ReturnType<typeof EntityData>>;

  // параметры пустышки — `unknown` и `never[]`: тогда наследник объявляет у шага свои
  @Middleware()
  static async Setup(@This() self: unknown, ..._: never[]) {
    throw new Error(`${(self as object).constructor.name}: перегрузите шаг Setup`);
  }

  @Middleware()
  @Before(ReferencesBase.Setup, ReferencesFilter.Query)
  static async Filter(@This() { data }: ReferencesBase, @This(ReferencesFilter) { query }: ReferencesFilter) {
    data.filter(query, { name: query.name && contains(query.name) });
  }
}
