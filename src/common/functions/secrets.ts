import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt) as (value: string, salt: Buffer, length: number) => Promise<Buffer>;

/** Хеш пароля или кода: `соль.ключ`. Обратно не читается, у одинаковых паролей разный. */
export async function hashSecret(value: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(value, salt, 32)).toString("base64")}`;
}

export async function checkSecret(value: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(".").map((part) => Buffer.from(part, "base64"));
  if (!salt?.length || key?.length !== 32) return false;
  return timingSafeEqual(await derive(value, salt, 32), key);
}

export const newToken = () => randomBytes(32).toString("base64url");

/** токен случайный и длинный, подобрать его нельзя — хватает быстрого хеша */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const newCode = () => String(randomInt(100_000, 1_000_000));
