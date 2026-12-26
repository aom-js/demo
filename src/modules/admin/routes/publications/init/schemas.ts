import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { IDFilterDTO } from "@/common/controllers/query";
import { Publications } from "@/entities";
import { AttachmentDTO } from "../attachments/init/schemas";

@ComponentSchema({ description: "Публикация" })
export class PublicationBodyDTO extends PickType(Publications, ["title", "content", "filesAspectRatio", "enabled"]) {
  @PropertySchema.String({
    description: "ID картинок по порядку: список заменяется целиком",
    isArray: true,
    isOptional: true,
    decorators: [IsUUID("all", { each: true })],
  })
  filesId?: string[];
}

@ComponentSchema({ description: "Изменения публикации" })
export class PublicationPatchDTO extends PartialType(PublicationBodyDTO) {}

@ComponentSchema({ description: "Публикация вместе со всеми вложениями" })
export class PublicationSetDTO {
  @PropertySchema.Type({ value: () => PublicationPatchDTO, description: "Изменения публикации" })
  publication: PublicationPatchDTO;

  @PropertySchema.Type({ value: () => AttachmentDTO, isArray: true, description: "Новый набор вложений целиком" })
  attachments: AttachmentDTO[];
}

@ComponentSchema({ description: "Отбор публикаций" })
export class PublicationsFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Часть заголовка", isOptional: true })
  title?: string;

  @PropertySchema.Boolean({ description: "Включена", isOptional: true })
  enabled?: boolean;
}
