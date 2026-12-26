/** Служба `files` по HTTP: загрузку и выдачу потоком иначе не проверить. Картинки готовит сам тест. */
import { afterAll, afterEach, beforeAll, expect, mock, spyOn, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { config } from "@/config/config";
import { db } from "@/config/db";
import { Files } from "@/entities";
import { makeImage } from "@/executors/images";
import { ImagesIsolator } from "@/isolators/images";
import { materialize, type Graph } from "~test/fixtures/materialize";
import { world } from "~test/fixtures/world";

const url = `${process.env.FILES_API_HOST}/api`;
const saved = { ...config.files };
let dir: string;
let g: Graph;
let server: { stop(): Promise<void> };
/** вызовы работника: он заменён прямым вызовом того же кода */
let made: ReturnType<typeof spyOn<typeof ImagesIsolator, "Make">>;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "aom-demo-files-"));
  Object.assign(config.files, { dir, maxFileSize: 200_000, maxFiles: 3 });
  server = (await import("@/modules/files")).default;
  g = await materialize(world((w) => w.user("ivan")));
  made = spyOn(ImagesIsolator, "Make").mockImplementation(makeImage);
});
afterEach(() => void made.mockClear());
afterAll(async () => {
  mock.restore();
  await server.stop();
  await g.dispose();
  Object.assign(config.files, saved);
  await rm(dir, { recursive: true });
});

const authorization = () => ({ authorization: `Bearer ${g.token("ivan")}` });
const upload = (files: File[], headers: Record<string, string> = authorization()) => {
  const body = new FormData();
  files.forEach((file) => body.append("file", file));
  return fetch(url, { method: "POST", body, headers });
};
const put = async (content: BlobPart, name: string, type: string) =>
  ((await (await upload([new File([content], name, { type })])).json()) as Files[])[0];
const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: "#c0ffee" } }).png().toBuffer() as Promise<Buffer<ArrayBuffer>>;
const get = (file: Files, path: string) => fetch(`${url}/id-${file.id}${path && `/${path}`}`);
const sizeOf = async (response: Response) => {
  const { width, height, format } = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  return { width, height, format };
};
const count = () => db.em.fork().count(Files, { user: g.ids.ivan });

test("загрузка без токена — 401, на диск ничего не попало", async () => {
  expect((await upload([new File(["x"], "a.txt")], {})).status).toBe(401);
  expect(await readdir(dir)).toEqual([]);
});

test("файл лежит под своим id, исходное имя — только в базе; пути в ответе нет", async () => {
  const file = await put("привет", "../../Отчёт за май.txt", "text/plain");
  expect(await readdir(dir)).toEqual([file.id]);
  expect(file).toMatchObject({ type: "text/plain;charset=utf-8", size: 12, kind: "original" });
  expect(JSON.stringify(file)).not.toContain(dir);
  expect(await (await get(file, "")).json()).toMatchObject({ id: file.id });

  const response = await get(file, "download");
  expect(await response.text()).toBe("привет");
  expect(response.headers.get("content-length")).toBe("12");
  const disposition = response.headers.get("content-disposition")!;
  expect(disposition).toStartWith("attachment;");
  expect(decodeURIComponent(disposition)).toEndWith("Отчёт за май.txt");
});

test("больше предела, лишний файл, пустой файл и пустая форма — отказ без следов в базе и на диске", async () => {
  const before = { rows: await count(), files: (await readdir(dir)).length };
  const small = (name: string) => new File(["x"], name, { type: "text/plain" });
  const big = new File([new Uint8Array(200_001)], "b.bin");
  expect((await upload([small("a"), big])).status).toBe(413);
  expect((await upload([big, small("a")])).status).toBe(413);
  expect((await upload(["a", "b", "c", "d"].map(small))).status).toBe(413);
  expect((await upload([small("a"), new File([], "b.txt")])).status).toBe(400);
  expect((await upload([])).status).toBe(400);
  await Bun.sleep(50);
  expect({ rows: await count(), files: (await readdir(dir)).length }).toEqual(before);
});

