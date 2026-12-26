import { BodyBuilder as EngineBodyBuilder, SafeData, WrongDataResponse } from "@aom-js/api";
import { Body, Controller, Middleware, RequestBody, Responses, This } from "@aom-js/router";
import { Schemer, SchemasCollector } from "@aom-js/schemer";
import { messages } from "@/constants";

type Schema = { [key: string]: any };
type Wrong = { property: string; value: unknown };

const allowsNull = ({ type, enum: values, anyOf, oneOf }: Schema) =>
  [type].flat().includes("null") ||
  values?.includes(null) ||
  [...(anyOf ?? []), ...(oneOf ?? [])].some((schema: Schema) => schema.type === "null");

/** поля не той формы: `null` там, где его не ждут, или одно значение вместо списка */
function misshapen(schema: Schema, value: unknown, find: (ref: string) => Schema, property = ""): Wrong[] {
  if (value === undefined) return [];
  if (value === null) return allowsNull(schema) ? [] : [{ property, value }];
  const ref = schema.$ref ?? schema.anyOf?.find((variant: Schema) => variant.$ref)?.$ref;
  if (ref) return misshapen(find(ref), value, find, property);
  const inside = (key: string | number) => (property ? `${property}.${key}` : `${key}`);
  if ([schema.type].flat().includes("array")) {
    if (!Array.isArray(value)) return [{ property, value }];
    return value.flatMap((item, index) => misshapen(schema.items, item, find, inside(index)));
  }
  if (!schema.properties) return [];
  return Object.entries(schema.properties as Schema).flatMap(([key, field]) =>
    misshapen(field, (value as Schema)[key], find, inside(key)),
  );
}

/**
 * Тело запроса по классу `DTO`. К проверке движка добавлена форма полей: необязательное поле он
 * пропускает и с `null`, а у списка проверяет элементы, но не то, что это список. Без этой
 * проверки такой запрос дошёл бы до базы и закончился ошибкой сервера.
 */
export function BodyBuilder<T extends new () => object>(DTO: T) {
  const validate = SafeData(DTO);
  const schemas = new SchemasCollector(new Schemer(""));
  let root: Schema;

  const read = async (data: unknown) => {
    // схема собирается при первом запросе: классы, на которые она ссылается, к этому времени загружены
    root ??= schemas.extract(DTO as never) as Schema;
    const wrong = misshapen(root, data, (ref) => schemas.components.get(ref) as Schema);
    if (wrong.length) throw new WrongDataResponse(messages.ERROR_WRONG_FORM, wrong);
    return validate(data);
  };

  @Controller()
  class StrictBody extends EngineBodyBuilder(DTO) {
    @Middleware()
    @RequestBody({ schema: DTO })
    @Responses(WrongDataResponse.JSONSchema())
    static async Body(@Body(read) body: InstanceType<T>, @This() self: StrictBody) {
      self.body = body;
    }
  }

  return StrictBody;
}
