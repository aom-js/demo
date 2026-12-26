import { ResponseJSONSchema } from "@aom-js/api";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { t } from "@mikro-orm/core";
import { PrimaryKey, Property } from "@mikro-orm/decorators/legacy";
import { IsUUID } from "class-validator";
import { v7 as uuidv7 } from "uuid";

/**
 * Основа каждой сущности. Один класс описывает и таблицу (`@Property`), и поле ответа API
 * с проверкой (`@PropertySchema`): тела запросов собираются из него через `PickType`.
 */
@ComponentSchema({ description: "Общие поля записи" })
export class DefaultEntity extends ResponseJSONSchema {
  /** UUID v7: растёт со временем, поэтому сортировка по нему — порядок создания */
  @PropertySchema.String({ description: "ID", readOnly: true, decorators: [IsUUID()] })
  @PrimaryKey({ type: t.uuid })
  id: string = uuidv7();

  @PropertySchema.Date({ description: "Создано", readOnly: true })
  @Property({ type: t.datetime })
  createdAt: Date = new Date();

  @PropertySchema.Date({ description: "Обновлено", readOnly: true })
  @Property({ type: t.datetime, onUpdate: () => new Date() })
  updatedAt: Date = new Date();

  @PropertySchema.Date({ description: "Удалено", readOnly: true, hidden: true })
  @Property({ type: t.datetime, nullable: true, hidden: true })
  deletedAt: Date | null = null;
}

@ComponentSchema({ description: "Запись, которую можно выключить" })
export class EnabledEntity extends DefaultEntity {
  @PropertySchema.Boolean({ description: "Включено" })
  @Property({ type: t.boolean })
  enabled: boolean;
}
