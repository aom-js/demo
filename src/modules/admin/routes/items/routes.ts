import {
  AomWebSockets,
  ConflictResponse,
  MCPPoint,
  MessageResponse,
  WebSocketsController,
  WrongDataResponse,
} from "@aom-js/api";
import {
  After,
  Before,
  Bridge,
  Controller,
  Delete,
  Get,
  MergeNextTags,
  Middleware,
  Next,
  Patch,
  Post,
  Responses,
  This,
  Title,
  UseTag,
  WebSocketPoint,
} from "@aom-js/router";
import { AccessController } from "@/common/controllers/access";
import { CurrentUser } from "@/common/controllers/current-user";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { PublicationsAttachments } from "@/entities";
import { ItemActions, ItemsEventsIsolator } from "@/isolators/items-events";
import { Categories } from "./categories/routes";
import { ItemBody, ItemID, ItemPatchBody, ItemsData, ItemsFilter } from "./init/data";

@Controller()
export class Item {
  /** открытые сокеты этого процесса; ключ — `id` товара, за которым следят */
  static readonly Sockets = new AomWebSockets();

  @Get("/")
  @Title("Товар")
  @Before(ItemsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @MCPPoint()
  @Next(ItemsData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить товар")
  @Before(ItemsData.ById, ItemPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @MCPPoint()
  @Next(ItemsData.Saved)
  static async Patch(@This(ItemsData) data: ItemsData, @This(ItemPatchBody) { body }: ItemPatchBody) {
    await data.write(body);
    await ItemsEventsIsolator.Changed({ id: data.value.id, action: ItemActions.UPDATED });
  }

  @Delete("/")
  @Title("Удалить товар")
  @Before(ItemsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async Delete(@This(ItemsData) data: ItemsData) {
    if (await data.db.em.count(PublicationsAttachments, { item: data.value.id, deletedAt: null })) {
      throw new ConflictResponse(messages.ITEM_IN_USE);
    }
    await data.remove();
    await ItemsEventsIsolator.Changed({ id: data.value.id, action: ItemActions.DELETED });
    return new MessageResponse(messages.DELETED);
  }

  /** ключ соединения — между `Define` и `Connect` движка */
  @Middleware()
  @Before(WebSocketsController.Define)
  @After(WebSocketsController.Connect)
  static async Listen(@This(ItemsData) { value }: ItemsData, @This(WebSocketsController) ws: WebSocketsController) {
    ws.id = value.id;
  }

  @WebSocketPoint("/live")
  @Title("Следить за товаром")
  @Before(ItemsData.ById, Item.Listen)
  @AccessController.TypesRequired(Permissions.CONTENT)
  static async Live() {}
}

@Controller()
@Title("Товары")
@Before(Items.Tag)
@Bridge("/categories", Categories)
@Bridge(`/id-${ItemID}`, Item)
export class Items {
  /** открытые сокеты этого процесса; ключ — `id` сотрудника */
  static readonly Sockets = new AomWebSockets();

  @Middleware()
  @UseTag(Items)
  @MergeNextTags()
  static async Tag() {}

  @Get("/")
  @Title("Список товаров")
  @Before(ItemsFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @MCPPoint()
  @Next(ItemsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько товаров подходит под отбор")
  @Before(ItemsFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(ItemsData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить товар")
  @Before(ItemBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @MCPPoint()
  @Next(ItemsData.Saved)
  static async Add(@This(ItemsData) data: ItemsData, @This(ItemBody) { body }: ItemBody) {
    await data.write(body);
    await ItemsEventsIsolator.Changed({ id: data.value.id, action: ItemActions.CREATED });
  }

  @Middleware()
  @Before(WebSocketsController.Define)
  @After(WebSocketsController.Connect)
  static async Listen(@This(CurrentUser) { user }: CurrentUser, @This(WebSocketsController) ws: WebSocketsController) {
    ws.id = user.id;
  }

  @WebSocketPoint("/live")
  @Title("Следить за всеми товарами")
  @Before(Items.Listen)
  @AccessController.TypesRequired(Permissions.CONTENT)
  static async Live() {}
}
