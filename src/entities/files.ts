import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { t, type Rel } from "@mikro-orm/core";
import { Entity, Enum, ManyToOne, Property, Unique } from "@mikro-orm/decorators/legacy";
import { DefaultEntity } from "@/common/entities";
import { FileKinds } from "@/common/types";
import { Users } from "./users";

/**
 * Файл на диске лежит под именем `id`, исходное имя — только в базе. Превью, обрезка и JPG —
 * тоже файлы: со ссылкой на исходный и параметрами, по одному на каждый набор параметров.
 */
@Entity()
@Unique({ properties: ["original", "kind", "params"] })
@ComponentSchema({ description: "Файлы" })
export class Files extends DefaultEntity {
  @PropertySchema.String({ description: "Имя файла", readOnly: true })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Тип содержимого", readOnly: true, examples: ["image/png"] })
  @Property({ type: t.text })
  type: string;

  @PropertySchema.Number({ description: "Размер в байтах", readOnly: true })
  @Property({ type: t.integer })
  size: number;

  @PropertySchema.Enum({ value: FileKinds, description: "Исходный или производный", readOnly: true })
  @Enum({ items: () => FileKinds })
  kind: FileKinds = FileKinds.ORIGINAL;

  @PropertySchema.String({ description: "Параметры производного файла", readOnly: true })
  @Property({ type: t.text })
  params: string = "";

  @ManyToOne({ entity: () => Files, nullable: true, hidden: true })
  original?: Rel<Files> | null;

  @ManyToOne({ entity: () => Users, nullable: true, hidden: true })
  user?: Rel<Users> | null;
}
