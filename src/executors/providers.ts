/* чем отправляются письма и SMS; ошибка отправки доходит до того, кто вызвал изолятор */
import { createTransport } from "nodemailer";
import { LoginTypes } from "@/common/types";
import { config } from "@/config/config";
import { IS_PRODUCTION } from "@/config/env";
import type { PushMessage } from "@/isolators/pusher";

/** меньше 10 секунд, которые ждёт вызывающий: иначе письмо уйдёт с уже погашенным кодом */
const TIMEOUT = 8_000;

async function sendEmail(to: string, { title, body, html }: PushMessage) {
  const { from, host, port, secure, login, password } = config.email;
  const transport = createTransport({
    host,
    port,
    secure,
    auth: login ? { user: login, pass: password } : undefined,
    connectionTimeout: TIMEOUT,
    greetingTimeout: TIMEOUT,
    socketTimeout: TIMEOUT,
  });
  await transport.sendMail({ from, to, subject: title, text: body, html });
}

/** https://smsc.ru/api/http/ — данные в теле запроса: адреса с паролем оседают в журналах */
async function sendSms(phones: string, { body }: PushMessage) {
  const { url, sender, login, password } = config.sms;
  const form = new URLSearchParams({ login, psw: password, sender, phones, mes: body, charset: "utf-8", fmt: "3" });
  const response = await fetch(url, { method: "POST", body: form, signal: AbortSignal.timeout(TIMEOUT) });
  const answer = (await response.json()) as { error?: string; error_code?: number };
  if (answer.error_code) throw new Error(`SMS не отправлено: ${answer.error}, error_code ${answer.error_code}`);
}

const providers = {
  [LoginTypes.EMAIL]: { settings: config.email, send: sendEmail },
  [LoginTypes.PHONE]: { settings: config.sms, send: sendSms },
};

export async function sendPush(
  type: LoginTypes,
  to: string,
  message: PushMessage,
  production = IS_PRODUCTION,
): Promise<boolean> {
  if (type === LoginTypes.PLAIN) throw new Error("логину-имени сообщение не отправить");
  const { settings, send } = providers[type];
  if (settings.enabled) {
    await send(to, message);
    return true;
  }
  // в сообщении — код входа: на сервере в журнал он попасть не должен
  if (production) throw new Error(`отправка выключена в настройках: ${type}`);
  console.info("отправка выключена, сообщение:", { type, to, ...message });
  return true;
}
