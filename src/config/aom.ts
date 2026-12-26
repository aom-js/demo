/* настройки самого фреймворка: статики читаются при создании объектов, поэтому стоят первыми */
import pino from "pino";
import { AuthBasic, AuthHeaderToken, I18nizer, Logger } from "@aom-js/api";
import { locales } from "@/constants";

I18nizer.DEFAULT_LOCALE = "ru";
I18nizer.HEADER_KEY = "Aom-Locale";
I18nizer.QUERY_KEY = "locale";

Logger.ENGINE = pino();

// без BASIC_AUTH описание API открыто: так задумано для разработки
AuthBasic.BASIC_AUTH = process.env.BASIC_AUTH!;
AuthHeaderToken.TOKEN_NAME = "Bearer";

/** словари приложения: клиент получает текст на языке запроса, а не код */
export const i18nizer = new I18nizer();
i18nizer.addLocalesStruct(locales);
