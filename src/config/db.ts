import { Migrator, TSMigrationGenerator } from "@mikro-orm/migrations";
import { MikroORM, UnderscoreNamingStrategy, type Options } from "@mikro-orm/postgresql";
import * as entities from "@/entities";
import { env } from "./env";

export const dbOptions = (dbName: string): Options => ({
  entities: Object.values(entities),
  namingStrategy: UnderscoreNamingStrategy,
  extensions: [Migrator],
  host: env("PG_DB_HOST"),
  port: +env("PG_DB_PORT"),
  user: env("PG_DB_USER"),
  password: env("PG_DB_PASSWORD"),
  dbName,
  forceUtcTimezone: true,
  populateAfterFlush: false,
  migrations: {
    path: "./migrations",
    glob: "!(*.d).ts",
    // имя снимка схемы не зависит от имени базы
    snapshotName: ".snapshot",
    // снимок пишет только создание миграции: иначе его меняли бы и накат, и тесты
    snapshotOnMigrate: false,
    emit: "ts",
    generator: TSMigrationGenerator,
  },
});

/** Соединение открывается при первом запросе; у каждого запроса API свой `em` — см. `DBData`. */
export const db = await MikroORM.init(dbOptions(env("PG_DB_NAME")));
