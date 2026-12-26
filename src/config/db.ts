import { Migrator, TSMigrationGenerator } from "@mikro-orm/migrations";
import { MikroORM, UnderscoreNamingStrategy } from "@mikro-orm/postgresql";
import * as entities from "@/entities";
import { env } from "./env";

/** Соединение открывается при первом запросе; у каждого запроса API свой `em` — см. `DBData`. */
export const db = await MikroORM.init({
  entities: Object.values(entities) as never[],
  discovery: { warnWhenNoEntities: false },
  namingStrategy: UnderscoreNamingStrategy,
  extensions: [Migrator],
  host: env("PG_DB_HOST"),
  port: +env("PG_DB_PORT"),
  user: env("PG_DB_USER"),
  password: env("PG_DB_PASSWORD"),
  dbName: env("PG_DB_NAME"),
  forceUtcTimezone: true,
  populateAfterFlush: false,
  migrations: {
    path: "./migrations",
    glob: "!(*.d).ts",
    emit: "ts",
    generator: TSMigrationGenerator,
  },
});
