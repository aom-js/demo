import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { db } from "@/config/db";
import * as entities from "@/entities";
import { router } from "@/modules/admin/router";
import { Item } from "@/modules/admin/routes/items/routes";
import { Attachment, Attachments } from "@/modules/admin/routes/publications/attachments/routes";
import { PublicationsData } from "@/modules/admin/routes/publications/init/data";
import { Publication, Publications } from "@/modules/admin/routes/publications/routes";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { staff, world } from "~test/fixtures/world";

let g: Graph;
beforeEach(async () => {
  g = await materialize(
    world((w) => {
      staff(["Publications_Add", "Publications_Index", "Publication_Index", "Publication_Patch"])(w);
      w.item("лампа");
      w.item("стол");
      w.publication("обзор", { author: "root", attachments: [{ item: "лампа" }, { user: "editor" }] });
      w.publication("пустая", { author: "root", enabled: false });
    }),
  );
});
afterEach(() => g.dispose());

const call = (method: Function, values: object = {}, user = "root") =>
  router.routeOf(method).apply(g.as(user, values)) as Promise<any>;
const params = (name: string) => ({ publicationId: g.ids[name] });
const attached = (publication: any) => [...publication.attachments].map(({ referenceId }: any) => nameOf(referenceId));
const nameOf = (id: string) => Object.keys(g.ids).find((name) => g.ids[name] === id);
const item = (name: string) => ({ referenceName: "Items", referenceId: g.ids[name] });
const user = (name: string) => ({ referenceName: "Users", referenceId: g.ids[name] });

/** картинки, загруженные раньше */
async function pictures(...types: string[]) {
  const em = db.em.fork();
  const files = types.map((type, index) => Object.assign(new entities.Files(), { name: `${index}`, type, size: 1 }));
  await em.persist(files).flush();
  files.forEach(({ id }) => g.adopt(entities.Files, id));
  return files.map(({ id }) => id);
}

test("автор новой публикации — тот, кто её создал; порядок картинок сохраняется", async () => {
  const [a, b, c] = await pictures("image/png", "image/png", "image/png");
  const body = { title: "Новая", enabled: true, filesId: [c, a, b], filesAspectRatio: "4:5" };
  const created = await call(Publications.Add, { body }, "editor");
  g.adopt(entities.Publications, created.id);
  expect(created.user.id).toBe(g.ids.editor);
  expect(created.filesAspectRatio).toBe("4:5");
  expect([...created.files].map(({ id }: any) => id)).toEqual([c, a, b]);
});

test("об авторе раздел публикаций говорит только имя: остальное — в разделе пользователей", async () => {
  await db.em.fork().nativeUpdate(entities.Users, g.ids.root, {
    profile: { name: "Анна", surname: "Ли", birthDate: "1990-01-01", description: "тайна" },
  });
  const author = { id: g.ids.root, profile: { name: "Анна", surname: "Ли" } };
  const card = await call(Publication.Index, { params: params("обзор") }, "editor");
  const [listed] = await call(Publications.Index, { query: { id: [g.ids.обзор] } }, "editor");
  const saved = await call(Publication.Patch, { params: params("обзор"), body: { content: "Текст" } }, "editor");
  for (const publication of [card, listed, saved]) {
    const { user } = JSON.parse(JSON.stringify(publication));
    expect(user).toEqual({ ...author, ident: expect.any(Number) });
  }
});

test("файл не картинка — 400", async () => {
  const filesId = await pictures("image/png", "application/pdf");
  await expect(call(Publication.Patch, { params: params("обзор"), body: { filesId } })).rejects.toMatchObject({
    status: 400,
    data: [{ property: "filesId", value: [filesId[1]] }],
  });
});

test("карточка и список показывают вложения парой «вид и id», без внутренних ссылок", async () => {
  const publication = JSON.parse(JSON.stringify(await call(Publication.Index, { params: params("обзор") })));
  expect(publication.attachments).toMatchObject([item("лампа"), user("editor")]);
  expect(Object.keys(publication.attachments[0])).not.toContain("item");
  const [listed] = await call(Publications.Index, { query: { id: g.ids.обзор } });
  expect(attached(listed)).toEqual(["лампа", "editor"]);
});

