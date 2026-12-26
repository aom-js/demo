/* порядок важен: метаданные декораторов, затем настройки фреймворка, затем всё остальное */
import "reflect-metadata";
import "./aom";

export { i18nizer } from "./aom";
export { APP_ROOT, config } from "./config";
