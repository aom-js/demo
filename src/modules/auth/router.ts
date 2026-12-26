import { Bridge, Controller, Router } from "@aom-js/router";
import { docs, ModuleRoot } from "./init";

@Controller()
@Bridge("/", ModuleRoot)
class Index {}

export const router = new Router(Index, docs);
