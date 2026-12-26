import type { IncomingMessage } from "node:http";
import { BaseMcpController, type McpCaller, type McpTool, type McpTools } from "@aom-js/api";
import { Controller } from "@aom-js/router";
import { AccessController } from "@/common/controllers/access";
import { CurrentUser } from "@/common/controllers/current-user";
import { DBData } from "@/common/controllers/db-data";

interface StaffCaller extends McpCaller {
  access: AccessController;
}

/**
 * Товары для программ с языковой моделью — от имени сотрудника. Инструмент выполняет обычный
 * маршрут с тем же токеном, поэтому проверяет права сам маршрут; `visible` лишь не показывает
 * то, что всё равно закрыто.
 */
@Controller()
export class Mcp extends BaseMcpController {
  static tools: McpTools<never>;

  static readonly info = { name: "aom-js-demo-admin", version: "2.0.0" };

  static readonly instructions = "Товары магазина: список, карточка, добавление и правка.";

  static async identify({ headers: { authorization = "" } }: IncomingMessage): Promise<StaffCaller> {
    const current = new CurrentUser(new DBData());
    await current.define(authorization.replace(/^Bearer /i, ""));
    const access = new AccessController();
    await access.openFor(current.user);
    return { headers: { authorization }, access };
  }

  static visible({ route }: McpTool, { access }: StaffCaller) {
    return access.allows(route!);
  }
}
