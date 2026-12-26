import { ConflictResponse, UUIDParam, WrongDataResponse } from "@aom-js/api";
import { Before, Controller, Middleware, Responses, This } from "@aom-js/router";
import { UniqueConstraintViolationException } from "@mikro-orm/postgresql";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { normalizeLogin } from "@/common/functions/logins";
import type { LoginTypes } from "@/common/types";
import { messages } from "@/constants";
import { Logins } from "@/entities";
import { UsersData } from "../../init/data";
import { LoginBodyDTO, LoginCheckDTO, LoginPatchDTO, PasswordDTO } from "./schemas";

@Controller()
export class LoginID extends UUIDParam("loginId") {}

/** логин в том виде, в каком хранится; негодный — 400 */
function normalized(type: LoginTypes, value: string): string {
  const result = normalizeLogin(type, value);
  if (!result) throw new WrongDataResponse(messages.LOGIN_WRONG, [{ property: "value", value }]);
  return result;
}

/** Логины одного пользователя: сначала находится он сам, затем выборка сужается до его логинов. */
@Controller()
export class LoginsData extends EntityData(Logins, LoginID) {
  @Middleware()
  @Before(UsersData.ById)
  static async OfUser(@This() self: LoginsData, @This(UsersData) { value }: UsersData) {
    self.where.push({ user: value.id });
  }

  /** занятый логин — 409; решает уникальность в базе, поэтому и одновременные запросы не пройдут оба */
  async saveUnique(values: object) {
    try {
      await this.save(values);
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) throw new ConflictResponse(messages.LOGIN_TAKEN);
      throw error;
    }
  }
}

@Controller()
export class LoginCheckBody extends BodyBuilder(LoginCheckDTO) {
  @Middleware()
  @Before(LoginCheckBody.Body)
  static async Normalize(@This() { body }: LoginCheckBody) {
    body.value = normalized(body.type, body.value);
  }
}

@Controller()
export class LoginBody extends BodyBuilder(LoginBodyDTO) {
  @Middleware()
  @Before(LoginBody.Body)
  static async Normalize(@This() { body }: LoginBody) {
    body.value = normalized(body.type, body.value);
  }
}

@Controller()
export class LoginPatchBody extends BodyBuilder(LoginPatchDTO) {
  /** тип берётся у самого логина, поэтому шаг стоит после его загрузки */
  @Middleware()
  @Before(LoginPatchBody.Body)
  static async Normalize(@This() { body }: LoginPatchBody, @This(LoginsData) { value }: LoginsData) {
    if (body.value !== undefined) body.value = normalized(value.type, body.value);
  }
}

@Controller()
export class PasswordBody extends BodyBuilder(PasswordDTO) {
  @Middleware()
  @Before(PasswordBody.Body)
  @Responses(WrongDataResponse.JSONSchema())
  static async Confirm(@This() { body }: PasswordBody) {
    if (body.password !== body.passwordConfirm) throw new WrongDataResponse(messages.PASSWORDS_MISMATCH);
  }
}
