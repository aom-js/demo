import { Isolator, IsQueue, ResponseTopic, TopicTimeout } from "@aom-js/transfer";
import type { FileKinds } from "@/common/types";
import { transfer } from "@/config/transfer";

/** Обработка картинок занимает процессор, поэтому идёт в `worker`, а не в службе `files`. */
@Isolator(transfer)
export class ImagesIsolator {
  /** готовит превью, обрезку или JPG; возвращает `id` нового файла */
  @ResponseTopic()
  @IsQueue()
  @TopicTimeout(30_000)
  static async Make(fileId: string, kind: FileKinds, params: string): Promise<string> {
    return undefined as never;
  }
}
