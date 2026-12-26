export enum LoginTypes {
  PLAIN = "plain",
  EMAIL = "email",
  PHONE = "phone",
}

/** чем подтверждают логин: постоянным паролем или одноразовым кодом */
export enum SecretTypes {
  PASSWORD = "password",
  CODE = "code",
}

export enum Genders {
  MALE = "male",
  FEMALE = "female",
}

export enum AspectRatios {
  "1_1" = "1:1",
  "16_9" = "16:9",
  "4_5" = "4:5",
  "4_3" = "4:3",
}

/** загруженный файл или производный от него */
export enum FileKinds {
  ORIGINAL = "original",
  PREVIEW = "preview",
  CROP = "crop",
  JPG = "jpg",
}

/** что можно приложить к публикации */
export enum AttachmentTypes {
  ITEMS = "Items",
  USERS = "Users",
}

/** Типы прав: какой сотрудник вообще может пройти маркер, см. docs/access.md */
export enum Permissions {
  /** справочники, товары, публикации: любой сотрудник, точки открывает роль */
  CONTENT = "content",
  /** пользователи и роли: только суперадминистратор */
  ADMIN = "admin",
}
