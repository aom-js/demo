# Рецепты

- [Добавить раздел](#добавить-раздел)
- [Добавить поле](#добавить-поле)
- [Добавить отбор](#добавить-отбор)
- [Открыть раздел посетителям](#открыть-раздел-посетителям)
- [Добавить тип прав](#добавить-тип-прав)
- [Добавить фоновую задачу](#добавить-фоновую-задачу)
- [Добавить сообщение](#добавить-сообщение)

Инструмент MCP — на [его странице](mcp.md#как-добавить-инструмент).

## Добавить раздел

Добавим справочник брендов: `/api/references/brands` в админке.

**1. Сущность.** Допишите в конец `src/entities/references.ts`:

```ts
@Entity()
@ComponentSchema({ description: "Бренды" })
export class Brands extends EnabledEntity {
  @PropertySchema.String({ description: "Название", minLength: 1, maxLength: 256 })
  @Property({ type: t.text })
  name: string;
}
```

**2. Миграция.**

```bash
bun run migrations:create
bun run migrations:apply
```

**3. Тела запросов** — `brands/init/schemas.ts` (здесь и дальше внутри `src/modules/admin/routes/references/`):

```ts
import { ComponentSchema, PartialType, PickType } from "@aom-js/schemer";
import { Brands } from "@/entities";

@ComponentSchema({ description: "Бренд" })
export class BrandBodyDTO extends PickType(Brands, ["name", "enabled"]) {}

@ComponentSchema({ description: "Изменения бренда" })
export class BrandPatchDTO extends PartialType(BrandBodyDTO) {}
```

**4. Данные** — `brands/init/data.ts`:

```ts
import { UUIDParam } from "@aom-js/api";
import { Controller } from "@aom-js/router";
import { BodyBuilder } from "@/common/controllers/body";
import { EntityData } from "@/common/controllers/entity";
import { Brands } from "@/entities";
import { BrandBodyDTO, BrandPatchDTO } from "./schemas";

@Controller()
export class BrandID extends UUIDParam("brandId") {}

@Controller()
export class BrandBody extends BodyBuilder(BrandBodyDTO) {}

@Controller()
export class BrandPatchBody extends BodyBuilder(BrandPatchDTO) {}

@Controller()
export class BrandsData extends EntityData(Brands, BrandID) {}
```

`EntityData` уже умеет список, число строк, карточку с ответом 404 и запись.

**5. Маршруты** — `brands/routes.ts`:

```ts
import { MessageResponse } from "@aom-js/api";
import {
  Before,
  Bridge,
  Controller,
  Delete,
  Get,
  Middleware,
  Next,
  Patch,
  Post,
  Responses,
  This,
  Title,
  UseTag,
} from "@aom-js/router";
import { AccessController } from "@/common/controllers/access";
import { Permissions } from "@/common/types";
import { messages } from "@/constants";
import { ReferencesBase } from "../base";
import { BrandBody, BrandID, BrandPatchBody, BrandsData } from "./init/data";

@Controller()
export class Brand {
  @Get("/")
  @Title("Бренд")
  @Before(BrandsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(BrandsData.Value)
  static async Index() {}

  @Patch("/")
  @Title("Изменить бренд")
  @Before(BrandsData.ById, BrandPatchBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(BrandsData.Saved)
  static async Patch(@This(BrandsData) data: BrandsData, @This(BrandPatchBody) { body }: BrandPatchBody) {
    await data.save(body);
  }

  @Delete("/")
  @Title("Удалить бренд")
  @Before(BrandsData.ById)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Responses(MessageResponse.JSONSchema())
  static async Delete(@This(BrandsData) data: BrandsData) {
    await data.remove();
    return new MessageResponse(messages.DELETED);
  }
}

@Controller()
@Title("Бренды")
@Before(Brands.Tag)
@Bridge(`/id-${BrandID}`, Brand)
export class Brands extends ReferencesBase {
  @Middleware()
  @UseTag(Brands)
  static async Tag() {}

  @Middleware()
  @Before(BrandsData.Query)
  static async Setup(@This() self: Brands, @This(BrandsData) data: BrandsData) {
    self.data = data;
  }

  @Get("/")
  @Title("Список брендов")
  @Before(Brands.Filter)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(BrandsData.List)
  static async Index() {}

  @Get("/total")
  @Title("Сколько брендов подходит под отбор")
  @Before(Brands.Filter)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(BrandsData.Count)
  static async Total() {}

  @Post("/")
  @Title("Добавить бренд")
  @Before(BrandBody.Body)
  @AccessController.TypesRequired(Permissions.CONTENT)
  @Next(BrandsData.Saved)
  static async Add(@This(BrandsData) data: BrandsData, @This(BrandBody) { body }: BrandBody) {
    await data.save(body);
  }
}
```

Если на бренд начнут ссылаться другие таблицы, `Delete` должен отвечать 409, пока ссылки есть, — как у валют.

**6. Мост.** В `src/modules/admin/routes/references/index.ts` добавьте импорт и строку над классом:

```ts
import { Brands } from "./brands/routes";
```

```ts
@Bridge("/brands", Brands)
```

**7. Тест** — `brands.test.ts` в каталоге `test/live/`:

```ts
import { afterEach, beforeEach, expect, test } from "bun:test";
import * as entities from "@/entities";
import { router } from "@/modules/admin/router";
import { Brand, Brands } from "@/modules/admin/routes/references/brands/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";

let g: Graph;
beforeEach(async () => void (g = await materialize(world(staff(["Brands_Add", "Brands_Index"])))));
afterEach(() => g.dispose());

const call = (method: Function, values: object) =>
  router.routeOf(method).apply(g.as("editor", values)) as Promise<any>;

test("бренд создаётся и находится по части названия; удалить его роль не позволяет", async () => {
  const brand = await call(Brands.Add, { body: { name: "Северный свет", enabled: true } });
  g.adopt(entities.Brands, brand.id);
  const query = { id: [brand.id], name: "север" };
  expect(await call(Brands.Index, { query })).toHaveLength(1);
  await expect(call(Brand.Delete, { params: { brandId: brand.id } })).rejects.toMatchObject({ status: 403 });
});
```

Чтобы мир убирал бренды за собой, добавьте строку в `sweep` файла `test/fixtures/materialize.ts`, рядом с другими справочниками:

```ts
[entities.Brands, { id: own(entities.Brands) }],
```

**8. Проверка.**

```bash
bun run manifests     # дамп цепочек: посмотрите, что изменилось
bun run test:types
bun run test
bun run test:live
```

Без токена — 401, доступ каждого участника и описание API проверены сами: эти тесты обходят все маршруты.

## Добавить поле

1. Поле в сущности: `@PropertySchema` и `@Property`. Новое поле уже заполненной таблицы — `nullable: true`; обязательному нужна миграция, которая заполнит старые строки.
2. Имя поля — в `PickType` тела запроса, если его можно менять.
3. `bun run migrations:create`, затем `bun run migrations:apply`.

В ответах поле появится само — кроме разделов, где ответ описан отдельным классом: публикации в `src/modules/public/` и автор публикации в админке.

## Добавить отбор

У раздела уже есть класс отбора:

1. Поле в классе отбора раздела — например, `ItemsFilterDTO` в `src/modules/admin/routes/items/init/schemas.ts`. Всегда `isOptional: true`.
2. Условие в шаге `Apply` рядом: второй аргумент `data.filter` — условия MikroORM. Незаданное поле пропускается само; пустая строка — нет, поэтому для точного совпадения пишите `query.code || undefined`.

Класса отбора ещё нет, как у валют, — образец в `src/modules/admin/routes/references/countries/`:

1. класс полей в `init/schemas.ts` — как `CountriesFilterDTO`;
2. контроллер с шагом `Apply` в `init/data.ts` — как `CountriesFilter`;
3. этот шаг — в `@Before` у списка **и** у `/total`, после общего отбора: `@Before(Countries.Filter, CountriesFilter.Apply)`;
4. `bun run manifests`: в цепочках появились новые шаги.

Точное совпадение учитывает регистр: `rub` не найдёт `RUB`. Поиск по части текста — `contains(value)` из `src/common/functions/ilike.ts`: он не даёт знакам `%` и `_` стать подстановками, а пустую строку считает отсутствием отбора. Список и число строк берут одни и те же условия, поэтому править их отдельно не нужно.

## Открыть раздел посетителям

Маршруты службы `public` — отдельные классы, а не те же самые с другими правами: так админка не откроется случайно.

1. Контроллер данных с условиями видимости — как `src/modules/public/routes/items/init/data.ts`: переопределите `conditions()`.
2. Если в сущности есть лишнее для посетителя, опишите ответ отдельным классом — как в `src/modules/public/routes/publications/init/data.ts`.
3. Маршруты `Index` и карточка, мост в `src/modules/public/routes/index.ts`.
4. Правило видимости в `test/fixtures/rules.ts` и тест рядом с `test/live/public.test.ts`.

## Добавить тип прав

1. Значение в `Permissions` (`src/common/types.ts`).
2. Кому оно действует — в `openFor` (`src/common/controllers/access.ts`). Например, тип для товаров, который открывает отдельный признак роли.
3. Тип в маркерах маршрутов: `@AccessController.TypesRequired(Permissions.…)`.
4. То же правило — в `gate` (`test/fixtures/rules.ts`), иначе матрица упадёт.

## Добавить фоновую задачу

1. Договор в `src/isolators/`: класс с `@Isolator(transfer)` и методом. Ответ нужен — `@ResponseTopic()` и `@TopicTimeout(…)`; не нужен — `@CustomTopic()`. Работать должен один — `@IsQueue()`.
2. Исполнитель в `src/executors/`: наследник с `@Executor()` и телом метода.
3. Импорт исполнителя в точке входа процесса: `src/executors/worker.ts`.
4. Вызов в службе: `await ReportsIsolator.Make(…)` — после записи в базу, не внутри транзакции.

Параметры и ответ проходят через JSON: `Date` придёт строкой, а класс — простым объектом. Что выбрать для важной работы — в [сообщениях](messaging.md#чего-ждать-от-nats).

## Добавить сообщение

1. Код и текст — в `src/constants/locales/ru.ts`, перевод — в `src/constants/locales/en.ts`. Забытый перевод уронит `test/locales.test.ts`.
2. В коде — `new ConflictResponse(messages.НОВЫЙ_КОД)`.
