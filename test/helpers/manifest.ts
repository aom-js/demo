/** Дамп цепочек: какие шаги и в каком порядке проходит каждый маршрут. Пишет `bun run manifests`. */
import { join } from "node:path";

export { describeRoute, manifestOf } from "@aom-js/api/testing";

export const manifestPath = (service: string) => join(import.meta.dir, "../manifests", `${service}.json`);
