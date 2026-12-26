/* настройки самого фреймворка: статики читаются при создании объектов, поэтому стоят первыми */
import pino from "pino";
import { AuthBasic, AuthHeaderToken, I18nizer, Logger } from "@aom-js/api";
import { locales } from "@/constants";

I18nizer.DEFAULT_LOCALE = "ru";
I18nizer.HEADER_KEY = "Aom-Locale";
I18nizer.QUERY_KEY = "locale";

const journal = pino();
/** в журнал — только маршрут и итог: тела, заголовки и токены туда не попадают */
const write = (level: "info" | "warn" | "error") => (message: string, { route, status, duration }: Logger) => {
  // первая запись движка — о начале запроса, итога в ней ещё нет
  if (!status) return;
  // `/api/items/id-:itemId([0-9a-f]…)` → `/api/items/id-:itemId`
  const path = route.path.replace(/\([^)]*\)/g, "");
  journal[level]({ method: route.method, path, status, ms: duration }, message);
};
Logger.ENGINE = {
  info: write("info"),
  warn: write("warn"),
  error: write("error"),
  log: write("info"),
  debug: () => {},
};

// без BASIC_AUTH описание API открыто: так задумано для разработки
AuthBasic.BASIC_AUTH = process.env.BASIC_AUTH!;
AuthHeaderToken.TOKEN_NAME = "Bearer";

/** словари приложения: клиент получает текст на языке запроса, а не код */
export const i18nizer = new I18nizer();
i18nizer.addLocalesStruct(locales);
