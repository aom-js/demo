import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { Roles } from "@/entities";
import { RoleBodyDTO, RolePatchDTO, RolesFilterDTO } from "./schemas";

@Controller()
export class RoleID extends UUIDParam("roleId") {}

@Controller()
export class RoleBody extends BodyBuilder(RoleBodyDTO) {}

@Controller()
export class RolePatchBody extends BodyBuilder(RolePatchDTO) {}

@Controller()
export class RolesData extends EntityData(Roles, RoleID) {}

@Controller()
export class RolesFilter extends QueryStringBuilder(RolesFilterDTO) {
  @Middleware()
  @Before(RolesFilter.Query, RolesData.Query)
  static async Apply(@This() { query }: RolesFilter, @This(RolesData) data: RolesData) {
    data.filter(query, { name: contains(query.name), enabled: query.enabled });
  }
}
