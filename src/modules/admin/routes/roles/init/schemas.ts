import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { IDFilterDTO } from "@/common/controllers/query";
import { Roles } from "@/entities";

@ComponentSchema({ description: "Роль" })
export class RoleBodyDTO extends PickType(Roles, ["name", "enabled", "points"]) {}

@ComponentSchema({ description: "Изменения роли" })
export class RolePatchDTO extends PartialType(RoleBodyDTO) {}

@ComponentSchema({ description: "Отбор ролей" })
export class RolesFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть названия", isOptional: true })
  name?: string;

  @PropertySchema.Boolean({ description: "Включена", isOptional: true })
  enabled?: boolean;
}
