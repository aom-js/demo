import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { t } from "@mikro-orm/core";
import { Entity, Property } from "@mikro-orm/decorators/legacy";
import { EnabledEntity } from "@/common/entities";

@Entity()
@ComponentSchema({ description: "Роли сотрудников" })
export class Roles extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 128, examples: ["Редактор"] })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({
    description: "Открытые точки доступа; перечень точек — в карте маршрутов `GET /` админки",
    isArray: true,
    examples: [["Items_Index", "Items_Add"]],
  })
  @Property({ type: t.json })
  points: string[] = [];
}
