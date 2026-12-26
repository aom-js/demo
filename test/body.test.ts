/** Тело не той формы — 400 с именем поля, а не ошибка сервера и не молчаливая подмена. */
import { expect, test } from "bun:test";
import { Before, Controller, OpenApi, Post, Router, This } from "@aom-js/router";
import { CategoryBody } from "@/modules/admin/routes/items/categories/init/data";
import { ItemBody, ItemPatchBody } from "@/modules/admin/routes/items/init/data";
import { PublicationSetBody } from "@/modules/admin/routes/publications/init/data";
import { RolePatchBody } from "@/modules/admin/routes/roles/init/data";
import { UserPatchBody } from "@/modules/admin/routes/users/init/data";
import { context } from "~test/helpers/context";

const bodies = { CategoryBody, ItemBody, ItemPatchBody, PublicationSetBody, RolePatchBody, UserPatchBody };

/** что получит обработчик, если перед ним стоит шаг `Body` */
async function read(name: keyof typeof bodies, body: object): Promise<any> {
  const Builder = bodies[name] as typeof ItemBody;
  @Controller()
  class Index {
    @Post("/")
    @Before(Builder.Body)
    static async Read(@This(Builder) { body }: ItemBody) {
      return body;
    }
  }
  const router = new Router(Index, new OpenApi({ title: "t", version: "1" }));
  return router.routes[0].apply(context({ body }));
}

const id = "01890000-0000-7000-8000-000000000001";

test.each([
  ["ItemPatchBody", { name: null }, "name"],
  ["ItemPatchBody", { enabled: null }, "enabled"],
  ["ItemPatchBody", { prices: null }, "prices"],
  ["ItemPatchBody", { prices: { currencyId: id, value: 1 } }, "prices"],
  ["ItemPatchBody", { prices: [{ currencyId: id, value: null }] }, "prices.0.value"],
  ["ItemPatchBody", { prices: [null] }, "prices.0"],
  ["CategoryBody", { name: "а", enabled: true, filesId: null }, "filesId"],
  ["CategoryBody", { name: "а", enabled: true, filesId: id }, "filesId"],
  ["PublicationSetBody", { publication: {}, attachments: { referenceName: "Items", referenceId: id } }, "attachments"],
  ["RolePatchBody", { points: "Items_Index" }, "points"],
  ["UserPatchBody", { profile: { name: null } }, "profile.name"],
] as const)("%s %j — 400, поле %s", async (name, body, property) => {
  await expect(read(name, body)).rejects.toMatchObject({ status: 400, data: [{ property }] });
});

test("null там, где он разрешён, и незаданные поля проходят", async () => {
  expect(await read("ItemPatchBody", { categoryId: null, description: null })).toEqual({ categoryId: null, description: null } as any);
  expect(await read("UserPatchBody", { profile: null })).toMatchObject({ profile: null });
  expect(await read("ItemPatchBody", {})).toEqual({} as any);
});

test("тело без полей и не объект — тоже 400", async () => {
  await expect(read("ItemBody", {})).rejects.toMatchObject({ status: 400 });
  await expect(read("ItemBody", [] as object)).rejects.toMatchObject({ status: 400 });
});
