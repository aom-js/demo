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
import { ItemsPrices } from "@/entities";
import { ReferencesBase } from "../base";
import { CurrenciesData, CurrencyBody, CurrencyID, CurrencyPatchBody } from "./init/data";

@Controller()
export class Currency {
  @Get("/")
  @Title("Валюта")
  @Before(CurrenciesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CurrenciesData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить валюту")
  @Before(CurrenciesData.ById, CurrencyPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CurrenciesData.Saved)
  static async Patch(@This(CurrenciesData) data: CurrenciesData, @This(CurrencyPatchBody) { body }: CurrencyPatchBody) {
    await data.save(body);
  }

  @Delete("/")
  @Title("Удалить валюту")
  @Before(CurrenciesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async Delete(@This(CurrenciesData) data: CurrenciesData) {
    if (await data.db.em.count(ItemsPrices, { currency: data.value.id, item: { deletedAt: null } })) {
      throw new ConflictResponse(messages.CURRENCY_IN_USE);
    }
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
}

@Controller()
@Title("Валюты")
@Before(Currencies.Tag)
@Bridge(`/id-${CurrencyID}`, Currency)
export class Currencies extends ReferencesBase {
  @Middleware()
  @UseTag(Currencies)
  static async Tag() {}

  @Middleware()
  @Before(CurrenciesData.Query)
  static async Setup(@This() self: Currencies, @This(CurrenciesData) data: CurrenciesData) {
    self.data = data;
  }

  @Get("/")
  @Title("Список валют")
  @Before(Currencies.Filter)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CurrenciesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько валют подходит под отбор")
  @Before(Currencies.Filter)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CurrenciesData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить валюту")
  @Before(CurrencyBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CurrenciesData.Saved)
  static async Add(@This(CurrenciesData) data: CurrenciesData, @This(CurrencyBody) { body }: CurrencyBody) {
    await data.save(body);
  }
}
