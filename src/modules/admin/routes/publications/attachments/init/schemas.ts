import { ComponentSchema, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { PublicationsAttachments } from "@/entities";

@ComponentSchema({ description: "Вложение: товар или пользователь" })
export class AttachmentDTO extends PickType(PublicationsAttachments, ["referenceName"]) {
  @PropertySchema.String({ description: "ID приложенного", decorators: [IsUUID()] })
  referenceId: string;
}
