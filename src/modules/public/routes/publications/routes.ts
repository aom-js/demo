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
import { AttachmentID, AttachmentsData, PublicationID, PublicationsData, PublicationsFilter } from "./init/data";

@Controller()
export class Attachment {
  @Get("/")
  @Title("Вложение")
  @Before(AttachmentsData.OfPublication, AttachmentsData.ById)
  @Next(AttachmentsData.Value)
  static async Index() {}
}

@Controller()
@Title("Вложения")
@Before(Attachments.Tag)
@Bridge(`/id-${AttachmentID}`, Attachment)
export class Attachments {
  @Middleware()
  @UseTag(Attachments)
  static async Tag() {}

  @Get("/")
  @Title("Список вложений")
  @Before(AttachmentsData.OfPublication, AttachmentsData.Query)
  @Next(AttachmentsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько вложений")
  @Before(AttachmentsData.OfPublication, AttachmentsData.Query)
  @Next(AttachmentsData.Count)
  static async Total() {}
}

@Controller()
@Bridge("/attachments", Attachments)
export class Publication {
  @Get("/")
  @Title("Публикация")
  @Description("Одна публикация с картинками и вложениями")
  @Before(PublicationsData.ById)
  @MCPPoint()
  @Next(PublicationsData.Value)
  static async Index() {}
}

@Controller()
@Title("Публикации")
@Before(Publications.Tag)
@Bridge(`/id-${PublicationID}`, Publication)
export class Publications {
  @Middleware()
  @UseTag(Publications)
  @MergeNextTags()
  static async Tag() {}

  @Get("/")
  @Title("Список публикаций")
  @Description("Публикации с картинками и вложениями; можно искать по части заголовка")
  @Before(PublicationsFilter.Apply)
  @MCPPoint()
  @Next(PublicationsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько публикаций подходит под отбор")
  @Before(PublicationsFilter.Apply)
  @Next(PublicationsData.Count)
  static async Total() {}
}
