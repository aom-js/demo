import { Controller } from "@aom-js/router";
import type { EntityManager } from "@mikro-orm/postgresql";
import { db } from "@/config/db";

/** База одного запроса: свой `em`, поэтому запросы не видят незаписанных изменений друг друга. */
@Controller()
export class DBData {
  readonly em: EntityManager = db.em.fork();

  /** всё или ничего: ошибка внутри отменяет и записанное до неё */
  async transaction<T>(work: () => Promise<T>): Promise<T> {
    await this.em.begin();
    try {
      const result = await work();
      await this.em.commit();
      return result;
    } catch (error) {
      await this.em.rollback();
      throw error;
    }
  }
}
