import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { CustomTopic, Isolator } from "@aom-js/transfer";
import { transfer } from "@/config/transfer";

export enum ItemActions {
  CREATED = "created",
  UPDATED = "updated",
  DELETED = "deleted",
}

/** Подсказка «перечитай товар». Самих данных в событии нет: их отдаёт маршрут, со всеми проверками. */
@ComponentSchema({ description: "Товар изменился" })
export class ItemEvent {
  @PropertySchema.String({ description: "ID товара" })
  id: string;

  @PropertySchema.Enum({ value: ItemActions, description: "Что произошло" })
  action: ItemActions;
}

@Isolator(transfer)
export class ItemsEventsIsolator {
  /**
   * `@CustomTopic` — вызывающий ответа не ждёт. `@IsQueue` здесь нет, поэтому событие получает
   * каждый экземпляр админки: у каждого свои открытые сокеты.
   */
  @CustomTopic()
  static async Changed(event: ItemEvent): Promise<void> {
    return undefined as never;
  }
}
