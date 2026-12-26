import { Bridge, Controller, Router } from "@aom-js/router";
import { docs, ModuleRoot } from "./init";
import { Files } from "./routes";

@Controller()
@Bridge("/", ModuleRoot)
@Bridge("/api", Files)
class Index {}

export const router = new Router(Index, docs);
