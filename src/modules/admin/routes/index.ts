import { responseJsonSchema } from "@aom-js/api";
import { Before, Bridge, Controller, Get, Responses, This, Title } from "@aom-js/router";
import { CurrentStaff } from "@/common/controllers/access";
import { CurrentUser } from "@/common/controllers/current-user";
import { Users as UsersEntity } from "@/entities";
import { AdminEvents } from "./events";
import { Items } from "./items/routes";
import { Mcp } from "./mcp";
import { Publications } from "./publications/routes";
import { References } from "./references";
import { Roles } from "./roles/routes";
import { Users } from "./users/routes";

/** Всё под `/api` — только для сотрудников: шаг `@Before` класса наследуют все мосты. */
@Controller()
@Title("Админка")
@Before(CurrentStaff.Required)
@Bridge("/events", AdminEvents)
@Bridge("/items", Items)
@Bridge("/mcp", Mcp)
@Bridge("/publications", Publications)
@Bridge("/references", References)
@Bridge("/roles", Roles)
@Bridge("/users", Users)
export class Api {
  @Get("/")
  @Title("Кто вошёл")
  @Responses(responseJsonSchema(UsersEntity, "Текущий пользователь"))
  static async Index(@This(CurrentUser) { user }: CurrentUser) {
    return user;
  }
}
