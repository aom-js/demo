import { expect, test } from "bun:test";
import { locales, messages } from "@/constants";

test("у каждого кода сообщения есть перевод в каждом словаре", () => {
  const codes = Object.keys(messages).sort();
  expect(codes.length).toBeGreaterThan(0);
  for (const [locale, dictionary] of Object.entries(locales)) {
    expect({ locale, codes: Object.keys(dictionary).sort() }).toEqual({ locale, codes });
    expect(Object.values(dictionary).filter((text) => !text.trim())).toEqual([]);
  }
});
