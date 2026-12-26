# MCP

[MCP](https://modelcontextprotocol.io) — протокол, по которому программа с языковой моделью узнаёт, что умеет сервер, и вызывает его. В aom-js инструмент для модели — это обычный маршрут с пометкой `@MCPPoint`: те же шаги, проверки и описание полей.

```ts
@Get("/")
@Title("Список товаров")
@Description("Товары каталога с ценами; можно искать по части названия и по категориям")
@Before(ItemsFilter.Apply)
@MCPPoint()
@Next(ItemsData.List)
static async Index() {}
```

Модель выбирает инструмент по названию и описанию, поэтому `@Title` и `@Description` пишутся и для неё.

## Два входа

| Адрес | Кто | Инструменты |
|---|---|---|
| `http://localhost:7310/api/mcp` | кто угодно | список и карточка товаров, категорий, публикаций — только чтение |
| `http://localhost:7110/api/mcp` | сотрудник с токеном | список, карточка, добавление и правка товара |

Код — `src/modules/public/routes/mcp.ts` и `src/modules/admin/routes/mcp.ts`.

## Подключение

Claude Code:

```bash
claude mcp add --transport http aom-demo http://localhost:7310/api/mcp

claude mcp add --transport http aom-demo-admin http://localhost:7110/api/mcp \
  --header "Authorization: Bearer <accessToken>"
```

Другому клиенту нужны адрес и, для админки, заголовок `Authorization`.

Проверить вручную:

```bash
curl http://localhost:7310/api/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: tools/list' \
  -d '{"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}}}}'
```

## Права

Вход закрыт, пока контроллер не ответит, кто пришёл, — это метод `identify`.

- Открытый каталог отвечает «кто угодно».
- Админка находит сотрудника по токену и передаёт заголовок `Authorization` дальше. Инструмент выполняет маршрут с этим же токеном, поэтому права проверяет сам маршрут — точно так же, как при обычном запросе.

Метод `visible` прячет из списка то, что роль не открывает. Это удобство, а не защита: вызов скрытого инструмента отклоняется в любом случае, и ответ не отличается от ответа на несуществующий.

## Как добавить инструмент

1. Поставьте `@MCPPoint()` на маршрут, напишите понятные `@Title` и `@Description`.
2. Подумайте, что будет, если модель вызовет его по ошибке. Удаление в примере намеренно не помечено.
3. Дополните перечень инструментов в `test/live/mcp.test.ts`.

Перечень собирает `McpTools` в `router.ts` службы — после создания роутера, иначе маршрутов ещё нет.
