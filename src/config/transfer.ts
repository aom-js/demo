/* шина изоляторов: как послать сообщение и как подписаться — через NATS */
import { Transfer } from "@aom-js/transfer";
import { env } from "./env";
import { nats } from "./nats";

/** ключ приложения стоит в начале каждого топика: на одной шине живут и сервер, и тесты */
const APP = env("INSTANCE_KEY");

export const transfer = new Transfer({
  instanceKey: APP,
  // своё у каждого процесса: ответ приходит только тому, кто спросил
  instanceName: crypto.randomUUID(),

  publisher: ({ topic, message }) => {
    nats.publish(`${APP}.${topic}`, JSON.stringify(message));
  },

  subscriber: ({ topic, next, queue }) =>
    nats.subscribe(`${APP}.${topic}`, {
      // группа с именем топика: сообщение получает ровно один из подписчиков
      queue: queue ? topic : undefined,
      // клиент NATS не ловит ошибки обратного вызова: одна такая остановила бы приём всех сообщений
      callback: (error, message) => {
        try {
          if (error) throw error;
          return next(message.json());
        } catch (e) {
          console.error(`NATS: сообщение "${topic}" не обработано`, e);
        }
      },
    }),
});
