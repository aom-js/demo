import { NotFoundResponse, NumberResponse, responseJsonSchema, type UUIDParam } from "@aom-js/api";
import {
  After,
  AomCursorKind,
  Before,
  Controller,
  CursorKind,
  Middleware,
  Nextpoint,
  Responses,
  This,
} from "@aom-js/router";
import type { FilterQuery } from "@mikro-orm/postgresql";
import { isUndefined, omitBy } from "es-toolkit";
import type { DefaultEntity } from "@/common/entities";
import { messages } from "@/constants";
import type { IDFilterDTO } from "./query";
import { QueryStringPager } from "./query";
import { DBData } from "./db-data";

/**
 * Работа с одной сущностью в запросе: выборка, список, карточка, запись.
 *
 * Условия видимости живут в одном месте — методе `conditions`: и список, и число строк, и
 * карточка берут их оттуда. Наследник меняет правило, переопределяя только его.
 *
 * ```ts
 * @Controller()
 * export class ItemsData extends EntityData(Items, ItemID, ["category"]) {}
 * ```
 *
 * @param Entity - сущность
 * @param ID - параметр адреса с её `id`
 * @param populate - связи, которые загружаются вместе со строкой и попадают в ответ
 * @param View - описание ответа, если он беднее сущности
 */
export function EntityData<T extends typeof DefaultEntity>(
  Entity: T,
  ID: ReturnType<typeof UUIDParam>,
  populate: string[] = [],
  View: new () => object = Entity,
) {
  type Row = InstanceType<T>;

  @Controller()
  class Data {
    /** условия выборки: каждый шаг дописывает своё, все действуют вместе */
    readonly where: object[] = [];

    /** порядок списка: сначала новые */
    order: object = { id: "desc" };

    /** прочие настройки выборки MikroORM: что не загружать, как отбирать связанные строки */
    options: object = {};

    value: Row;

    constructor(@This(DBData) readonly db: DBData) {}

    /** какие строки вообще видны */
    conditions(): object {
      return { deletedAt: null };
    }

    /** условия фильтра; незаданные поля пропускаются */
    filter({ id, skipId }: IDFilterDTO, fields: object = {}) {
      const ids = { ...(id && { $in: id }), ...(skipId && { $nin: skipId }) };
      if (id || skipId) this.where.push({ id: ids });
      this.where.push(omitBy(fields as Record<string, unknown>, isUndefined));
    }

    find(page: { limit?: number; offset?: number } = {}): Promise<Row[]> {
      return this.db.em.find(Entity, this.query, {
        ...this.options,
        ...page,
        orderBy: this.order,
        populate: populate as never,
      }) as Promise<Row[]>;
    }

    private get query() {
      return { $and: this.where } as FilterQuery<Row>;
    }

    /** записывает поля в загруженную строку или в новую; `undefined` поле не меняет */
    async save(values: object): Promise<Row> {
      this.value ??= new Entity() as Row;
      this.db.em.assign(this.value, values as never, { ignoreUndefined: true });
      await this.db.em.persist(this.value).flush();
      return this.value;
    }

    /** мягкое удаление: строка остаётся в базе, но `conditions` её больше не показывает */
    async remove() {
      this.value.deletedAt = new Date();
      await this.db.em.flush();
    }

    /** сборщик выборки: с него начинается и список, и карточка */
    @Middleware()
    @CursorKind(AomCursorKind.Collector)
    static async Query(@This() self: Data) {
      self.where.push(self.conditions());
    }

    /** карточка: `id` из адреса → выборка → 404, если строки нет или её не видно */
    @Middleware()
    @Before(ID.PathID, Data.Query)
    @After(Data.Define)
    static async ById(@This() self: Data, @This(ID) { value }: InstanceType<typeof ID>) {
      self.where.push({ id: value });
    }

    @Middleware()
    @Responses(NotFoundResponse.JSONSchema())
    static async Define(@This() self: Data) {
      [self.value] = await self.find({ limit: 1 });
      if (!self.value) throw new NotFoundResponse(messages.ERROR_NOT_FOUND);
    }

    /** ответ: страница списка */
    @Nextpoint()
    @Before(QueryStringPager.Query)
    @Responses(responseJsonSchema(View, []))
    static async List(@This() self: Data, @This(QueryStringPager) { query }: QueryStringPager) {
      return self.find(query);
    }

    /** ответ: сколько всего строк подходит под фильтр */
    @Nextpoint()
    @Responses(NumberResponse.JSONSchema())
    static async Count(@This() self: Data) {
      return new NumberResponse(await self.db.em.count(Entity, self.query as never));
    }

    /** ответ: загруженная строка */
    @Nextpoint()
    @Responses(responseJsonSchema(View))
    static async Value(@This() self: Data) {
      return self.value;
    }

    /** ответ после записи: строка читается заново, вместе со связями */
    @Nextpoint()
    @Responses(responseJsonSchema(View))
    static async Saved(@This() self: Data) {
      return self.db.em
        .fork()
        .findOneOrFail(Entity, { id: self.value.id } as never, { ...self.options, populate: populate as never });
    }
  }

  return Data;
}
