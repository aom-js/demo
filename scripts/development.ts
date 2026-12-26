/* все службы одним процессом — для разработки */
import { stopOnSignals } from "@/config/shutdown";
import "@/modules/auth";
import "@/modules/admin";
import "@/modules/public";
import "@/modules/files";
import "@/executors/worker";

stopOnSignals();
