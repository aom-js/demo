import { expect, test } from "bun:test";
import { contactOf, normalizeLogin } from "@/common/functions/logins";
import { LoginTypes } from "@/common/types";

test.each(["8 (912) 345-67-89", "+7 912 345 67 89", "79123456789"])("телефон %s — один и тот же логин", (value) => {
  expect(normalizeLogin(LoginTypes.PHONE, value)).toBe("+79123456789");
});

test("почта и имя — без пробелов по краям и в нижнем регистре", () => {
  expect(normalizeLogin(LoginTypes.EMAIL, " Ivan@Example.COM ")).toBe("ivan@example.com");
  expect(normalizeLogin(LoginTypes.PLAIN, " Root ")).toBe("root");
});

test.each([
  [LoginTypes.EMAIL, "ivan"],
  [LoginTypes.PHONE, "12"],
  [LoginTypes.PHONE, "позвони мне"],
  [LoginTypes.PLAIN, "  "],
  [LoginTypes.PLAIN, "два слова"],
])("%s «%s» — не логин", (type, value) => {
  expect(normalizeLogin(type, value)).toBeNull();
});

test("куда слать код: почта или телефон, имя не подходит", () => {
  expect(contactOf("Ivan@Example.com")).toEqual({ type: LoginTypes.EMAIL, value: "ivan@example.com" });
  expect(contactOf("8 912 345-67-89")).toEqual({ type: LoginTypes.PHONE, value: "+79123456789" });
  expect(contactOf("root")).toBeNull();
});
