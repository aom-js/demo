import { AccessDenyResponse, AomAccessCore, AomAccessMarkerElement, BaseAccessController } from "@aom-js/api";
import { Before, Controller, Middleware, Responses, This } from "@aom-js/router";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { CurrentUser } from "./current-user";

@ComponentSchema({ description: "Что нужно, чтобы вызвать маршрут" })
export class AccessMarker extends AomAccessMarkerElement {
  // пусто, а не «все»: наследник маршрута из базового класса теряет типы и остаётся закрытым для всех
  @PropertySchema.Enum({ value: Permissions, isArray: true, description: "Подходящие типы прав" })
  accessTypes: Permissions[] = [];
}

/**
 * Права сотрудника в этом запросе. Маршрут помечают `@AccessController.TypesRequired(…)` —
 * последним перед методом, под `@Before`: декораторы применяются снизу вверх, и проверка встаёт
 * раньше разбора тела и загрузки записи.
 */
@Controller()
export class AccessController extends BaseAccessController {
  static readonly MarkerName = "access";

  static readonly AllowedAccessTypes = Object.values(Permissions);

  static readonly AccessMarker = AccessMarker;

  static readonly AccessCore = AomAccessCore;

  moduleIdent = "admin";

  /** открывает перечисленные точки (`Items_Add`) для действующих типов прав */
  allow(types: Permissions[], points: string[], fullAccess = false) {
    const elements = points.map((ident) => ({ ident }));
    this.generateAccessMap(types, [
      { fullAccess, modulesAccess: [{ moduleIdent: this.moduleIdent, elements }] },
    ]);
  }
}

/** Вход в админку: суперадминистратор или сотрудник хотя бы с одной включённой ролью. */
@Controller()
export class CurrentStaff {
  @Middleware()
  @Before(AccessController.Init, CurrentUser.Required)
  @Responses(AccessDenyResponse.JSONSchema())
  static async Required(
    @This(CurrentUser) { user }: CurrentUser,
    @This(AccessController) access: AccessController,
  ) {
    if (user.isSuperAdmin) return access.allow(Object.values(Permissions), [], true);
    const roles = await user.roles.matching({ where: { enabled: true, deletedAt: null } });
    if (!roles.length) throw new AccessDenyResponse(messages.ERROR_NOT_STAFF);
    access.allow([Permissions.CONTENT], roles.flatMap(({ points }) => points));
  }
}
