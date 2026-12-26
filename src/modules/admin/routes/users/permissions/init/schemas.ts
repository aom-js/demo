import { ComponentSchema, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { Users } from "@/entities";

@ComponentSchema({ description: "Полномочия пользователя" })
export class UserPermissionsDTO extends PickType(Users, [
  "isSuperAdmin",
  "roles",
  "policyConfirmedAt",
  "privacyConfirmedAt",
]) {}

@ComponentSchema({ description: "Изменения полномочий" })
export class UserPermissionsPatchDTO {
  @PropertySchema.Boolean({ description: "Суперадминистратор", isOptional: true })
  isSuperAdmin?: boolean;

  @PropertySchema.String({
    description: "Роли: список целиком заменяет прежний",
    isArray: true,
    isOptional: true,
    decorators: [IsUUID("all", { each: true })],
  })
  rolesId?: string[];
}
