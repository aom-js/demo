import { Isolator, IsQueue, ResponseTopic, TopicTimeout } from "@aom-js/transfer";
import type { LoginTypes } from "@/common/types";
import { transfer } from "@/config/transfer";

export type PushMessage = { title: string; body: string; html?: string };

/**
 * Письма и SMS. Здесь только договор: вызов `PusherIsolator.Send(…)` уходит в NATS, выполняет его
 * процесс `worker` — см. `src/executors/pusher.ts`.
 */
@Isolator(transfer)
export class PusherIsolator {
  /**
   * `@ResponseTopic` — вызывающий ждёт ответа, `@IsQueue` — сообщение берёт один работник,
   * `@TopicTimeout` — без ответа за 10 секунд вызов завершается ошибкой.
   */
  @ResponseTopic()
  @IsQueue()
  @TopicTimeout(10_000)
  static async Send(type: LoginTypes, to: string, message: PushMessage): Promise<boolean> {
    return undefined as never;
  }
}
