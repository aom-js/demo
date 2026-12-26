import { ConflictResponse, MessageResponse, WrongDataResponse } from "@aom-js/api";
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
import { Items } from "@/entities";
import { CategoriesData, CategoriesFilter, CategoryBody, CategoryID, CategoryPatchBody } from "./init/data";

@Controller()
export class Category {
  @Get("/")
  @Title("Категория")
  @Before(CategoriesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CategoriesData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить категорию")
  @Before(CategoriesData.ById, CategoryPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(CategoriesData.Saved)
  static async Patch(@This(CategoriesData) data: CategoriesData, @This(CategoryPatchBody) { body }: CategoryPatchBody) {
    await data.write(body);
  }

  @Delete("/")
  @Title("Удалить категорию")
  @Before(CategoriesData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema(), ConflictResponse.JSONSchema())
  static async Delete(@This(CategoriesData) data: CategoriesData) {
    if (await data.db.em.count(Items, { category: data.value.id, deletedAt: null })) {
      throw new ConflictResponse(messages.CATEGORY_IN_USE);
    }
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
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
  @Before(CategoriesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CategoriesData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько категорий подходит под отбор")
  @Before(CategoriesFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(CategoriesData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить категорию")
  @Before(CategoryBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(CategoriesData.Saved)
  static async Add(@This(CategoriesData) data: CategoriesData, @This(CategoryBody) { body }: CategoryBody) {
    await data.write(body);
  }
}
