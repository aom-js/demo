import { WrongDataResponse } from "@aom-js/api";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { DefaultEntity } from "@/common/entities";
import { messages } from "@/constants";

/** условие для `checkReferences`: из файлов подходят только картинки */
export const IMAGE = { type: { $like: "image/%" } };

type Entity<T extends DefaultEntity> = new () => T;

/**
 * Записи по `id` из тела запроса, в том же порядке. Чужого или удалённого `id` база бы не
 * приняла с ошибкой 500 — здесь это 400 с именем поля.
 */
export async function checkReferences<T extends DefaultEntity>(
  em: EntityManager,
  entity: Entity<T>,
  field: string,
  ids: string[],
  conditions: object = {},
): Promise<T[]> {
  const rows = await em.find<DefaultEntity>(entity, { id: { $in: ids }, deletedAt: null, ...conditions });
  const found = new Map(rows.map((row) => [row.id, row as T]));
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length) {
    throw new WrongDataResponse(messages.ERROR_REFERENCE, [{ property: field, value: missing }]);
  }
  return ids.map((id) => found.get(id)!);
}

/** то же для одной необязательной ссылки: `undefined` — не менять, `null` — снять */
export async function checkReference<T extends DefaultEntity>(
  em: EntityManager,
  entity: Entity<T>,
  field: string,
  id: string | null | undefined,
  conditions?: object,
): Promise<T | null | undefined> {
  if (!id) return id === undefined ? undefined : null;
  return (await checkReferences(em, entity, field, [id], conditions))[0];
}
