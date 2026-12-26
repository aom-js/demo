import "@/config";
import { Controller } from "@aom-js/router";
import { ModuleRootController } from "@/common/controllers/root";
import { docsOf, settingsOf } from "../settings";

export const settings = settingsOf("files");

export const docs = docsOf("files", "Загрузка и выдача файлов, превью и обрезка картинок");

@Controller()
export class ModuleRoot extends ModuleRootController {
  readonly ident = "files";

  readonly docs = docs;
}
