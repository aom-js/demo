import { MCPPoint } from "@aom-js/api";
import {
  Before,
  Bridge,
  Controller,
  Description,
  Get,
  MergeNextTags,
  Middleware,
  Next,
  Title,
  UseTag,
} from "@aom-js/router";
import { Categories } from "./categories/routes";
import { ItemID, ItemsData, ItemsFilter } from "./init/data";

@Controller()
export class Item {
  @Get("/")
  @Title("Товар")
  @Description("Один товар с категорией и ценами")
  @Before(ItemsData.ById)
  @MCPPoint()
  @Next(ItemsData.Value)
  static async Index() {}
}

@Controller()
@Title("Товары")
@Before(Items.Tag)
@Bridge("/categories", Categories)
@Bridge(`/id-${ItemID}`, Item)
export class Items {
  @Middleware()
  @UseTag(Items)
  @MergeNextTags()
  static async Tag() {}

  @Get("/")
  @Title("Список товаров")
  @Description("Товары каталога с ценами; можно искать по части названия и по категориям")
  @Before(ItemsFilter.Apply)
  @MCPPoint()
  @Next(ItemsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько товаров подходит под отбор")
  @Before(ItemsFilter.Apply)
  @Next(ItemsData.Count)
  static async Total() {}
}
