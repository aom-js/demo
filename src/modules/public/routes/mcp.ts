import { BaseMcpController, type McpCaller } from "@aom-js/api";
import { Controller } from "@aom-js/router";

/** Каталог для программ с языковой моделью: те же маршруты чтения, что и для людей. */
@Controller()
export class Mcp extends BaseMcpController {
  static readonly info = { name: "aom-js-demo-public", version: "2.0.0" };

  static readonly instructions = "Каталог: товары с ценами, категории и публикации. Только чтение.";

  /** каталог открыт всем; без этого метода вход закрыт */
  static async identify(): Promise<McpCaller> {
    return {};
  }
}
