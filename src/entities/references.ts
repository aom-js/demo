import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { Collection, t } from "@mikro-orm/core";
import { Entity, ManyToMany, Property } from "@mikro-orm/decorators/legacy";
import { IsInt } from "class-validator";
import { DefaultEntity, EnabledEntity } from "@/common/entities";

@Entity()
@ComponentSchema({ description: "Торговые площадки" })
export class Marketplaces extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256 })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Ссылка", maxLength: 2048, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  url?: string | null;

  @PropertySchema.String({ description: "Цвет шрифта", maxLength: 32, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  fontColor?: string | null;

  @PropertySchema.String({ description: "Цвет фона", maxLength: 32, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  bgColor?: string | null;
}

@Entity()
@ComponentSchema({ description: "Страны" })
export class Countries extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256 })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Код", maxLength: 16, isOptional: true, nullable: true, examples: ["RU"] })
  @Property({ type: t.text, nullable: true })
  code?: string | null;

  @PropertySchema.Type({
    value: () => Marketplaces,
    isArray: true,
    description: "Площадки, которые работают в стране",
    isOptional: true,
    readOnly: true,
  })
  @ManyToMany({ entity: () => Marketplaces })
  marketplaces = new Collection<Marketplaces>(this);
}

@Entity()
@ComponentSchema({ description: "Валюты" })
export class Currencies extends DefaultEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256, examples: ["Рубль"] })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Символ", minLength: 1, maxLength: 8, examples: ["₽"] })
  @Property({ type: t.text })
  symbol: string;

  @PropertySchema.String({ description: "Код ISO 4217", minLength: 3, maxLength: 3, examples: ["RUB"] })
  @Property({ type: t.text })
  isoName: string;

  @PropertySchema.Number({
    description: "Цифровой код ISO 4217",
    minValue: 1,
    maxValue: 999,
    examples: [643],
    decorators: [IsInt()],
  })
  @Property({ type: t.integer })
  isoCode: number;
}
