import { open } from "node:fs/promises";
import {
  ConflictResponse,
  type HttpCtx,
  NotFoundResponse,
  QueryStringBuilder,
  UUIDParam,
} from "@aom-js/api";
import { Controller, Ctx, Nextpoint, Responses, This } from "@aom-js/router";
import { EntityData } from "@/common/controllers/entity";
import { filePath } from "@/common/functions/storage";
import { UnavailableResponse } from "@/common/responses";
import type { FileKinds } from "@/common/types";
import { messages } from "@/constants";
import { Files } from "@/entities";
import { ImagesIsolator } from "@/isolators/images";
import { CropDTO } from "./schemas";

@Controller()
export class FileID extends UUIDParam("fileId") {}

@Controller()
export class CropQuery extends QueryStringBuilder(CropDTO) {}

const CONTENT = { status: 200, contentType: "application/octet-stream", schema: { type: "string", format: "binary" } } as const;

@Controller()
export class FilesData extends EntityData(Files, FileID) {
  /** заменяет файл на производный: готовый берёт из базы, новый заказывает работнику */
  async derive(kind: FileKinds, params = "") {
    const { type, id } = this.value;
    // SVG и так любого размера; рисовать чужой код на сервере незачем
    if (type === "image/svg+xml") return;
    if (!type.startsWith("image/")) throw new ConflictResponse(messages.FILE_NOT_IMAGE);
    const { em } = this.db;
    this.value =
      (await em.findOne(Files, { original: id, kind, params })) ??
      (await em.findOneOrFail(Files, await this.request(id, kind, params)));
  }

  private request(id: string, kind: FileKinds, params: string) {
    return ImagesIsolator.Make(id, kind, params).catch((error) => {
      // работник ответил, что это не картинка; остальное — не ответил или сломался
      if (error.status === ConflictResponse.status) throw new ConflictResponse(messages.FILE_NOT_IMAGE);
      console.error("картинка не подготовлена", error);
      throw new UnavailableResponse(messages.FILE_NOT_READY);
    });
  }

  private async send({ res }: HttpCtx, disposition: "inline" | "attachment") {
    const { id, name, type, size } = this.value;
    const handle = await open(filePath(id)).catch(() => null);
    if (!handle) throw new NotFoundResponse(messages.ERROR_NOT_FOUND);
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Length", size);
    res.setHeader("Content-Disposition", `${disposition};filename*=UTF-8''${encodeURIComponent(name)}`);
    // содержимое чужое: браузер не выполнит в нём скрипты и не примет текст за страницу
    res.setHeader("Content-Security-Policy", "sandbox");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return handle.createReadStream();
  }

  /** ответ: содержимое файла для показа на странице */
  @Nextpoint()
  @Responses({ ...CONTENT, description: "Содержимое файла" })
  static async Inline(@This() self: FilesData, @Ctx() ctx: HttpCtx) {
    return self.send(ctx, "inline");
  }

  /** ответ: содержимое файла для сохранения */
  @Nextpoint()
  @Responses({ ...CONTENT, description: "Содержимое файла" })
  static async Attachment(@This() self: FilesData, @Ctx() ctx: HttpCtx) {
    return self.send(ctx, "attachment");
  }
}
