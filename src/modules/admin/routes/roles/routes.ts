import { ConflictResponse, MessageResponse } from "@aom-js/api";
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
import { AccessController } from "@/common/controllers/access";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { Users } from "@/entities";
import { RoleBody, RoleID, RolePatchBody, RolesData, RolesFilter } from "./init/data";

@Controller()
export class Role {
  @Get("/")
  @Title("Роль")
  @Before(RolesData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(RolesData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить роль")
  @Before(RolesData.ById, RolePatchBody.Body)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(RolesData.Saved)
  static async Patch(@This(RolesData) role: RolesData, @This(RolePatchBody) { body }: RolePatchBody) {
    await role.save(body);
  }

  @Delete("/")
  @Title("Удалить роль")
  @Before(RolesData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async Delete(@This(RolesData) role: RolesData) {
    if (await role.db.em.count(Users, { roles: role.value.id })) {
      throw new ConflictResponse(messages.ROLE_IN_USE);
    }
    await role.remove();
    return new MessageResponse(messages.DELETED);
  }
}

@Controller()
@Title("Роли")
@Before(Roles.Tag)
@Bridge(`/id-${RoleID}`, Role)
export class Roles {
  @Middleware()
  @UseTag(Roles)
  static async Tag() {}

  @Get("/")
  @Title("Список ролей")
  @Before(RolesFilter.Apply)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(RolesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько ролей подходит под отбор")
  @Before(RolesFilter.Apply)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(RolesData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить роль")
  @Before(RoleBody.Body)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(RolesData.Saved)
  static async Add(@This(RolesData) role: RolesData, @This(RoleBody) { body }: RoleBody) {
    await role.save(body);
  }
}
