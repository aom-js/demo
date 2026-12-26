/**
 * Что видит посетитель без входа. Условия собраны в одном месте: список, карточка, число строк
 * и вложения публикаций спрашивают одно и то же.
 */
export const VISIBLE = { deletedAt: null, enabled: true };

/** товар виден, если включён сам и включена его категория — или категории нет */
export const VISIBLE_ITEM = { ...VISIBLE, $or: [{ category: null }, { category: VISIBLE }] };

export const VISIBLE_ATTACHMENT = { deletedAt: null, $or: [{ item: VISIBLE_ITEM }, { user: VISIBLE }] };
