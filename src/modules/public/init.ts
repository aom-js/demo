import "@/config";
import { Controller } from "@aom-js/router";
import { ModuleRootController } from "@/common/controllers/root";
import { docsOf, settingsOf } from "../settings";

export const settings = settingsOf("public");

export const docs = docsOf("public", "Открытый каталог: товары, категории, публикации");

@Controller()
export class ModuleRoot extends ModuleRootController {
  readonly ident = "public";

  readonly docs = docs;
}
