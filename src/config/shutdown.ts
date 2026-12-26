/* остановка по SIGTERM и SIGINT: движок даёт методы, порядок знает приложение */
import { Server } from "@aom-js/api";
import { db } from "./db";
import { nats } from "./nats";
import { transfer } from "./transfer";

type Step = [name: string, stop: () => unknown];

/**
 * Шаги по порядку, каждый ждёт предыдущий; упавший шаг не отменяет следующие.
 *
 * @returns код выхода: 0 — всё остановлено, 1 — ошибка шага или вышло время
 */
export async function stopInOrder(steps: Step[], timeoutMs: number): Promise<number> {
  let current = "";
  let code = 0;
  const run = (async () => {
    for (const [name, stop] of steps) {
      current = name;
      try {
        await stop();
      } catch (e) {
        code = 1;
        console.error(`остановка: шаг "${name}" не удался`, e);
      }
    }
    return code;
  })();
  let timer: Timer;
  const expired = new Promise<number>((resolve) => {
    timer = setTimeout(() => {
      console.error(`остановка: шаг "${current}" не уложился в ${timeoutMs} мс`);
      resolve(1);
    }, timeoutMs);
  });
  return Promise.race([run, expired]).finally(() => clearTimeout(timer));
}

/** перестать принимать запросы → дослать сообщения → закрыть базу */
const steps: Step[] = [
  ["http", () => Server.stopAll()],
  ["transfer", () => transfer.stop()],
  ["nats", () => nats.drain()],
  ["db", () => db.close()],
];

/** включает остановку по сигналу; повторный сигнал ничего не меняет */
export function stopOnSignals() {
  let stopping = false;
  const stop = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal}: останавливаюсь`);
    process.exit(await stopInOrder(steps, 10_000));
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
