import { QueryStringBuilder, UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { contains } from "@/common/functions/ilike";
import { checkReferences, IMAGE } from "@/common/functions/references";
import { Files, Publications, PublicationsAttachments, type Users } from "@/entities";
import { PublicationBodyDTO, PublicationPatchDTO, PublicationSetDTO, PublicationsFilterDTO, PublicationView } from "./schemas";

@Controller()
export class PublicationID extends UUIDParam("publicationId") {}

@Controller()
export class PublicationBody extends BodyBuilder(PublicationBodyDTO) {}

@Controller()
export class PublicationPatchBody extends BodyBuilder(PublicationPatchDTO) {}

@Controller()
export class PublicationSetBody extends BodyBuilder(PublicationSetDTO) {}

@Controller()
export class PublicationsData extends EntityData(
  Publications,
  PublicationID,
  ["files", "user", "attachments"],
  PublicationView,
) {
  /** о чужом авторе — только имя: раздел пользователей этому сотруднику может быть закрыт */
  options = {
    fields: ["*", "files.*", "attachments.*", "user.ident", "user.profile.name", "user.profile.surname"],
  };

  /** `user` — автор: передаётся только при создании */
  async write({ filesId, ...fields }: PublicationPatchDTO, user?: Users) {
    const files = filesId && (await checkReferences(this.db.em, Files, "filesId", filesId, IMAGE));
    await this.save({ ...fields, files, user });
  }

  /** вложения уходят вместе с публикацией: иначе товар из них нельзя было бы удалить */
  async removeAttachments() {
    const { em } = this.db;
    await em.nativeUpdate(
      PublicationsAttachments,
      { publication: this.value.id, deletedAt: null },
      { deletedAt: new Date() },
    );
  }
}

@Controller()
export class PublicationsFilter extends QueryStringBuilder(PublicationsFilterDTO) {
  @Middleware()
  @Before(PublicationsFilter.Query, PublicationsData.Query)
  static async Apply(@This() { query }: PublicationsFilter, @This(PublicationsData) data: PublicationsData) {
    data.filter(query, { title: contains(query.title), enabled: query.enabled });
  }
}
