/** Провайдеры писем и SMS: сеть — локальные заглушки, настройки меняются прямо в `config`. */
import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { createServer, type Server } from "node:net";
import { LoginTypes } from "@/common/types";
import { config } from "@/config/config";
import { sendPush } from "@/executors/providers";

const message = { title: "Код входа", body: "Ваш код: 123456" };
const saved = structuredClone({ email: config.email, sms: config.sms });
let log: ReturnType<typeof spyOn<typeof console, "info">>;

beforeEach(() => void (log = spyOn(console, "info").mockImplementation(() => {})));
afterEach(() => {
  log.mockRestore();
  Object.assign(config.email, saved.email);
  Object.assign(config.sms, saved.sms);
});

test("провайдер выключен: в разработке сообщение попадает в журнал", async () => {
  expect(await sendPush(LoginTypes.EMAIL, "a@example.com", message, false)).toBe(true);
  expect(JSON.stringify(log.mock.calls)).toContain("123456");
});

test("провайдер выключен: в production — ошибка, кода нет ни в ней, ни в журнале", async () => {
  const error = await sendPush(LoginTypes.PHONE, "+79261234567", message, true).catch((e) => e);
  expect(error).toBeInstanceOf(Error);
  expect(String(error) + JSON.stringify(log.mock.calls)).not.toContain("123456");
});

test("логину-имени писать некуда — ошибка", async () => {
  await expect(sendPush(LoginTypes.PLAIN, "ivan", message, false)).rejects.toThrow();
});

test("SMS: данные уходят телом формы, а не строкой адреса; отказ службы — ошибка", async () => {
  const requests: { url: string; form: Record<string, string> }[] = [];
  let answer: object = { id: 1, cnt: 1 };
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      requests.push({ url: request.url, form: Object.fromEntries(new URLSearchParams(await request.text())) });
      return Response.json(answer);
    },
  });
  try {
    Object.assign(config.sms, { enabled: true, url: server.url.href, password: "sms-secret" });
    expect(await sendPush(LoginTypes.PHONE, "+79261234567", message, true)).toBe(true);
    expect(requests[0].form).toMatchObject({ phones: "+79261234567", mes: message.body, psw: "sms-secret" });
    expect(requests[0].url).not.toContain("sms-secret");
    answer = { error: "invalid login or password", error_code: 2 };
    await expect(sendPush(LoginTypes.PHONE, "+79261234567", message, true)).rejects.toThrow("error_code 2");
  } finally {
    await server.stop(true);
  }
});

test("письмо уходит по SMTP", async () => {
  const { server, port, received } = await smtp();
  try {
    Object.assign(config.email, { enabled: true, host: "127.0.0.1", port, secure: false, login: "", password: "" });
    expect(await sendPush(LoginTypes.EMAIL, "a@example.com", message, true)).toBe(true);
    expect(received()).toContain("RCPT TO:<a@example.com>");
    expect(received()).toContain(Buffer.from(message.body).toString("base64"));
  } finally {
    server.close();
  }
});

/** почтовый сервер на один разговор: принимает всё и помнит, что ему прислали */
async function smtp(): Promise<{ server: Server; port: number; received: () => string }> {
  let text = "";
  const server = createServer((socket) => {
    let letter = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      text += chunk;
      for (const line of String(chunk).split("\r\n").filter(Boolean)) {
        if (letter && line !== ".") continue;
        letter = line === "DATA";
        socket.write(letter ? "354 go\r\n" : line === "QUIT" ? "221 bye\r\n" : "250 ok\r\n");
      }
    });
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  return { server, port: (server.address() as { port: number }).port, received: () => text };
}
