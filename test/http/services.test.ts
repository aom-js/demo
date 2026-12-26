/** Каждая служба запускается отдельным процессом и по SIGTERM выходит с кодом 0. */
import { expect, test } from "bun:test";
import { startService } from "~test/helpers/service";

test.each(["auth", "admin", "public", "files"])(
  "%s отвечает картой API и останавливается",
  async (name) => {
    const service = await startService(name);
    const url = process.env[`${name.toUpperCase()}_API_HOST`]!;
    const paths = ["/", "/openapi.json", "/no-such-path"];
    const answers = await Promise.all(paths.map((path) => fetch(url + path).then(({ status }) => status))).finally(
      async () => expect(await service.stop()).toBe(0),
    );
    expect(answers).toEqual([200, 200, 404]);
    await expect(fetch(url)).rejects.toThrow();
  },
  20_000,
);

test("worker ждёт сообщений и останавливается", async () => {
  const worker = await startService("worker");
  expect(await worker.stop()).toBe(0);
}, 20_000);

test("неизвестное имя службы — код 1", async () => {
  await expect(startService("nope")).rejects.toThrow("код 1");
});
