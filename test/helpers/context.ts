import type { HttpContextValues } from "@aom-js/router";

let addresses = 0;

/** новый адрес клиента на каждый вызов: тесты не делят счётчик частоты запросов */
export function nextAddress(): string {
  const n = addresses++;
  return `198.18.${(n >> 8) & 255}.${n & 255}`;
}

/** Значения запроса для `route.apply(context())` — то, что в службе собирает `Server`. */
export function context(values: Partial<HttpContextValues> = {}): HttpContextValues {
  const { headers = {} } = values;
  return {
    ctx: { req: { headers, socket: { remoteAddress: nextAddress() } }, res: { setHeader() {}, on() {} } },
    req: {},
    res: {},
    body: {},
    files: {},
    query: {},
    params: {},
    cookies: {},
    headers,
    session: {},
    ...values,
  } as HttpContextValues;
}
