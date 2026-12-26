import { en } from "./locales/en";
import { ru } from "./locales/ru";

export const locales = { ru, en };

/**
 * Коды сообщений: `messages.ERROR_NOT_FOUND === "ERROR_NOT_FOUND"`. В коде — только код,
 * текст подставляет `I18nizer` при ответе.
 */
export const messages = Object.fromEntries(Object.keys(ru).map((code) => [code, code])) as {
  [Code in keyof typeof ru]: Code;
};