test("несколько файлов одним запросом: ответ — в том же порядке, хотя мелкие записываются раньше", async () => {
  const names = ["a", "b", "c"];
  const sizes = [90_000, 1, 1];
  const response = await upload(names.map((name, n) => new File(["x".repeat(sizes[n])], name, { type: "text/plain" })));
  expect(((await response.json()) as Files[]).map(({ name }) => name)).toEqual(names);
});

test("страница или картинка с кодом не выполнится: содержимое изолировано, тип не угадывается", async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`;
  const file = await put(svg, "a.svg", "image/svg+xml");
  for (const path of ["stream", "preview", "image.jpg"]) {
    const response = await get(file, path);
    expect(await response.text()).toBe(svg);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(response.headers.get("content-security-policy")).toBe("sandbox");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  }
  expect(made).not.toHaveBeenCalled();
});

test("превью — 200 точек в высоту; второй запрос берёт готовое", async () => {
  const file = await put(await picture(800, 400), "a.png", "image/png");
  expect(await sizeOf(await get(file, "preview"))).toEqual({ width: 400, height: 200, format: "png" });
  expect((await get(file, "preview")).headers.get("content-type")).toBe("image/png");
  expect(made).toHaveBeenCalledTimes(1);
});

test("одновременные превью — одна запись и один файл", async () => {
  const file = await put(await picture(800, 400), "a.png", "image/png");
  const before = (await readdir(dir)).length;
  const answers = await Promise.all([1, 2, 3, 4].map(() => get(file, "preview")));
  expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200]);
  expect(await db.em.fork().count(Files, { original: file.id })).toBe(1);
  expect((await readdir(dir)).length).toBe(before + 1);
});

test("обрезка: пропорции и ширина; маленькую картинку не растягивает; чужие параметры — 400", async () => {
  const file = await put(await picture(800, 400), "a.png", "image/png");
  expect(await sizeOf(await get(file, "crop?ratio=1:1&maxWidth=320"))).toMatchObject({ width: 320, height: 320 });
  expect(await sizeOf(await get(file, "crop?ratio=1:1&maxWidth=1920"))).toMatchObject({ width: 400, height: 400 });
  expect(await sizeOf(await get(file, "crop?ratio=1:1"))).toMatchObject({ width: 400, height: 400 });
  for (const query of ["", "?ratio=3:1", "?ratio=1:1&maxWidth=321"]) {
    expect((await get(file, `crop${query}`)).status).toBe(400);
  }
});

test("JPG: прозрачное становится белым", async () => {
  const clear = await sharp({ create: { width: 8, height: 8, channels: 4, background: "#00000000" } }).png().toBuffer();
  const response = await get(await put(clear as Buffer<ArrayBuffer>, "a.png", "image/png"), "image.jpg");
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  const { data } = await sharp(Buffer.from(await response.arrayBuffer())).raw().toBuffer({ resolveWithObject: true });
  expect([...data.subarray(0, 3)]).toEqual([255, 255, 255]);
});

test("превью текста и повреждённой картинки — 409", async () => {
  expect((await get(await put("текст", "a.txt", "text/plain"), "preview")).status).toBe(409);
  expect((await get(await put("не картинка", "a.png", "image/png"), "preview")).status).toBe(409);
});

test("работник не отвечает — 503; неизвестный файл и пропавший с диска — 404", async () => {
  const file = await put(await picture(8, 8), "a.png", "image/png");
  made.mockImplementationOnce(async () => {
    throw new Error("нет ответа");
  });
  const quiet = spyOn(console, "error").mockImplementation(() => {});
  expect((await get(file, "preview")).status).toBe(503);
  quiet.mockRestore();
  expect((await fetch(`${url}/id-${crypto.randomUUID()}/stream`)).status).toBe(404);
  await rm(join(dir, file.id));
  expect((await get(file, "stream")).status).toBe(404);
});
