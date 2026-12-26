# Путь запроса

Разберём правку товара — `PATCH /api/items/id-<uuid>` в службе `admin`. Обработчик в `src/modules/admin/routes/items/routes.ts`:

```ts
@Patch("/")
@Title("Изменить товар")
@Before(ItemsData.ById, ItemPatchBody.Body)
@AccessController.TypesRequired(Permissions.CONTENT)
@Next(ItemsData.Saved)
static async Patch(@This(ItemsData) data: ItemsData, @This(ItemPatchBody) { body }: ItemPatchBody) {
  await data.write(body);
  await ItemsEventsIsolator.Changed({ id: data.value.id, action: ItemActions.UPDATED });
}
```

## Откуда берётся адрес

Адрес складывается из мостов, от корня службы:

```
/              Index           src/modules/admin/router.ts
  /api         Api             src/modules/admin/routes/index.ts
    /items     Items           src/modules/admin/routes/items/routes.ts
      /id-:itemId  Item        там же
        PATCH /    Item.Patch
```

Шаги `@Before`, поставленные на класс, действуют на всё, что подключено под ним. Поэтому проверка сотрудника написана один раз — на `Api`.

## Какие шаги выполняются

Движок заранее раскладывает маршрут в плоскую цепочку:

| Шаг | Что делает | Если не так |
|---|---|---|
| `Logger_Init` | запоминает время: строка в журнал пишется вместе с ответом | |
| `AuthHeaderToken_Required` | читает заголовок `Authorization` | 401 |
| `CurrentUser_Required`, `CurrentUser_Define` | находит токен, логин и пользователя | 401 |
| `CurrentStaff_Required` | загружает роли и открывает их точки доступа | 403 |
| `Items_Tag` | раздел в OpenAPI | |
| `AccessController_Required` | сверяет маркер маршрута с точками роли | 403 |
| `ItemID_…` | берёт `id` из адреса; не UUID — такого адреса просто нет | 404 |
| `ItemsData_Query`, `ItemsData_ById`, `ItemsData_Define` | собирает условия и загружает товар | 404 |
| `ItemPatchBody_Body` | читает и проверяет тело | 400, 413 |
| `Item_Patch` | обработчик | |
| `ItemsData_Saved` | читает товар заново и отдаёт ответ | |

Порядок не случаен: права проверяются раньше, чем загружается запись и читается тело. Тому, у кого нет доступа, сервер не подскажет даже, что товар существует. Это правило держит `test/chains.test.ts` — сразу для всех маршрутов.

Увидеть цепочку любого маршрута можно на `/visualizer` службы или в `test/manifests/admin.json`.

## Как шаги передают данные

Через экземпляры контроллеров. На каждый запрос движок создаёт по одному экземпляру каждого класса; `@This(ItemsData)` в любом шаге — один и тот же объект. `ItemsData.ById` положил товар в `data.value`, обработчик его оттуда взял.

Отсюда правило: данные запроса живут в полях экземпляра, а не в статических полях класса. Статические поля — общие для всех запросов; там лежат только открытые сокеты и настройки.

База — тоже контроллер, `DBData`: у каждого запроса свой `em` (`EntityManager` из MikroORM), и один запрос не видит незаписанных изменений другого.

## Что меняет `@Next`

`@Next(ItemsData.Saved)` говорит: ответ даёт не обработчик, а продолжение. Поэтому `Patch` ничего не возвращает, а описание ответа в OpenAPI берётся у `Saved`. Список, карточка и запись всех разделов заканчиваются одними и теми же продолжениями из `src/common/controllers/entity.ts`: `List`, `Count`, `Value`, `Saved`.

## Ответ и ошибки

Ошибка — это класс ответа, который бросают: `throw new NotFoundResponse(messages.ERROR_NOT_FOUND)`. Дальше ни один шаг не выполняется, клиент получает код и текст.

В коде пишется код сообщения, текст подставляется на языке запроса: заголовок `Aom-Locale: en` или `?locale=en`. Словари — в `src/constants/locales/`.
