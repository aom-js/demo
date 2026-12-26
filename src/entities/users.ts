import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { Collection, t, type Rel } from "@mikro-orm/core";
import {
  Embeddable,
  Embedded,
  Entity,
  Enum,
  Index,
  ManyToMany,
  ManyToOne,
  OneToMany,
  Property,
  Unique,
} from "@mikro-orm/decorators/legacy";
import { DefaultEntity, EnabledEntity } from "@/common/entities";
import { Genders, LoginTypes, SecretTypes } from "@/common/types";
import { Files } from "./files";
import { Roles } from "./roles";

/** Профиль — колонки `profile_*` в таблице пользователей. */
@Embeddable()
@ComponentSchema({ description: "Профиль пользователя" })
export class UserProfile {
  @PropertySchema.String({ description: "Имя", minLength: 2, maxLength: 128, examples: ["Иван"] })
  @Property({ type: t.text, nullable: true })
  name: string;

  @PropertySchema.String({ description: "Фамилия", maxLength: 128, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  surname?: string | null;

  @PropertySchema.String({ description: "Отчество", maxLength: 128, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  middlename?: string | null;

  @PropertySchema.String({
    description: "Дата рождения",
    format: "date",
    isOptional: true,
    nullable: true,
    examples: ["1990-05-17"],
  })
  @Property({ type: t.date, nullable: true })
  birthDate?: string | null;

  @PropertySchema.String({ description: "О себе", maxLength: 4000, isOptional: true, nullable: true })
  @Property({ type: t.text, nullable: true })
  description?: string | null;

  @PropertySchema.Enum({ value: Genders, description: "Пол", isOptional: true, nullable: true })
  @Enum({ items: () => Genders, nullable: true })
  gender?: Genders | null;
}

@Entity()
@ComponentSchema({ description: "Пользователи" })
export class Users extends EnabledEntity {
  @PropertySchema.Number({ description: "Номер по порядку, выдаёт база", readOnly: true })
  @Property({ type: t.integer, autoincrement: true })
  @Unique()
  readonly ident: number;

  @PropertySchema.Type({ value: () => UserProfile, description: "Профиль", isOptional: true, nullable: true })
  @Embedded(() => UserProfile, { nullable: true })
  profile?: UserProfile | null;

  @PropertySchema.Type({ value: () => Files, description: "Фотография", isOptional: true, readOnly: true })
  @ManyToOne({ entity: () => Files, nullable: true })
  photo?: Rel<Files> | null;

  @PropertySchema.Boolean({ description: "Суперадминистратор: открыты все маршруты" })
  @Property({ type: t.boolean })
  isSuperAdmin: boolean = false;

  @PropertySchema.Date({ description: "Принята политика персональных данных", readOnly: true, nullable: true })
  @Property({ type: t.datetime, nullable: true })
  privacyConfirmedAt?: Date | null;

  @PropertySchema.Date({ description: "Принято пользовательское соглашение", readOnly: true, nullable: true })
  @Property({ type: t.datetime, nullable: true })
  policyConfirmedAt?: Date | null;

  @PropertySchema.Type({ value: () => Logins, isArray: true, description: "Логины", isOptional: true, readOnly: true })
  @OneToMany({ entity: () => Logins, mappedBy: (login) => login.user, where: { deletedAt: null } })
  logins = new Collection<Logins>(this);

  @PropertySchema.Type({ value: () => Roles, isArray: true, description: "Роли", isOptional: true, readOnly: true })
  @ManyToMany({ entity: () => Roles })
  roles = new Collection<Roles>(this);
}

@Entity()
// удалённый логин не мешает завести такой же снова
@Unique({ properties: ["type", "value"], where: { deletedAt: null } })
@ComponentSchema({ description: "Логины пользователя" })
export class Logins extends EnabledEntity {
  @PropertySchema.Enum({ value: LoginTypes, description: "Тип логина" })
  @Enum({ items: () => LoginTypes })
  type: LoginTypes;

  @PropertySchema.String({
    description: "Логин, адрес почты или телефон",
    minLength: 1,
    maxLength: 256,
    examples: ["ivan@example.com"],
  })
  @Property({ type: t.text })
  value: string;

  @PropertySchema.Date({ description: "Последний вход", readOnly: true, nullable: true })
  @Property({ type: t.datetime, nullable: true })
  lastLoginAt?: Date | null;

  @Index()
  @ManyToOne({ entity: () => Users, hidden: true })
  user: Rel<Users>;
}

/** Пароль и код — по одной строке на логин; хранится хеш, а не само значение. */
@Entity()
@Unique({ properties: ["login", "type"] })
export class LoginsSecrets extends DefaultEntity {
  @ManyToOne({ entity: () => Logins, hidden: true })
  login: Rel<Logins>;

  @Enum({ items: () => SecretTypes })
  type: SecretTypes;

  @Property({ type: t.text, hidden: true })
  hash: string;

  /** у пароля срока нет */
  @Property({ type: t.datetime, nullable: true })
  expiredAt?: Date | null;

  /** неверных вводов подряд */
  @Property({ type: t.integer })
  failures: number = 0;
}

/** Выданный токен: в базе только хеш, сам токен знает лишь клиент. */
@Entity()
export class LoginsTokens extends DefaultEntity {
  @Index()
  @ManyToOne({ entity: () => Logins, hidden: true })
  login: Rel<Logins>;

  @Property({ type: t.text, hidden: true })
  @Unique()
  hash: string;

  @Property({ type: t.datetime })
  expiredAt: Date;
}
