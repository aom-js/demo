import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { normalizeLogin } from "@/common/functions/logins";
import { LoginTypes } from "@/common/types";
import { Users } from "@/entities";
import { UserBodyDTO, UserPatchDTO, UsersFilterDTO } from "./schemas";

@Controller()
export class UserID extends UUIDParam("userId") {}

@Controller()
export class UserBody extends BodyBuilder(UserBodyDTO) {}

@Controller()
export class UserPatchBody extends BodyBuilder(UserPatchDTO) {}

@Controller()
export class UsersData extends EntityData(Users, UserID, ["photo", "logins", "roles"]) {}

/** у пользователя есть неудалённый логин, который подходит под условие */
const hasLogin = (login: object) => ({ logins: { $some: { deletedAt: null, ...login } } });

@Controller()
export class UsersFilter extends QueryStringBuilder(UsersFilterDTO) {
  @Middleware()
  @Before(UsersFilter.Query, UsersData.Query)
  static async Apply(@This() { query }: UsersFilter, @This(UsersData) data: UsersData) {
    const { username, phone, email, unauthorized, enabled } = query;
    data.filter(query, { enabled });
    if (username) {
      const words = username.split(/\s+/).filter(Boolean).map(contains);
      data.where.push({
        $or: words.flatMap((word) => [
          { profile: { name: word } },
          { profile: { surname: word } },
          hasLogin({ type: LoginTypes.PLAIN, value: word }),
        ]),
      });
    }
    // непохожее на телефон или почту не находит никого
    if (phone) {
      data.where.push(hasLogin({ type: LoginTypes.PHONE, value: normalizeLogin(LoginTypes.PHONE, phone) ?? "" }));
    }
    if (email) {
      data.where.push(hasLogin({ type: LoginTypes.EMAIL, value: normalizeLogin(LoginTypes.EMAIL, email) ?? "" }));
    }
    if (unauthorized) data.where.push({ logins: { $none: { lastLoginAt: { $ne: null } } } });
  }
}
