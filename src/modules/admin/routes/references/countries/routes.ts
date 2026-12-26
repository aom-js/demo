import { MessageResponse, WrongDataResponse } from "@aom-js/api";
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
import { ReferencesBase } from "../base";
import { CountriesData, CountriesFilter, CountryBody, CountryID, CountryPatchBody } from "./init/data";

@Controller()
export class Country {
  @Get("/")
  @Title("Страна")
  @Before(CountriesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CountriesData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить страну")
  @Before(CountriesData.ById, CountryPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(CountriesData.Saved)
  static async Patch(@This(CountriesData) data: CountriesData, @This(CountryPatchBody) { body }: CountryPatchBody) {
    await data.write(body);
  }

  @Delete("/")
  @Title("Удалить страну")
  @Before(CountriesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema())
  static async Delete(@This(CountriesData) data: CountriesData) {
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
}

@Controller()
@Title("Страны")
@Before(Countries.Tag)
@Bridge(`/id-${CountryID}`, Country)
export class Countries extends ReferencesBase {
  @Middleware()
  @UseTag(Countries)
  static async Tag() {}

  @Middleware()
  @Before(CountriesData.Query)
  static async Setup(@This() self: Countries, @This(CountriesData) data: CountriesData) {
    self.data = data;
  }

  @Get("/")
  @Title("Список стран")
  @Before(Countries.Filter, CountriesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CountriesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько стран подходит под отбор")
  @Before(Countries.Filter, CountriesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CountriesData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить страну")
  @Before(CountryBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(CountriesData.Saved)
  static async Add(@This(CountriesData) data: CountriesData, @This(CountryBody) { body }: CountryBody) {
    await data.write(body);
  }
}
