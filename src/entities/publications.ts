import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { Collection, t, type Rel } from "@mikro-orm/core";
import {
  Check,
  Entity,
  Enum,
  Index,
  ManyToMany,
  ManyToOne,
  OneToMany,
  Property,
} from "@mikro-orm/decorators/legacy";
import { DefaultEntity, EnabledEntity } from "@/common/entities";
import { AspectRatios, AttachmentTypes } from "@/common/types";
import { Files } from "./files";
import { Items } from "./items";
import { Users } from "./users";

@Entity()
@ComponentSchema({ description: "Публикации" })
export class Publications extends EnabledEntity {
  @PropertySchema.String({ description: "Заголовок", minLength: 1, maxLength: 512 })
  @Property({ type: t.text })
  title: string;

  @PropertySchema.String({ description: "Содержимое", maxLength: 100_000, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  content?: string | null;

  @PropertySchema.Enum({
    value: AspectRatios,
    description: "Пропорции, до которых клиенту обрезать картинки",
    isOptional: true,
    nullable: true,
  })
  @Enum({ items: () => AspectRatios, nullable: true })
  filesAspectRatio?: AspectRatios | null;

  @PropertySchema.Type({ value: () => Files, isArray: true, description: "Картинки по порядку", readOnly: true })
  @ManyToMany({ entity: () => Files, fixedOrder: true })
  files = new Collection<Files>(this);

  @PropertySchema.Type({ value: () => Users, description: "Автор", readOnly: true })
  @ManyToOne({ entity: () => Users })
  user: Rel<Users>;

  @PropertySchema.Type({
    value: () => PublicationsAttachments,
    isArray: true,
    description: "Вложения в порядке добавления",
    readOnly: true,
  })
  @OneToMany({
    entity: () => PublicationsAttachments,
    mappedBy: (attachment) => attachment.publication,
    where: { deletedAt: null },
    orderBy: { id: "asc" },
  })
  attachments = new Collection<PublicationsAttachments>(this);
}

/**
 * Вложение — товар или пользователь. Каждому виду — своя внешняя ссылка, поэтому база следит
 * за целостностью; клиент видит пару `referenceName` и `referenceId`.
 */
@Entity()
@Check({
  name: "publications_attachments_reference_check",
  expression: `(reference_name = 'Items' and item_id is not null and user_id is null)
    or (reference_name = 'Users' and user_id is not null and item_id is null)`,
})
@ComponentSchema({ description: "Вложения публикаций" })
export class PublicationsAttachments extends DefaultEntity {
  @Index()
  @ManyToOne({ entity: () => Publications, hidden: true })
  publication: Rel<Publications>;

  @PropertySchema.Enum({ value: AttachmentTypes, description: "Что приложено" })
  @Enum({ items: () => AttachmentTypes })
  referenceName: AttachmentTypes;

  @Index()
  @ManyToOne({ entity: () => Items, nullable: true, hidden: true })
  item?: Rel<Items> | null;

  @Index()
  @ManyToOne({ entity: () => Users, nullable: true, hidden: true })
  user?: Rel<Users> | null;

  @PropertySchema.String({ description: "ID приложенного", format: "uuid" })
  @Property({ type: "string", persist: false })
  get referenceId(): string {
    return (this.item ?? this.user)!.id;
  }
}
