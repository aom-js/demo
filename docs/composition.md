# Приёмы

Главная страница для чтения кода: что показано, где это написано и какой тест это держит.

## Маршруты и шаги

| Приём | Код | Тест |
|---|---|---|
| Мосты: адрес складывается из контроллеров, вложенный раздел подключается одной строкой | [админка](../src/modules/admin/routes/index.ts) | [корни служб](../test/roots.test.ts) |
| Шаг на классе действует на всё под ним: вход проверяется в одном месте | [`CurrentStaff.Required` на `Api`](../src/modules/admin/routes/index.ts) | [без токена — 401](../test/chains.test.ts) |
| `@Before` и `@After`: шаг из двух частей, вторая — для наследников | [текущий пользователь](../src/common/controllers/current-user.ts) | [токен](../test/live/auth.test.ts) |
| `@Next`: обработчик делает дело, ответ даёт общее продолжение | [вход: `NewToken`](../src/modules/auth/routes/index.ts) | [вход](../test/live/auth.test.ts) |
| `@This`: шаги делят экземпляр контроллера | [выборка](../src/common/controllers/entity.ts) | [товары](../test/live/items.test.ts) |
| Контроллер из функции: список, карточка и запись любой сущности | [`EntityData`](../src/common/controllers/entity.ts) | [справочники](../test/live/references.test.ts) |
| Общий раздел: базовый класс даёт шаги, наследник перегружает `Setup` | [основа справочников](../src/modules/admin/routes/references/base.ts) | [справочники](../test/live/references.test.ts) |
| Вложенный раздел проверяет родителя: чужая пара «публикация и вложение» — 404 | [вложения](../src/modules/admin/routes/publications/attachments/init/data.ts) | [публикации](../test/live/publications.test.ts) |

## Данные запроса и ответа

| Приём | Код | Тест |
|---|---|---|
| Одно описание поля: таблица, проверка и OpenAPI | [основа сущностей](../src/common/entities.ts) | [схема базы](../test/live/schema.test.ts) |
| Тело запроса собирается из сущности: `PickType`, `PartialType` | [тело товара](../src/modules/admin/routes/items/init/schemas.ts) | [товары](../test/live/items.test.ts) |
| Своя проверка поверх движка: поле не той формы — 400 с его именем | [`BodyBuilder`](../src/common/controllers/body.ts) | [форма тела](../test/body.test.ts) |
| Билдеры тела, строки запроса и параметра адреса | [данные товара](../src/modules/admin/routes/items/init/data.ts) | [справочники](../test/live/references.test.ts) |
| Условия видимости — в одном методе, а не в каждом маршруте | [`VISIBLE`](../src/common/visible.ts) | [открытое API](../test/live/public.test.ts) |
| Ответ беднее таблицы: внутренние поля наружу не выходят | [публикация для посетителя](../src/modules/public/routes/publications/init/data.ts) | [автор скрыт](../test/live/public.test.ts) |
| Ссылка из тела проверяется до записи: 400 с именем поля вместо ошибки базы | [`checkReferences`](../src/common/functions/references.ts) | [площадки страны](../test/live/references.test.ts) |
| Составная запись: всё или ничего, одновременные правки ждут друг друга | [`/set`](../src/modules/admin/routes/publications/routes.ts) | [публикации](../test/live/publications.test.ts) |
| Сообщения на языке запроса | [словари](../src/constants/index.ts) | [словари полны](../test/locales.test.ts) |

## Доступ

| Приём | Код | Тест |
|---|---|---|
| Маркер на маршруте и шаг, который его читает | [`AccessController`](../src/common/controllers/access.ts) | [матрица доступа](../test/live/matrix.test.ts) |
| Маркер при наследовании теряет типы прав, и маршрут закрыт | [`accessTypes`](../src/common/controllers/access.ts) | [наследование](../test/access.test.ts) |
| Пароль и код — хешем, токен — хешем | [хеши](../src/common/functions/secrets.ts) | [хеши](../test/secrets.test.ts) |
| Ограничение частоты: по адресу и по логину | [пределы входа](../src/modules/auth/routes/init/limits.ts) | [частота](../test/live/auth.test.ts) |

## Фоновая работа и события

| Приём | Код | Тест |
|---|---|---|
| Вызов в другом процессе с ответом; работает ровно один из исполнителей | [`PusherIsolator`](../src/isolators/pusher.ts) | [шина](../test/http/bus.test.ts) |
| Рассылка всем экземплярам, ответ не нужен | [`ItemsEventsIsolator`](../src/isolators/items-events.ts) | [сокеты](../test/http/sockets.test.ts) |
| WebSocket: проверка доступа до соединения, ключ соединения, рассылка | [товары](../src/modules/admin/routes/items/routes.ts) | [сокеты](../test/http/sockets.test.ts) |
| SSE: поток событий с описанными значениями | [события](../src/modules/admin/routes/events.ts) | [сокеты](../test/http/sockets.test.ts) |
| Тяжёлая работа — не в HTTP-службе; одновременные запросы не делают её дважды | [картинки](../src/executors/images.ts) | [файлы](../test/live/files.test.ts) |

## Файлы и MCP

| Приём | Код | Тест |
|---|---|---|
| Форма читается потоком после проверки входа; отказ не оставляет следов | [загрузка](../src/modules/files/routes/init/upload.ts) | [файлы](../test/live/files.test.ts) |
| Файл отдаётся потоком, чужое содержимое изолировано | [выдача](../src/modules/files/routes/init/data.ts) | [файлы](../test/live/files.test.ts) |
| Маршрут становится инструментом MCP: `@MCPPoint` | [каталог](../src/modules/public/routes/items/routes.ts) | [MCP](../test/live/mcp.test.ts) |
| MCP от имени сотрудника: те же права, закрытое не видно | [вход сотрудника](../src/modules/admin/routes/mcp.ts) | [MCP](../test/live/mcp.test.ts) |

## Приложение целиком

| Приём | Код | Тест |
|---|---|---|
| Карта API, OpenAPI и Swagger у каждой службы | [корень](../src/common/controllers/root.ts) | [корни служб](../test/roots.test.ts) |
| Журнал запросов: маршрут, код и время, без тел и токенов | [журнал](../src/config/aom.ts) | [весь путь по сети](../test/http/smoke.test.ts) |
| Настройки проверяются при старте | [настройки](../src/config/config.ts) | [настройки](../test/config.test.ts) |
| Остановка по порядку | [остановка](../src/config/shutdown.ts) | [службы](../test/http/services.test.ts) |
| Зонд: шаги маршрута выполняются без сети и базы | [зонды стран](../src/modules/admin/routes/references/countries/init/probes.ts) | [их запуск](../src/modules/admin/routes/references/countries/init/probes.test.ts), [правила цепочек](../test/chains.test.ts) |
