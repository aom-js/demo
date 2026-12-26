import { QueryStringBuilder, TransformToArray } from "@aom-js/api";
import { Controller } from "@aom-js/router";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { IsInt, IsUUID } from "class-validator";

@ComponentSchema({ description: "Страница списка" })
export class PagerDTO {
  @PropertySchema.Number({
    minValue: 1,
    maxValue: 1000,
    isOptional: true,
    default: 100,
    description: "Сколько строк",
    decorators: [IsInt()],
  })
  limit = 100;

  @PropertySchema.Number({
    minValue: 0,
    isOptional: true,
    default: 0,
    description: "Сколько строк пропустить",
    decorators: [IsInt()],
  })
  offset = 0;
}

@Controller()
export class QueryStringPager extends QueryStringBuilder(PagerDTO) {}

/** Основа фильтра любого списка: ресурс добавляет свои поля. */
@ComponentSchema({ description: "Отбор по ID" })
export class IDFilterDTO {
  @PropertySchema.String({
    description: "Только эти ID",
    isArray: true,
    isOptional: true,
    decorators: [TransformToArray(), IsUUID("all", { each: true })],
  })
  id?: string[];

  @PropertySchema.String({
    description: "Кроме этих ID",
    isArray: true,
    isOptional: true,
    decorators: [TransformToArray(), IsUUID("all", { each: true })],
  })
  skipId?: string[];
}
