import { Logger } from "@aom-js/api";
import { Before, Bridge, Controller, Router } from "@aom-js/router";
import { docs, ModuleRoot } from "./init";
import { Files } from "./routes";

@Controller()
@Before(Logger.Init)
@Bridge("/", ModuleRoot)
@Bridge("/api", Files)
class Index {}

export const router = new Router(Index, docs);
