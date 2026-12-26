import { responseJsonSchema, WrongDataResponse } from "@aom-js/api";
import {
  Before,
  Controller,
  Get,
  Middleware,
  Next,
  Nextpoint,
  Patch,
  Responses,
  This,
  Title,
  UseTag,
} from "@aom-js/router";
import { pick, uniq } from "es-toolkit";
import { BodyBuilder } from "@/common/controllers/body";
import { AccessController } from "@/common/controllers/access";
import { checkReferences } from "@/common/functions/references";
import { Permissions } from "@/common/types";
import { Roles } from "@/entities";
import { UsersData } from "../init/data";
import { UserPermissionsDTO, UserPermissionsPatchDTO } from "./init/schemas";

@Controller()
export class PermissionsPatchBody extends BodyBuilder(UserPermissionsPatchDTO) {}

@Controller()
@Title("Полномочия пользователя")
@Before(UserPermissions.Tag)
export class UserPermissions {
  @Middleware()
  @UseTag(UserPermissions)
  static async Tag() {}

  @Get("/")
  @Title("Полномочия пользователя")
  @Before(UsersData.ById)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Next(UserPermissions.Answer)
  static async Index() {}

  @Patch("/")
  @Title("Изменить полномочия")
  @Before(UsersData.ById, PermissionsPatchBody.Body)
  @AccessController.TypesRequired(Permissions.ADMIN)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(UserPermissions.Answer)
  static async Patch(@This(UsersData) user: UsersData, @This(PermissionsPatchBody) { body }: PermissionsPatchBody) {
    const { isSuperAdmin, rolesId } = body;
    const roles = rolesId && (await checkReferences(user.db.em, Roles, "rolesId", uniq(rolesId)));
    await user.save({ isSuperAdmin, roles });
  }

  /** общий ответ чтения и правки — только полномочия, без остальных полей пользователя */
  @Nextpoint()
  @Responses(responseJsonSchema(UserPermissionsDTO, "Полномочия"))
  static async Answer(@This(UsersData) { value }: UsersData) {
    return pick(value, ["isSuperAdmin", "roles", "policyConfirmedAt", "privacyConfirmedAt"]);
  }
}
