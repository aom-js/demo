/* окружение: Bun сам читает .env, здесь — проверка, что нужное задано */

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

/** значение переменной окружения; не задана — служба не стартует и называет её имя */
export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`не задана переменная окружения ${name}`);
  return value;
}
