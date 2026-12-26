import { MessageResponse } from "@aom-js/api";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { LoginTypes } from "@/common/types";

@ComponentSchema({ description: "Вход по паролю" })
export class LoginDTO {
  @PropertySchema.String({ description: "Логин", minLength: 1, maxLength: 256, examples: ["root"] })
  login: string;

  @PropertySchema.String({ description: "Пароль", minLength: 1, maxLength: 256 })
  password: string;
}

@ComponentSchema({ description: "Запрос одноразового кода" })
export class RequestCodeDTO {
  @PropertySchema.String({
    description: "Почта или телефон",
    minLength: 1,
    maxLength: 256,
    examples: ["ivan@example.com"],
  })
  login: string;
}

@ComponentSchema({ description: "Вход по одноразовому коду" })
export class ConfirmCodeDTO extends RequestCodeDTO {
  @PropertySchema.String({ description: "Код из письма или SMS", minLength: 1, maxLength: 16, examples: ["123456"] })
  code: string;

  @PropertySchema.Boolean({ description: "Согласие с пользовательским соглашением", isOptional: true })
  policyConfirmed?: boolean;

  @PropertySchema.Boolean({ description: "Согласие с политикой персональных данных", isOptional: true })
  privacyConfirmed?: boolean;
}

@ComponentSchema({ description: "Код отправлен" })
export class RequestCodeResponse extends MessageResponse {
  @PropertySchema.Enum({ value: LoginTypes, description: "Куда отправлен код" })
  loginType: LoginTypes;

  @PropertySchema.Boolean({ description: "Нужно согласие с пользовательским соглашением" })
  policyConfirmationRequired: boolean;

  @PropertySchema.Boolean({ description: "Нужно согласие с политикой персональных данных" })
  privacyConfirmationRequired: boolean;
}
