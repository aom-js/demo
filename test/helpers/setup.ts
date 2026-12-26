/**
 * Выполняется до тестовых файлов (bunfig.toml).
 *
 * Уровни 1–2 идут без инфраструктуры: MikroORM собирает SQL, но не соединяется, шина заменена
 * журналом публикаций. `AOM_TEST_DB=1` включает живую тестовую базу, `AOM_TEST_NATS=1` — живую шину.
 */
import "reflect-metadata";
import { beforeEach, mock } from "bun:test";

export type Publication = { topic: string; data: any };

/** что ушло в шину за тест, пока она заменена заглушкой */
export const publications: Publication[] = [];

/** с какими настройками открывали соединение с NATS */
export const connections: object[] = [];

if (process.env.AOM_TEST_NATS !== "1") {
  mock.module("@nats-io/transport-node", () => ({
    connect: async (options: object) => {
      connections.push(options);
      return {
        publish(topic: string, data: string) {
          publications.push({ topic, data: JSON.parse(data) });
        },
        subscribe() {},
        drain: async () => {},
      };
    },
  }));
}

if (process.env.AOM_TEST_DB === "1") {
  // имя зашито: тест не должен добраться до рабочей базы
  process.env.PG_DB_NAME = "aom_demo_test";
} else {
  process.env.PG_DB_PORT = "1";
}

// рядом может работать `bun run start`: у тестов свои топики и порты
process.env.INSTANCE_KEY = "aom-demo-test";
for (const [name, port] of Object.entries({ AUTH: 17510, ADMIN: 17110, PUBLIC: 17310, FILES: 17560 })) {
  process.env[`${name}_API_PORT`] = String(port);
  process.env[`${name}_API_HOST`] = `http://localhost:${port}`;
}

process.env.CONFIG_FILE = "config.sample.json";
delete process.env.BASIC_AUTH;

if (process.env.AOM_TEST_DB === "1") {
  const { db } = await import("@/config/db");
  await db.schema.ensureDatabase();
  await db.migrator.up();
}

try {
  beforeEach(() => {
    publications.length = 0;
  });
} catch {
  // этот же файл грузит `bun run manifests`: там нет ни тестов, ни журнала
}
