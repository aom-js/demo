# aom-js demo

Пример серверного приложения на [aom-js](https://aom.js.org): небольшой магазин с админкой, открытым каталогом, входом по паролю и коду, загрузкой файлов, событиями в реальном времени и входом для программ с языковой моделью (MCP).

Репозиторий показывает, из каких деталей на aom-js собирается приложение и как эти детали проверяются. Он не зависит ни от чего, кроме пакетов из npm: всё, чего нет в движке, лежит здесь же, в `src/common`.

**Что внутри:** Bun, TypeScript, aom-js, PostgreSQL и MikroORM, NATS, sharp.

## Запуск

Нужны [Bun](https://bun.sh) 1.4 и Docker.

```bash
bun install
docker compose up -d --wait    # PostgreSQL и NATS
bun run migrations:apply       # таблицы
bun run seed                   # данные для показа
bun run addsuperuser           # первый вход в админку: спросит логин и пароль
bun run start                  # все службы одним процессом
```

| Служба | Адрес | Зачем |
|---|---|---|
| `auth` | http://localhost:7510 | вход по паролю и по одноразовому коду |
| `admin` | http://localhost:7110 | пользователи, роли, справочники, товары, публикации |
| `public` | http://localhost:7310 | открытый каталог, без входа |
| `files` | http://localhost:7560 | загрузка и выдача файлов, превью |
| `worker` | — | письма, SMS и обработка картинок |

У каждой службы с адресом есть `/swagger.html` — описание API с формой запроса — и `/visualizer` — карта маршрутов: какие шаги проходит каждый запрос.

Первые запросы:

```bash
curl http://localhost:7310/api/items

curl http://localhost:7510/login -H 'Content-Type: application/json' \
  -d '{"login": "root", "password": "…"}'
curl http://localhost:7110/api/items -H 'Authorization: Bearer <accessToken>'
```

## Проверки

```bash
bun run test          # без базы и сети
bun run test:types
bun run test:live     # нужен PostgreSQL
bun run test:http     # нужны PostgreSQL и NATS
```

## Документация

Начните с [оглавления](docs/README.md). Коротко:

- [какие приёмы показаны и где их код](docs/composition.md);
- [путь одного запроса](docs/request-lifecycle.md);
- [как добавить свой раздел](docs/cookbook.md);
- [инструкция для языковой модели](docs/harness.md) — если код будет менять агент.

Лицензия — [MIT](LICENSE).
