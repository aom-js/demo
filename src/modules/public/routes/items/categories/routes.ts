import { MCPPoint } from "@aom-js/api";
import { Before, Bridge, Controller, Description, Get, Middleware, Next, Title, UseTag } from "@aom-js/router";
import { CategoriesData, CategoriesFilter, CategoryID } from "./init/data";

@Controller()
export class Category {
  @Get("/")
  @Title("Категория")
  @Description("Одна категория товаров")
  @Before(CategoriesData.ById)
  @MCPPoint()
  @Next(CategoriesData.Value)
  static async Index() {}
}

@Controller()
@Title("Категории")
@Before(Categories.Tag)
@Bridge(`/id-${CategoryID}`, Category)
export class Categories {
  @Middleware()
  @UseTag(Categories)
  static async Tag() {}

  @Get("/")
  @Title("Список категорий")
  @Description("Категории товаров; их id подходят для отбора товаров")
  @Before(CategoriesFilter.Apply)
  @MCPPoint()
  @Next(CategoriesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько категорий подходит под отбор")
  @Before(CategoriesFilter.Apply)
  @Next(CategoriesData.Count)
  static async Total() {}
}
