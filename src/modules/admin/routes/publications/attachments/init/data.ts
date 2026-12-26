import { UUIDParam } from "@aom-js/api";
import { Before, Controller, Middleware, This } from "@aom-js/router";
import type { EntityManager } from "@mikro-orm/postgresql";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { checkReferences } from "@/common/functions/references";
import { AttachmentTypes } from "@/common/types";
import { Items, type Publications, PublicationsAttachments, Users } from "@/entities";
import { PublicationsData } from "../../init/data";
import { AttachmentDTO } from "./schemas";

type AttachmentFields = Pick<PublicationsAttachments, "referenceName" | "item" | "user">;

/** пара «вид и id» → ссылка на существующую запись; хотя бы одной нет — 400 */
export async function attachmentsFields(em: EntityManager, list: AttachmentDTO[]): Promise<AttachmentFields[]> {
  const idsOf = (type: AttachmentTypes) =>
    list.filter(({ referenceName }) => referenceName === type).map(({ referenceId }) => referenceId);
  const items = await checkReferences(em, Items, "referenceId", idsOf(AttachmentTypes.ITEMS));
  const users = await checkReferences(em, Users, "referenceId", idsOf(AttachmentTypes.USERS));
  // записи приходят в порядке запрошенных id, поэтому их можно снимать по одной
  return list.map(({ referenceName }) =>
    referenceName === AttachmentTypes.ITEMS
      ? { referenceName, item: items.shift()!, user: null }
      : { referenceName, item: null, user: users.shift()! },
  );
}

export const attachmentOf = (publication: Publications, fields: AttachmentFields) =>
  Object.assign(new PublicationsAttachments(), { publication, ...fields });

@Controller()
export class AttachmentID extends UUIDParam("attachmentId") {}

@Controller()
export class AttachmentBody extends BodyBuilder(AttachmentDTO) {}

/** Вложения одной публикации: сначала находится она сама, затем выборка сужается до неё. */
@Controller()
export class AttachmentsData extends EntityData(PublicationsAttachments, AttachmentID) {
  /** в порядке добавления */
  order = { id: "asc" };

  @Middleware()
  @Before(PublicationsData.ById)
  static async OfPublication(@This() self: AttachmentsData, @This(PublicationsData) { value }: PublicationsData) {
    self.where.push({ publication: value.id });
  }

  async write(body: AttachmentDTO, publication?: Publications) {
    const [fields] = await attachmentsFields(this.db.em, [body]);
    await this.save({ ...fields, publication });
  }
}
