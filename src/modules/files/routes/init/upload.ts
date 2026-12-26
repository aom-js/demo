import type { IncomingMessage } from "node:http";
import { mkdir, unlink } from "node:fs/promises";
import { type HttpCtx, PayloadTooLargeResponse, WrongDataResponse } from "@aom-js/api";
import { Controller, Ctx, Middleware, RequestBody, Responses, This } from "@aom-js/router";
import formidable, { type File } from "formidable";
import { v7 as uuidv7 } from "uuid";
import { DBData } from "@/common/controllers/db-data";
import { filesDir } from "@/common/functions/storage";
import { config } from "@/config/config";
import { messages } from "@/constants";
import { Files, type Users } from "@/entities";

/** тип прислал клиент: негодный в заголовок ответа не попадёт */
const typeOf = (mimetype: string | null) =>
  mimetype && /^[\w.+-]+\/[\w.+-]+(; ?charset=[\w-]+)?$/.test(mimetype) ? mimetype : "application/octet-stream";

const erase = (files: File[]) => Promise.all(files.map(({ filepath }) => unlink(filepath)));

/** Файлы из формы: пишутся на диск по мере чтения, сразу под своими `id`. */
@Controller()
export class Upload {
  files: File[];

  constructor(@This(DBData) readonly db: DBData) {}

  /** стоит после проверки токена: до неё ни байта формы не читается */
  @Middleware()
  @RequestBody({
    description: "Форма с файлами",
    contentType: "multipart/form-data",
    schema: { type: "object", properties: { file: { type: "array", items: { type: "string", format: "binary" } } } },
  })
  @Responses(WrongDataResponse.JSONSchema(), PayloadTooLargeResponse.JSONSchema())
  static async Read(@This() self: Upload, @Ctx() ctx: HttpCtx) {
    try {
      self.files = await self.parse(ctx.req);
    } catch (error) {
      // остаток формы не нужен: соединение закроется вместе с ответом
      ctx.res.setHeader("Connection", "close");
      ctx.req.resume();
      const { httpCode } = error as { httpCode?: number };
      if (httpCode === 413) throw new PayloadTooLargeResponse(messages.FILE_TOO_LARGE);
      if (httpCode) throw new WrongDataResponse(messages.FILE_WRONG_FORM);
      throw error;
    }
    if (!self.files.length) throw new WrongDataResponse(messages.FILE_WRONG_FORM);
  }

  private async parse(req: IncomingMessage) {
    const { maxFileSize, maxFiles } = config.files;
    await mkdir(filesDir(), { recursive: true });
    let count = 0;
    let failed = false;
    const form = formidable({
      uploadDir: filesDir(),
      filename: () => uuidv7(),
      maxFileSize,
      // не `maxFiles`: отказав, formidable успевает открыть следующий файл и оставляет его на диске
      filter: () => !failed && ++count <= maxFiles,
      maxTotalFileSize: maxFileSize * maxFiles,
      maxFieldsSize: 1024,
    });
    // то, что записано до ошибки, formidable удаляет сам
    form.on("error", () => (failed = true));
    const [, parts] = await form.parse(req);
    // formidable отдаёт файлы по мере записи; имена (uuid v7) идут по возрастанию в порядке формы
    const files = Object.values(parts)
      .flatMap((list) => list ?? [])
      .sort((a, b) => (a.newFilename < b.newFilename ? -1 : 1));
    if (count > maxFiles) {
      await erase(files);
      throw new PayloadTooLargeResponse(messages.FILE_TOO_LARGE);
    }
    return files;
  }

  /** записи о файлах; не удалось — на диске не остаётся ничего */
  async save(user: Users): Promise<Files[]> {
    const rows = this.files.map(({ newFilename, originalFilename, mimetype, size }) =>
      Object.assign(new Files(), {
        id: newFilename,
        name: originalFilename || newFilename,
        type: typeOf(mimetype),
        size,
        user,
      }),
    );
    try {
      await this.db.em.persist(rows).flush();
    } catch (error) {
      await erase(this.files);
      throw error;
    }
    return rows;
  }
}
