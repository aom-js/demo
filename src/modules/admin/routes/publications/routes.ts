import { MessageResponse, WrongDataResponse } from "@aom-js/api";
import {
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
} from "@aom-js/router";
import { LockMode } from "@mikro-orm/postgresql";
import { AccessController } from "@/common/controllers/access";
import { CurrentUser } from "@/common/controllers/current-user";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { attachmentOf, attachmentsFields } from "./attachments/init/data";
import { Attachments } from "./attachments/routes";
import {
  PublicationBody,
  PublicationID,
  PublicationPatchBody,
  PublicationsData,
  PublicationSetBody,
  PublicationsFilter,
} from "./init/data";

@Controller()
@Bridge("/attachments", Attachments)
export class Publication {
  @Get("/")
  @Title("Публикация")
  @Before(PublicationsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(PublicationsData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить публикацию")
  @Before(PublicationsData.ById, PublicationPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(PublicationsData.Saved)
  static async Patch(
    @This(PublicationsData) data: PublicationsData,
    @This(PublicationPatchBody) { body }: PublicationPatchBody,
  ) {
    await data.write(body);
  }

  /** Составная запись: всё проверяется до первого изменения и записывается одной транзакцией. */
  @Post("/set")
  @Title("Заменить публикацию вместе с вложениями")
  @Before(PublicationsData.ById, PublicationSetBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(PublicationsData.Saved)
  static async Set(
    @This(PublicationsData) data: PublicationsData,
    @This(PublicationSetBody) { body }: PublicationSetBody,
  ) {
    const { em } = data.db;
    const attachments = await attachmentsFields(em, body.attachments);
    await data.db.transaction(async () => {
      // вторая одновременная замена подождёт первую, иначе наборы вложений смешаются
      await em.lock(data.value, LockMode.PESSIMISTIC_WRITE);
      await data.write(body.publication);
      await data.removeAttachments();
      await em.persist(attachments.map((fields) => attachmentOf(data.value, fields))).flush();
    });
  }

  @Delete("/")
  @Title("Удалить публикацию")
  @Before(PublicationsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema())
  static async Delete(@This(PublicationsData) data: PublicationsData) {
    await data.db.transaction(async () => {
      await data.removeAttachments();
      await data.remove();
    });
    return new MessageResponse(messages.DELETED);
  }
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
  @Before(PublicationsFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(PublicationsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько публикаций подходит под отбор")
  @Before(PublicationsFilter.Apply)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(PublicationsData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить публикацию")
  @Before(PublicationBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(PublicationsData.Saved)
  static async Add(
    @This(PublicationsData) data: PublicationsData,
    @This(PublicationBody) { body }: PublicationBody,
    @This(CurrentUser) { user }: CurrentUser,
  ) {
    await data.write(body, user);
  }
}
