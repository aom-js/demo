import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { loadConfig, validateConfig } from "@/config/config";
import { stopInOrder } from "@/config/shutdown";
import sample from "../config.sample.json";

// о сбоях остановка пишет в журнал — в выводе тестов он не нужен
beforeEach(() => void spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => void mock.restore());

test("образец настроек проходит проверку", () => {
  expect(loadConfig("config.sample.json").tokens.lifetimeDays).toBe(30);
});

test("без обязательного поля — ошибка с именем файла и путём поля", () => {
  const { lifetimeDays: _, ...tokens } = sample.tokens;
  expect(() => validateConfig({ ...sample, tokens }, "my.json")).toThrow(/my\.json[^]*tokens\.lifetimeDays/);
});

test("неизвестное поле — ошибка: опечатка не остаётся незамеченной", () => {
  expect(() => validateConfig({ ...sample, tokens: { ...sample.tokens, lifetime: 1 } }, "my.json")).toThrow(
    /tokens\.lifetime:/,
  );
});

test("остановка идёт по порядку, упавший шаг не мешает следующим", async () => {
  const done: string[] = [];
  const code = await stopInOrder(
    [
      ["http", () => done.push("http")],
      ["bus", () => Promise.reject(new Error("обрыв"))],
      ["db", () => done.push("db")],
    ],
    1000,
  );
  expect(done).toEqual(["http", "db"]);
  expect(code).toBe(1);
});

test("зависший шаг останавливает ожидание по пределу", async () => {
  expect(await stopInOrder([["bus", () => new Promise(() => {})]], 20)).toBe(1);
  expect(await stopInOrder([["db", () => {}]], 1000)).toBe(0);
});
