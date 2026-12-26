import { ConflictResponse, MessageResponse, WrongDataResponse } from "@aom-js/api";
import {
  Before,
  Bridge,
  Controller,
  Delete,
  Get,
  Middleware,
  Next,
  Patch,
  Post,
  Responses,
  This,
  Title,
  UseTag,
} from "@aom-js/router";
import { revokeTokens, setPassword } from "@/common/auth";
import { AccessController } from "@/common/controllers/access";
import { LoginTypes, Permissions } from "@/common/types";
import { messages } from "@/constants";
import { UsersData } from "../init/data";
import { LoginBody, LoginID, LoginPatchBody, LoginsData, PasswordBody } from "./init/data";

@Controller()
export class UserLogin {
  @Get("/")
  @Title("Логин пользователя")
  @Before(LoginsData.OfUser, LoginsData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(LoginsData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить логин")
  @Before(LoginsData.OfUser, LoginsData.ById, LoginPatchBody.Normalize)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(ConflictResponse.JSONSchema())
  @Next(LoginsData.Saved)
  static async Patch(@This(LoginsData) login: LoginsData, @This(LoginPatchBody) { body }: LoginPatchBody) {
    await login.db.transaction(async () => {
      await login.saveUnique(body);
      if (!login.value.enabled) await revokeTokens(login.db.em, { id: login.value.id });
    });
  }

  @Delete("/")
  @Title("Удалить логин")
  @Before(LoginsData.OfUser, LoginsData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(MessageResponse.JSONSchema())
  static async Delete(@This(LoginsData) login: LoginsData) {
    await login.db.transaction(async () => {
      await login.remove();
      await revokeTokens(login.db.em, { id: login.value.id });
    });
    return new MessageResponse(messages.DELETED);
  }

  @Post("/password")
  @Title("Установить пароль")
  @Before(LoginsData.OfUser, LoginsData.ById, PasswordBody.Confirm)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(MessageResponse.JSONSchema(), WrongDataResponse.JSONSchema())
  static async Password(@This(LoginsData) { value, db }: LoginsData, @This(PasswordBody) { body }: PasswordBody) {
    if (value.type !== LoginTypes.PLAIN) throw new WrongDataResponse(messages.LOGIN_NOT_PLAIN);
    await setPassword(db.em, value, body.password);
    return new MessageResponse(messages.PASSWORD_SET);
  }
}

@Controller()
@Title("Логины пользователя")
@Before(UserLogins.Tag)
@Bridge(`/id-${LoginID}`, UserLogin)
export class UserLogins {
  @Middleware()
  @UseTag(UserLogins)
  static async Tag() {}

  @Get("/")
  @Title("Логины пользователя")
  @Before(LoginsData.OfUser, LoginsData.Query)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(LoginsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько логинов у пользователя")
  @Before(LoginsData.OfUser, LoginsData.Query)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(LoginsData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить логин")
  @Before(UsersData.ById, LoginBody.Normalize)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(ConflictResponse.JSONSchema())
  @Next(LoginsData.Saved)
  static async Add(
    @This(LoginsData) login: LoginsData,
    @This(UsersData) { value: user }: UsersData,
    @This(LoginBody) { body }: LoginBody,
  ) {
    await login.saveUnique({ ...body, user });
  }
}
