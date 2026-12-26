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
import { PublicationsData } from "../init/data";
import { AttachmentBody, AttachmentID, AttachmentsData } from "./init/data";

@Controller()
export class Attachment {
  @Get("/")
  @Title("Вложение")
  @Before(AttachmentsData.OfPublication, AttachmentsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(AttachmentsData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Заменить вложение")
  @Before(AttachmentsData.OfPublication, AttachmentsData.ById, AttachmentBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(AttachmentsData.Saved)
  static async Patch(@This(AttachmentsData) data: AttachmentsData, @This(AttachmentBody) { body }: AttachmentBody) {
    await data.write(body);
  }

  @Delete("/")
  @Title("Удалить вложение")
  @Before(AttachmentsData.OfPublication, AttachmentsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema())
  static async Delete(@This(AttachmentsData) data: AttachmentsData) {
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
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
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(AttachmentsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько вложений")
  @Before(AttachmentsData.OfPublication, AttachmentsData.Query)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(AttachmentsData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить вложение")
  @Before(PublicationsData.ById, AttachmentBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(AttachmentsData.Saved)
  static async Add(
    @This(AttachmentsData) data: AttachmentsData,
    @This(PublicationsData) { value }: PublicationsData,
    @This(AttachmentBody) { body }: AttachmentBody,
  ) {
    await data.write(body, value);
  }
}
