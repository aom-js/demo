import path from "node:path";
import { APP_ROOT, config } from "@/config/config";

/** каталог файлов: один и тот же у служб `files` и `worker` */
export const filesDir = () => path.resolve(APP_ROOT, config.files.dir);

/** файл лежит под своим `id`: исходное имя на путь не влияет */
export const filePath = (id: string) => path.join(filesDir(), id);
