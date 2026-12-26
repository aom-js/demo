import { connect } from "@nats-io/transport-node";
import { env } from "./env";

export const nats = await connect({
  servers: env("NATS_SERVER"),
  user: env("NATS_USERNAME"),
  pass: env("NATS_PASSWORD"),
});
