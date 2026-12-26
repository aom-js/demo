import { expect, test } from "bun:test";
import "@/config/nats";
import { connections } from "~test/helpers/setup";

test("связь с NATS восстанавливается, сколько бы он ни был недоступен", () => {
  expect(connections).toMatchObject([{ maxReconnectAttempts: -1 }]);
});
