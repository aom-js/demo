import { mkdir, unlink, writeFile } from "node:fs/promises";
import { ConflictResponse } from "@aom-js/api";
import { Executor } from "@aom-js/transfer";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import sharp, { type Sharp } from "sharp";
import { cropBox } from "@/common/functions/images";
import { filePath, filesDir } from "@/common/functions/storage";
import { type AspectRatios, FileKinds } from "@/common/types";
import { db } from "@/config/db";
import { messages } from "@/constants";
import { Files } from "@/entities";
import { ImagesIsolator } from "@/isolators/images";

/** выше — картинка не принимается: распакованная, она заняла бы всю память */
const MAX_PIXELS = 50_000_000;

async function draw(image: Sharp, kind: FileKinds, params: string): Promise<Sharp> {
  if (kind === FileKinds.PREVIEW) return image.resize({ height: 200, withoutEnlargement: true });
  if (kind === FileKinds.JPG) return image.flatten({ background: "#fff" }).jpeg({ quality: 90 });
  const [ratio, maxWidth] = params.split(",");
  const { width, height } = await image.metadata();
  const cropped = image.extract(cropBox(width, height, ratio as AspectRatios));
  return maxWidth ? cropped.resize({ width: +maxWidth, withoutEnlargement: true }) : cropped;
}

async function render(source: string, kind: FileKinds, params: string) {
  try {
    // поворот из данных снимка применяется до обрезки: телефоны хранят его отдельно от картинки
    const upright = await sharp(source, { limitInputPixels: MAX_PIXELS }).rotate().toBuffer();
    return await (await draw(sharp(upright), kind, params)).toBuffer({ resolveWithObject: true });
  } catch (error) {
    console.warn("картинка не обработана", { source, kind, params }, error);
    throw new ConflictResponse(messages.FILE_NOT_IMAGE);
  }
}

const NAMES: Partial<Record<FileKinds, (name: string, params: string) => string>> = {
  [FileKinds.PREVIEW]: (name) => `preview-${name}`,
  [FileKinds.CROP]: (name, params) => `crop-${params.replace(":", "x").replace(",", "-")}-${name}`,
  [FileKinds.JPG]: (name) => `${name}.jpg`,
};

/** производный файл; второй одновременный вызов получает тот же, что первый */
export async function makeImage(fileId: string, kind: FileKinds, params: string): Promise<string> {
  const em = db.em.fork();
  const key = { original: fileId, kind, params };
  const ready = await em.findOne(Files, key);
  if (ready) return ready.id;

  const original = await em.findOneOrFail(Files, fileId);
  const { data, info } = await render(filePath(fileId), kind, params);
  const file = Object.assign(new Files(), {
    original,
    kind,
    params,
    name: NAMES[kind]!(original.name, params),
    // AVIF библиотека называет по контейнеру
    type: `image/${info.format === "heif" ? "avif" : info.format}`,
    size: info.size,
  });
  await mkdir(filesDir(), { recursive: true });
  await writeFile(filePath(file.id), data);
  try {
    await em.persist(file).flush();
    return file.id;
  } catch (error) {
    await unlink(filePath(file.id));
    if (!(error instanceof UniqueConstraintViolationException)) throw error;
    return (await db.em.fork().findOneOrFail(Files, key)).id;
  }
}

@Executor()
export class ImagesExecutor extends ImagesIsolator {
  static async Make(fileId: string, kind: FileKinds, params: string) {
    return makeImage(fileId, kind, params);
  }
}
