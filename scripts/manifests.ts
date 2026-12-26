/* дамп цепочек маршрутов: test/manifests/<служба>.json — правка порядка шагов видна в diff */
import { routers } from "@/modules/routers";
import { manifestOf, manifestPath } from "~test/helpers/manifest";

for (const [service, router] of Object.entries(routers)) {
  await Bun.write(manifestPath(service), manifestOf(router));
}
process.exit(0);
