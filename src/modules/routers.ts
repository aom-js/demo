/* роутеры всех служб без запуска серверов: на них идут тесты и дамп маршрутов */
import { router as admin } from "./admin/router";
import { router as auth } from "./auth/router";
import { router as files } from "./files/router";
import { router as publicApi } from "./public/router";

export const routers = { auth, admin, public: publicApi, files };
