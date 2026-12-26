import "@/config";
import { Controller } from "@aom-js/router";
import { ModuleRootController } from "@/common/controllers/root";
import { docsOf, settingsOf } from "../settings";

export const settings = settingsOf("auth");

export const docs = docsOf("auth", "Вход по паролю и по одноразовому коду, выход");

@Controller()
export class ModuleRoot extends ModuleRootController {
  readonly ident = "auth";

  readonly docs = docs;
}
