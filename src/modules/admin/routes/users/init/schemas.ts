import { ComponentSchema, PartialType, PickType, PropertySchema } from "@aom-js/schemer";
import { IsUUID } from "class-validator";
import { IDFilterDTO } from "@/common/controllers/query";
import { UserProfile, Users } from "@/entities";

@ComponentSchema({ description: "Пользователь" })
export class UserBodyDTO extends PickType(Users, ["enabled", "profile"]) {
  @PropertySchema.String({
    description: "ID файла с фотографией",
    isOptional: true,
    nullable: true,
    decorators: [IsUUID()],
  })
  photoId?: string | null;
}

@ComponentSchema({ description: "Изменения профиля" })
export class UserProfilePatchDTO extends PartialType(UserProfile) {}

@ComponentSchema({ description: "Изменения пользователя" })
export class UserPatchDTO extends PartialType(PickType(UserBodyDTO, ["enabled", "photoId"])) {
  @PropertySchema.Type({
    value: () => UserProfilePatchDTO,
    description: "Профиль: меняются только присланные поля",
    isOptional: true,
    nullable: true,
  })
  profile?: UserProfilePatchDTO | null;
}

@ComponentSchema({ description: "Отбор пользователей" })
export class UsersFilterDTO extends IDFilterDTO {
  @PropertySchema.String({ description: "Слова из имени, фамилии или логина", minLength: 1, isOptional: true })
  username?: string;

  @PropertySchema.String({ description: "Телефон", minLength: 1, isOptional: true })
  phone?: string;

  @PropertySchema.String({ description: "Почта", minLength: 1, isOptional: true })
  email?: string;

  @PropertySchema.Boolean({ description: "Ни разу не входили", isOptional: true })
  unauthorized?: boolean;

  @PropertySchema.Boolean({ description: "Включён", isOptional: true })
  enabled?: boolean;
}
