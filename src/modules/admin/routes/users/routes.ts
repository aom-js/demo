import { ConflictResponse, MessageResponse, WrongDataResponse } from "@aom-js/api";
import {
  Before,
  Bridge,
  Controller,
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
import { revokeTokens } from "@/common/auth";
import { AccessController } from "@/common/controllers/access";
import { DBData } from "@/common/controllers/db-data";
import { checkReference } from "@/common/functions/references";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { Files, Logins } from "@/entities";
import { UserBody, UserID, UserPatchBody, UsersData, UsersFilter } from "./init/data";
import { LoginCheckBody } from "./logins/init/data";
import { UserLogins } from "./logins/routes";
import { UserPermissions } from "./permissions/routes";

@Controller()
@Bridge("/logins", UserLogins)
@Bridge("/permissions", UserPermissions)
export class User {
  @Get("/")
  @Title("Пользователь")
  @Before(UsersData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(UsersData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить пользователя")
  @Before(UsersData.ById, UserPatchBody.Body)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(UsersData.Saved)
  static async Patch(@This(UsersData) user: UsersData, @This(UserPatchBody) { body }: UserPatchBody) {
    const { photoId, ...fields } = body;
    const { em } = user.db;
    const photo = await checkReference(em, Files, "photoId", photoId);
    await user.db.transaction(async () => {
      await user.save({ ...fields, photo });
      if (!user.value.enabled) await revokeTokens(em, { user: user.value.id });
    });
  }
}

@Controller()
@Title("Пользователи")
@Before(Users.Tag)
@Bridge(`/id-${UserID}`, User)
export class Users {
  @Middleware()
  @UseTag(Users)
  static async Tag() {}

  @Get("/")
  @Title("Список пользователей")
  @Before(UsersFilter.Apply)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(UsersData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько пользователей подходит под отбор")
  @Before(UsersFilter.Apply)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(UsersData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить пользователя")
  @Before(UserBody.Body)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(UsersData.Saved)
  static async Add(@This(UsersData) user: UsersData, @This(UserBody) { body }: UserBody) {
    const { photoId, ...fields } = body;
    await user.save({ ...fields, photo: await checkReference(user.db.em, Files, "photoId", photoId) });
  }

  @Post("/check-login")
  @Title("Свободен ли логин")
  @Before(LoginCheckBody.Normalize)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async CheckLogin(@This(DBData) { em }: DBData, @This(LoginCheckBody) { body }: LoginCheckBody) {
    const { type, value } = body;
    if (await em.count(Logins, { type, value, deletedAt: null })) {
      throw new ConflictResponse(messages.LOGIN_TAKEN);
    }
    return new MessageResponse(messages.LOGIN_FREE);
  }
}
