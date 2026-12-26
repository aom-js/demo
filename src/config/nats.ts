import { connect } from "@nats-io/transport-node";
import { env } from "./env";

export const nats = await connect({
  servers: env("NATS_SERVER"),
  user: env("NATS_USERNAME"),
  pass: env("NATS_PASSWORD"),
  // по умолчанию клиент сдаётся после 10 попыток, и служба остаётся без шины до перезапуска
  maxReconnectAttempts: -1,
});
