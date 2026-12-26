/* накатить недостающие миграции */
import { db } from "@/config/db";

const applied = await db.migrator.up();
console.log(`накатано миграций: ${applied.length}`);
await db.close();
