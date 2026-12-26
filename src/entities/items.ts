import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { Collection, DecimalType, t, type Rel } from "@mikro-orm/core";
import {
  Entity,
  Index,
  ManyToMany,
  ManyToOne,
  OneToMany,
  Property,
  Unique,
} from "@mikro-orm/decorators/legacy";
import { DefaultEntity, EnabledEntity } from "@/common/entities";
import { Files } from "./files";
import { Currencies } from "./references";

@Entity()
@ComponentSchema({ description: "Категории товаров" })
export class ItemsCategories extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256 })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Описание", maxLength: 10_000, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  description?: string | null;

  @PropertySchema.String({ description: "Имя для ссылки", maxLength: 256, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  alias?: string | null;

  @PropertySchema.Type({ value: () => Files, isArray: true, description: "Картинки по порядку", readOnly: true })
  @ManyToMany({ entity: () => Files, fixedOrder: true })
  files = new Collection<Files>(this);
}

@Entity()
@ComponentSchema({ description: "Товары" })
export class Items extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256 })
  @Property({ type: t.text })
  name: string;

  @PropertySchema.String({ description: "Описание", maxLength: 10_000, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  description?: string | null;

  @PropertySchema.Type({ value: () => ItemsCategories, description: "Категория", nullable: true, readOnly: true })
  @Index()
  @ManyToOne({ entity: () => ItemsCategories, nullable: true })
  category?: Rel<ItemsCategories> | null;

  @PropertySchema.Type({ value: () => ItemsPrices, isArray: true, description: "Цены", readOnly: true })
  @OneToMany({ entity: () => ItemsPrices, mappedBy: (price) => price.item })
  prices = new Collection<ItemsPrices>(this);
}

@Entity()
@Unique({ properties: ["item", "currency"] })
@ComponentSchema({ description: "Цена товара в валюте" })
export class ItemsPrices extends DefaultEntity {
  @ManyToOne({ entity: () => Items, hidden: true })
  item: Rel<Items>;

  @PropertySchema.Type({ value: () => Currencies, description: "Валюта", readOnly: true })
  @Index()
  @ManyToOne({ entity: () => Currencies })
  currency: Rel<Currencies>;

  // numeric, а не число с плавающей точкой: копейки не теряются
  @PropertySchema.Number({ description: "Значение", minValue: 0, maxValue: 999_999_999_999.99 })
  @Property({ type: new DecimalType("number"), precision: 14, scale: 2 })
  value: number;
}
