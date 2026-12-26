import { AomServerEvents, type HttpCtx } from "@aom-js/api";
import { Controller, Ctx, Get, Responses, Title } from "@aom-js/router";
import { ItemEvent } from "@/isolators/items-events";

/** События для всех вошедших сотрудников: точка доступа не нужна — в событии нет данных. */
@Controller()
export class AdminEvents {
  /** название события → класс значения: по нему проверяется отправка и строится OpenAPI */
  static readonly events = new AomServerEvents({ item: ItemEvent });

  @Get("/")
  @Title("Поток событий (SSE)")
  @Responses(AdminEvents.events.JSONSchema("Событие"))
  static async Connect(@Ctx() { res }: HttpCtx) {
    // без ключей: поток получает только рассылку всем
    return AdminEvents.events.connect([], res);
  }
}
