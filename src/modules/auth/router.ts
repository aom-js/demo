import { Bridge, Controller, Router } from "@aom-js/router";
import { docs, ModuleRoot } from "./init";
import { Auth } from "./routes";

@Controller()
@Bridge("/", ModuleRoot)
@Bridge("/", Auth)
class Index {}

export const router = new Router(Index, docs);
