import { expect, test } from "bun:test";
import { checkSecret, hashSecret, hashToken, newCode, newToken } from "@/common/functions/secrets";

test("хеш пароля каждый раз новый, пароль проходит по любому из них", async () => {
  const [a, b] = [await hashSecret("пароль-12345"), await hashSecret("пароль-12345")];
  expect(a).not.toBe(b);
  expect(a).not.toContain("пароль");
  expect(await checkSecret("пароль-12345", a)).toBe(true);
  expect(await checkSecret("пароль-12345", b)).toBe(true);
  expect(await checkSecret("пароль-12346", a)).toBe(false);
});

test("испорченный хеш — отказ, а не исключение", async () => {
  expect(await checkSecret("пароль", "")).toBe(false);
  expect(await checkSecret("пароль", "abc")).toBe(false);
});

test("токены не повторяются, хеш токена постоянный", () => {
  expect(newToken()).not.toBe(newToken());
  expect(hashToken("a")).toBe(hashToken("a"));
  expect(hashToken("a")).not.toBe(hashToken("b"));
});

test("код — шесть цифр", () => {
  for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^\d{6}$/);
});
