import { Controller } from "@aom-js/router";
import type { EntityManager } from "@mikro-orm/postgresql";
import { db } from "@/config/db";

/** База одного запроса: свой `em`, поэтому запросы не видят незаписанных изменений друг друга. */
@Controller()
export class DBData {
  readonly em: EntityManager = db.em.fork();
}
