import { Executor } from "@aom-js/transfer";
import type { LoginTypes } from "@/common/types";
import { PusherIsolator, type PushMessage } from "@/isolators/pusher";
import { sendPush } from "./providers";

/** Выполняет `PusherIsolator.Send(…)`: импорт этого файла подписывает процесс на сообщения. */
@Executor()
export class PusherExecutor extends PusherIsolator {
  static async Send(type: LoginTypes, to: string, message: PushMessage) {
    return sendPush(type, to, message);
  }
}
