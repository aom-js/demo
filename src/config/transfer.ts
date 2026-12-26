/* шина изоляторов: как послать сообщение и как подписаться — через NATS */
import { Transfer } from "@aom-js/transfer";
import { env } from "./env";
import { nats } from "./nats";

export const transfer = new Transfer({
  instanceKey: env("INSTANCE_KEY"),
  instanceName: env("INSTANCE_NAME"),

  publisher: ({ topic, message }) => {
    nats.publish(topic, JSON.stringify(message));
  },

  subscriber: ({ topic, next, queue }) =>
    nats.subscribe(topic, {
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
