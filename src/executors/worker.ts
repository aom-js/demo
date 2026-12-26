/* точка входа службы worker: импорт исполнителей подписывает процесс на их сообщения */
import "@/config";
import { nats } from "@/config/nats";
import "./images";
import "./pusher";

// после ответа шины подписки точно на месте
await nats.flush();
console.info("worker: жду сообщений");