test("/set заменяет публикацию и все вложения", async () => {
  const body = { publication: { title: "Другая" }, attachments: [user("root"), item("стол")] };
  const publication = await call(Publication.Set, { params: params("обзор"), body });
  expect(publication.title).toBe("Другая");
  expect(attached(publication)).toEqual(["root", "стол"]);
  expect((await call(Attachments.Total, { params: params("обзор") })).value).toBe(2);
});

test("одновременные /set: остаётся один набор вложений, а не их смесь", async () => {
  const set = (name: string) =>
    call(Publication.Set, { params: params("обзор"), body: { publication: {}, attachments: [item(name), item(name)] } });
  await Promise.all(Array.from({ length: 10 }, (_, n) => set(n % 2 ? "лампа" : "стол")));
  const names = attached(await call(Publication.Index, { params: params("обзор") }));
  expect(names).toHaveLength(2);
  expect(new Set(names).size).toBe(1);
});

test("/set: сбой после удаления прежних вложений отменяет всё", async () => {
  const { removeAttachments } = PublicationsData.prototype;
  const broken = spyOn(PublicationsData.prototype, "removeAttachments").mockImplementation(async function (
    this: PublicationsData,
  ) {
    await removeAttachments.call(this);
    throw new Error("сбой");
  });
  try {
    const body = { publication: { title: "Не та" }, attachments: [item("стол")] };
    await expect(call(Publication.Set, { params: params("обзор"), body })).rejects.toThrow("сбой");
  } finally {
    broken.mockRestore();
  }
  const publication = await call(Publication.Index, { params: params("обзор") });
  expect(publication.title).toStartWith("обзор");
  expect(attached(publication)).toEqual(["лампа", "editor"]);
});

test("/set с одним неверным вложением — 400: прежние заголовок и вложения на месте", async () => {
  const wrong = { referenceName: "Items", referenceId: g.ids.root };
  const body = { publication: { title: "Не та" }, attachments: [item("стол"), wrong] };
  await expect(call(Publication.Set, { params: params("обзор"), body })).rejects.toMatchObject({
    status: 400,
    data: [{ property: "referenceId", value: [g.ids.root] }],
  });
  const publication = await call(Publication.Index, { params: params("обзор") });
  expect(publication.title).toStartWith("обзор");
  expect(attached(publication)).toEqual(["лампа", "editor"]);
});

test("вложение добавляется, меняет вид и удаляется; чужая ссылка — 400", async () => {
  const added = await call(Attachments.Add, { params: params("пустая"), body: item("стол") });
  const one = { ...params("пустая"), attachmentId: added.id };
  expect(await call(Attachment.Patch, { params: one, body: user("editor") })).toMatchObject(user("editor"));
  await expect(call(Attachment.Patch, { params: one, body: item("editor") })).rejects.toMatchObject({ status: 400 });
  await call(Attachment.Delete, { params: one });
  expect(await call(Attachments.Index, { params: params("пустая") })).toEqual([]);
});

test("вложение одной публикации по адресу другой — 404", async () => {
  const [{ id }] = await call(Attachments.Index, { params: params("обзор") });
  expect((await call(Attachment.Index, { params: { ...params("обзор"), attachmentId: id } })).id).toBe(id);
  await expect(
    call(Attachment.Index, { params: { ...params("пустая"), attachmentId: id } }),
  ).rejects.toMatchObject({ status: 404 });
});

test("удаление публикации прячет её вложения и освобождает товар", async () => {
  await expect(call(Item.Delete, { params: { itemId: g.ids.лампа } })).rejects.toMatchObject({ status: 409 });
  await call(Publication.Delete, { params: params("обзор") });
  for (const method of [Publication.Index, Attachments.Index]) {
    await expect(call(method, { params: params("обзор") })).rejects.toMatchObject({ status: 404 });
  }
  await call(Item.Delete, { params: { itemId: g.ids.лампа } });
});

test("отбор: часть заголовка и «включена»", async () => {
  const id = [g.ids.обзор, g.ids.пустая];
  expect(g.names(await call(Publications.Index, { query: { id, title: "ОБЗ" } }))).toEqual(["обзор"]);
  expect(g.names(await call(Publications.Index, { query: { id, enabled: "false" } }))).toEqual(["пустая"]);
  expect((await call(Publications.Total, { query: { id, enabled: "false" } })).value).toBe(1);
});
