import { ConflictResponse } from "@aom-js/api";
import { Before, Bridge, Controller, Get, Middleware, Next, Post, Responses, This, Title, UseTag } from "@aom-js/router";
import { CurrentUser } from "@/common/controllers/current-user";
import { UnavailableResponse } from "@/common/responses";
import { FileKinds } from "@/common/types";
import { Files as FilesEntity } from "@/entities";
import { CropQuery, FileID, FilesData } from "./init/data";
import { Upload } from "./init/upload";

@Controller()
@Before(FilesData.ById)
export class File {
  @Get("/")
  @Title("Сведения о файле")
  @Next(FilesData.Value)
  static async Index() {}

  @Get("/download")
  @Title("Скачать")
  @Next(FilesData.Attachment)
  static async Download() {}

  @Get("/stream")
  @Title("Показать")
  @Next(FilesData.Inline)
  static async Stream() {}

  @Get("/preview")
  @Title("Превью: 200 точек в высоту")
  @Responses(ConflictResponse.JSONSchema(), UnavailableResponse.JSONSchema())
  @Next(FilesData.Inline)
  static async Preview(@This(FilesData) file: FilesData) {
    await file.derive(FileKinds.PREVIEW);
  }

  @Get("/crop")
  @Title("Обрезка до заданных пропорций")
  @Before(CropQuery.Query)
  @Responses(ConflictResponse.JSONSchema(), UnavailableResponse.JSONSchema())
  @Next(FilesData.Inline)
  static async Crop(@This(FilesData) file: FilesData, @This(CropQuery) { query }: CropQuery) {
    await file.derive(FileKinds.CROP, [query.ratio, query.maxWidth].filter(Boolean).join(","));
  }

  @Get("/image.jpg")
  @Title("Картинка в JPG")
  @Responses(ConflictResponse.JSONSchema(), UnavailableResponse.JSONSchema())
  @Next(FilesData.Inline)
  static async Jpg(@This(FilesData) file: FilesData) {
    await file.derive(FileKinds.JPG);
  }
}

/** Загружают вошедшие, читают все: ссылку на картинку браузер открывает без токена. */
@Controller()
@Title("Файлы")
@Before(Files.Tag)
@Bridge(`/id-${FileID}`, File)
export class Files {
  @Middleware()
  @UseTag(Files)
  static async Tag() {}

  @Post("/")
  @Title("Загрузить")
  @Before(CurrentUser.Required, Upload.Read)
  @Responses(FilesEntity.JSONSchema([]))
  static async Add(@This(Upload) upload: Upload, @This(CurrentUser) { user }: CurrentUser) {
    return upload.save(user);
  }
}
