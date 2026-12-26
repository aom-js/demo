import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { ComponentSchema, OmitType, PropertySchema } from "@aom-js/schemer";
import { EntityData } from "@/common/controllers/entity";
import { IDFilterDTO } from "@/common/controllers/query";
import { contains } from "@/common/functions/ilike";
import { VISIBLE, VISIBLE_ATTACHMENT } from "@/common/visible";
import { Publications, PublicationsAttachments } from "@/entities";

@ComponentSchema({ description: "Отбор публикаций" })
export class PublicationsFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть заголовка", isOptional: true })
  title?: string;
}

/** Публикация без автора: о сотрудниках открытое API не рассказывает. */
@ComponentSchema({ description: "Публикация" })
export class PublicationView extends OmitType(Publications, ["user"]) {}

@Controller()
export class PublicationID extends UUIDParam("publicationId") {}

@Controller()
export class PublicationsData extends EntityData(
  Publications,
  PublicationID,
  ["files", "attachments"],
  PublicationView,
) {
  options = { exclude: ["user"], populateFilter: { attachments: VISIBLE_ATTACHMENT } };

  conditions() {
    return VISIBLE;
  }
}

@Controller()
export class PublicationsFilter extends QueryStringBuilder(PublicationsFilterDTO) {
  @Middleware()
  @Before(PublicationsFilter.Query, PublicationsData.Query)
  static async Apply(@This() { query }: PublicationsFilter, @This(PublicationsData) data: PublicationsData) {
    data.filter(query, { title: query.title && contains(query.title) });
  }
}

@Controller()
export class AttachmentID extends UUIDParam("attachmentId") {}

/** Вложения одной видимой публикации. */
@Controller()
export class AttachmentsData extends EntityData(PublicationsAttachments, AttachmentID) {
  order = { id: "asc" };

  conditions() {
    return VISIBLE_ATTACHMENT;
  }

  @Middleware()
  @Before(PublicationsData.ById)
  static async OfPublication(@This() self: AttachmentsData, @This(PublicationsData) { value }: PublicationsData) {
    self.where.push({ publication: value.id });
  }
}
