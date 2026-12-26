/** `%`, `_` и `\` в поиске — обычные знаки, а не подстановки SQL */
export const ilike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/** условие «содержит текст, без учёта регистра» */
export const contains = (value: string) => ({ $ilike: `%${ilike(value)}%` });
