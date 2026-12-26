/* первый суперадминистратор: bun run addsuperuser [логин] [пароль]; чего не хватает — спросит */
import { createSuperAdmin } from "@/common/auth";
import { db } from "@/config/db";

const [, , login = prompt("Логин:") ?? "", password = prompt("Пароль (виден при вводе):") ?? ""] = process.argv;

try {
  await createSuperAdmin(db.em.fork(), login, password);
  console.log("суперадминистратор создан");
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}
