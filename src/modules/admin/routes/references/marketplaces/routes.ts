import { ConflictResponse, MessageResponse } from "@aom-js/api";
import {
  Before,
  Bridge,
  Controller,
  Delete,
  Get,
  Middleware,
  Next,
  Patch,
  Post,
  Responses,
  This,
  Title,
  UseTag,
} from "@aom-js/router";
import { AccessController } from "@/common/controllers/access";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { Countries } from "@/entities";
import { ReferencesBase } from "../base";
import {
  MarketplaceBody,
  MarketplaceID,
  MarketplacePatchBody,
  MarketplacesData,
  MarketplacesFilter,
} from "./init/data";

@Controller()
export class Marketplace {
  @Get("/")
  @Title("Торговая площадка")
  @Before(MarketplacesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(MarketplacesData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить торговую площадку")
  @Before(MarketplacesData.ById, MarketplacePatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(MarketplacesData.Saved)
  static async Patch(
    @This(MarketplacesData) data: MarketplacesData,
    @This(MarketplacePatchBody) { body }: MarketplacePatchBody,
  ) {
    await data.save(body);
  }

  @Delete("/")
  @Title("Удалить торговую площадку")
  @Before(MarketplacesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async Delete(@This(MarketplacesData) data: MarketplacesData) {
    if (await data.db.em.count(Countries, { marketplaces: data.value.id, deletedAt: null })) {
      throw new ConflictResponse(messages.MARKETPLACE_IN_USE);
    }
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
}

@Controller()
@Title("Торговые площадки")
@Before(Marketplaces.Tag)
@Bridge(`/id-${MarketplaceID}`, Marketplace)
export class Marketplaces extends ReferencesBase {
  @Middleware()
  @UseTag(Marketplaces)
  static async Tag() {}

  @Middleware()
  @Before(MarketplacesData.Query)
  static async Setup(@This() self: Marketplaces, @This(MarketplacesData) data: MarketplacesData) {
    self.data = data;
  }

  @Get("/")
  @Title("Список торговых площадок")
  @Before(Marketplaces.Filter, MarketplacesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(MarketplacesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько торговых площадок подходит под отбор")
  @Before(Marketplaces.Filter, MarketplacesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(MarketplacesData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить торговую площадку")
  @Before(MarketplaceBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(MarketplacesData.Saved)
  static async Add(@This(MarketplacesData) data: MarketplacesData, @This(MarketplaceBody) { body }: MarketplaceBody) {
    await data.save(body);
  }
}
