import { Server } from "@aom-js/api";
import { i18nizer } from "@/config";
import { settings } from "./init";
import { router } from "./router";
import "@/executors/admin";

/** импорт этого файла запускает службу */
export default new Server(settings, router, i18nizer);
