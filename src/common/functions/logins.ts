import { isEmail } from "class-validator";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { LoginTypes } from "@/common/types";

// номер без «+» читается сначала как российский (8 912…), затем как международный
function phone(value: string): string | null {
  for (const text of [value, `+${value.replace(/\D/g, "")}`]) {
    const parsed = parsePhoneNumberFromString(text, "RU");
    if (parsed?.isValid()) return parsed.number;
  }
  return null;
}

/** Логин в том виде, в каком он лежит в базе; `null` — не логин такого типа. */
export function normalizeLogin(type: LoginTypes, value: string): string | null {
  const text = value.trim().toLowerCase();
  switch (type) {
    case LoginTypes.EMAIL:
      return isEmail(text) ? text : null;
    case LoginTypes.PHONE:
      return phone(text);
    case LoginTypes.PLAIN:
      return /^\S+$/.test(text) ? text : null;
  }
}

/** адрес, на который можно послать код: почта или телефон */
export function contactOf(value: string): { type: LoginTypes; value: string } | null {
  for (const type of [LoginTypes.EMAIL, LoginTypes.PHONE]) {
    const normalized = normalizeLogin(type, value);
    if (normalized) return { type, value: normalized };
  }
  return null;
}
