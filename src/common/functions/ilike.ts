/** `%`, `_` и `\` в поиске — обычные знаки, а не подстановки SQL */
export const ilike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/** условие «содержит текст, без учёта регистра»; пустая строка поиска — без условия */
export const contains = (value?: string) => (value ? { $ilike: `%${ilike(value)}%` } : undefined);
