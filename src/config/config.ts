/* настройки приложения: файл JSON проверяется при старте, лишнее поле — ошибка */
import "reflect-metadata";
import fs from "node:fs";
import path from "node:path";
import { plainToInstance, Type } from "class-transformer";
import {
  IsBoolean,
  IsDefined,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateNested,
  validateSync,
  type ValidationError,
} from "class-validator";

/** корень приложения — от расположения этого файла, а не от папки, из которой запущен процесс */
export const APP_ROOT = path.resolve(import.meta.dir, "../..");

class TokensConfig {
  /** сколько дней живёт токен входа */
  @IsInt()
  @Min(1)
  lifetimeDays: number;
}

class CodesConfig {
  /** сколько минут действует одноразовый код */
  @IsInt()
  @Min(1)
  lifetimeMinutes: number;

  /** не чаще одного кода в столько секунд */
  @IsInt()
  @Min(0)
  intervalSeconds: number;

  /** после скольких неверных вводов код гаснет */
  @IsInt()
  @Min(1)
  attempts: number;
}

class FilesConfig {
  /** каталог файлов: путь от корня приложения или абсолютный */
  @IsString()
  @IsNotEmpty()
  dir: string;

  /** предел одного файла в байтах */
  @IsInt()
  @Min(1)
  maxFileSize: number;

  /** предел числа файлов в одном запросе */
  @IsInt()
  @Min(1)
  maxFiles: number;
}

class EmailConfig {
  @IsBoolean()
  enabled: boolean;

  @IsString()
  from: string;

  @IsString()
  host: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  port: number;

  @IsBoolean()
  secure: boolean;

  @IsString()
  login: string;

  @IsString()
  password: string;
}

class SmsConfig {
  @IsBoolean()
  enabled: boolean;

  /** адрес, на который уходит форма с сообщением */
  @IsString()
  url: string;

  @IsString()
  sender: string;

  @IsString()
  login: string;

  @IsString()
  password: string;
}

/** раздел настроек: обязательный объект, проверяется по своему классу */
const Section = (type: () => new () => object): PropertyDecorator => (target, key) =>
  [IsDefined(), IsObject(), ValidateNested(), Type(type)].forEach((decorate) => decorate(target, key as string));

export class AppConfig {
  @Section(() => TokensConfig)
  tokens: TokensConfig;

  @Section(() => CodesConfig)
  codes: CodesConfig;

  @Section(() => FilesConfig)
  files: FilesConfig;

  @Section(() => EmailConfig)
  email: EmailConfig;

  @Section(() => SmsConfig)
  sms: SmsConfig;
}

// `tokens.lifetimeDays: lifetimeDays must be an integer number`
function fieldErrors(errors: ValidationError[], prefix = ""): string[] {
  return errors.flatMap(({ property, constraints = {}, children = [] }) => [
    ...Object.values(constraints).map((reason) => `${prefix}${property}: ${reason}`),
    ...fieldErrors(children, `${prefix}${property}.`),
  ]);
}

/** `source` — имя файла для текста ошибки */
export function validateConfig(plain: unknown, source: string): AppConfig {
  if (!plain || typeof plain !== "object" || Array.isArray(plain)) {
    throw new Error(`настройки ${source}: ожидается объект JSON`);
  }
  const value = plainToInstance(AppConfig, plain);
  const errors = validateSync(value, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length) throw new Error(`настройки ${source}:\n${fieldErrors(errors).join("\n")}`);
  return value;
}

/** `file` — путь от корня приложения или абсолютный */
export function loadConfig(file: string): AppConfig {
  let plain: unknown;
  try {
    plain = JSON.parse(fs.readFileSync(path.resolve(APP_ROOT, file), "utf8"));
  } catch (e) {
    throw new Error(`настройки ${file}: ${(e as Error).message}`);
  }
  return validateConfig(plain, file);
}

export const config = loadConfig(process.env.CONFIG_FILE || "config.sample.json");
