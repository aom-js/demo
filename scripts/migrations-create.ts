/* новая миграция из разницы между сущностями и последним снимком схемы */
import { db } from "@/config/db";

const { fileName } = await db.migrator.create();
console.log(fileName ? `создана ${fileName}` : "сущности не менялись");
await db.close();
