/* одна служба: bun scripts/service.ts auth|admin|public|files|worker */
import { stopOnSignals } from "@/config/shutdown";

const services: Record<string, () => Promise<unknown>> = {
  auth: () => import("@/modules/auth"),
  admin: () => import("@/modules/admin"),
  public: () => import("@/modules/public"),
  files: () => import("@/modules/files"),
  worker: () => import("@/executors/worker"),
};

const name = process.argv[2] ?? "";
if (!Object.hasOwn(services, name)) {
  console.error(`служба: ${Object.keys(services).join(" | ")}`);
  process.exit(1);
}
stopOnSignals();
await services[name]();
