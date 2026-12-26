/**
 * Ожидания, посчитанные из описания мира, — отдельно от кода приложения: правило здесь написано
 * второй раз и по-другому, поэтому ошибка в приложении не спрячется за такой же ошибкой в тесте.
 */
import type { AomRoute } from "@aom-js/router";
import type { WorldDef } from "./world";

export const ANONYMOUS = "anonymous";

/** маршруты админки, которым хватает входа сотрудника: точки доступа у них нет */
export const STAFF_ONLY = ["get /api", "get /api/events", "post /api/mcp", "get /api/mcp", "delete /api/mcp"];

/** разделы, открытые только суперадминистратору */
const ADMIN_SECTIONS = ["/api/users", "/api/roles"];

/** `/api/items/id-:itemId([0-9a-f]…)` → `/api/items/id-:itemId` */
export const pathOf = ({ path }: AomRoute) => path.replace(/\([^)]*\)/g, "").replace(/(.)\/$/, "$1");
export const nameOf = (route: AomRoute) => `${route.method} ${pathOf(route)}`;
/** имя точки доступа: `Items_Add` */
export const pointOf = (route: AomRoute) => route.endpoint.$.toString();

export type Gate = 200 | 401 | 403;

/** что ответит проверка доступа участнику `who` на маршруте админки */
export function gate(def: WorldDef, who: string, route: AomRoute): Gate {
  if (!pathOf(route).startsWith("/api")) return 200;
  const user = def.users[who];
  if (who === ANONYMOUS || !user.enabled || user.token !== "valid") return 401;
  if (user.superAdmin) return 200;
  const roles = user.roles.map((name) => def.roles[name]).filter(({ enabled }) => enabled);
  if (!roles.length) return 403;
  if (STAFF_ONLY.includes(nameOf(route))) return 200;
  if (ADMIN_SECTIONS.some((section) => pathOf(route).startsWith(section))) return 403;
  return roles.some(({ points }) => points.includes(pointOf(route))) ? 200 : 403;
}

const names = <T>(records: Record<string, T>, fits: (value: T) => boolean) =>
  Object.keys(records).filter((name) => fits(records[name]));

/** товары открытого каталога: включены и лежат во включённой категории или вовсе без неё */
export const visibleItems = (def: WorldDef) =>
  names(
    def.items,
    ({ enabled, deleted, category }) => enabled && !deleted && (!category || def.categories[category].enabled),
  );

export const visibleCategories = (def: WorldDef) => names(def.categories, ({ enabled }) => enabled);

export const visiblePublications = (def: WorldDef) => names(def.publications, ({ enabled }) => enabled);

/** имена приложенного к публикации, которые видит посетитель */
export const visibleAttachments = (def: WorldDef, publication: string) =>
  def.publications[publication].attachments.flatMap((link) => {
    if ("item" in link) return visibleItems(def).includes(link.item) ? [link.item] : [];
    return def.users[link.user].enabled ? [link.user] : [];
  });
