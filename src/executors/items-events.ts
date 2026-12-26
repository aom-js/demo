import { Executor } from "@aom-js/transfer";
import { ItemsEventsIsolator, type ItemEvent } from "@/isolators/items-events";
import { AdminEvents } from "@/modules/admin/routes/events";
import { Item, Items } from "@/modules/admin/routes/items/routes";

/** Передаёт событие тем, кто подключён к этому процессу: сокетам списка, сокетам товара и SSE. */
@Executor()
export class ItemsEventsExecutor extends ItemsEventsIsolator {
  static async Changed(event: ItemEvent) {
    const message = JSON.stringify(event);
    Items.Sockets.broadcast(message);
    Item.Sockets.send(event.id, message);
    AdminEvents.events.broadcast("item", event);
  }
}
