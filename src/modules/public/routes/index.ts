import { Bridge, Controller, Title } from "@aom-js/router";
import { Items } from "./items/routes";
import { Mcp } from "./mcp";
import { Publications } from "./publications/routes";

/** Вход не нужен. Что видно посетителю — в `src/common/visible.ts`. */
@Controller()
@Title("Каталог")
@Bridge("/items", Items)
@Bridge("/publications", Publications)
@Bridge("/mcp", Mcp)
export class Api {}
