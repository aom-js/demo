import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { MIN_PASSWORD } from "@/common/auth";
import { Logins } from "@/entities";

@ComponentSchema({ description: "Проверяемый логин" })
export class LoginCheckDTO extends PickType(Logins, ["type", "value"]) {}

@ComponentSchema({ description: "Логин" })
export class LoginBodyDTO extends PickType(Logins, ["type", "value", "enabled"]) {}

@ComponentSchema({ description: "Изменения логина: тип не меняется" })
export class LoginPatchDTO extends PartialType(PickType(Logins, ["value", "enabled"])) {}

@ComponentSchema({ description: "Новый пароль" })
export class PasswordDTO {
  @PropertySchema.String({ description: "Пароль", minLength: MIN_PASSWORD, maxLength: 256 })
  password: string;

  @PropertySchema.String({ description: "Пароль ещё раз", minLength: MIN_PASSWORD, maxLength: 256 })
  passwordConfirm: string;
}
