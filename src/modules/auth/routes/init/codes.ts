import { LockMode, type EntityManager } from "@mikro-orm/postgresql";
import { checkSecret, hashSecret, newCode } from "@/common/functions/secrets";
import { SecretTypes } from "@/common/types";
import { config } from "@/config/config";
import { Logins, LoginsSecrets } from "@/entities";

const { lifetimeMinutes, intervalSeconds, attempts } = config.codes;

/**
 * Блокировка строки логина: одновременные запросы одного логина идут по очереди, поэтому код
 * не отправится дважды и не примется дважды.
 */
const lock = (tx: EntityManager, login: Logins) =>
  tx.findOneOrFail(Logins, login.id, { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true });

const codeOf = (tx: EntityManager, login: Logins) =>
  tx.findOne(LoginsSecrets, { login: login.id, type: SecretTypes.CODE });

/** новый код вместо прежнего; `null` — прежний отправлен слишком недавно */
export async function createCode(em: EntityManager, login: Logins): Promise<string | null> {
  const code = newCode();
  const hash = await hashSecret(code);
  return em.fork().transactional(async (tx) => {
    const owner = await lock(tx, login);
    const previous = await codeOf(tx, login);
    if (previous && previous.createdAt.getTime() > Date.now() - intervalSeconds * 1000) return null;
    if (previous) await tx.remove(previous).flush();
    const secret = new LoginsSecrets();
    secret.login = owner;
    secret.type = SecretTypes.CODE;
    secret.hash = hash;
    secret.expiredAt = new Date(Date.now() + lifetimeMinutes * 60_000);
    tx.persist(secret);
    return code;
  });
}

/** код не дошёл: он гаснет, и новый можно запросить сразу */
export const dropCode = (em: EntityManager, login: Logins) =>
  em.nativeDelete(LoginsSecrets, { login: login.id, type: SecretTypes.CODE });

/** верный код принимается один раз; неверный ввод засчитывается */
export async function acceptCode(em: EntityManager, login: Logins, value: string): Promise<boolean> {
  return em.fork().transactional(async (tx) => {
    await lock(tx, login);
    const secret = await codeOf(tx, login);
    if (!secret || secret.failures >= attempts || secret.expiredAt! < new Date()) return false;
    const accepted = await checkSecret(value, secret.hash);
    if (accepted) tx.remove(secret);
    else secret.failures += 1;
    return accepted;
  });
}
