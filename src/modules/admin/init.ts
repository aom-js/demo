import "@/config";
import { Controller } from "@aom-js/router";
import { ModuleRootController } from "@/common/controllers/root";
import { docsOf, settingsOf } from "../settings";

export const settings = settingsOf("admin");

export const docs = docsOf("admin", "Управление: пользователи, роли, справочники, товары, публикации");

@Controller()
export class ModuleRoot extends ModuleRootController {
  readonly ident = "admin";

  readonly docs = docs;
}
