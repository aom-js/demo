import { Logger, McpTools } from "@aom-js/api";
import { Before, Bridge, Controller, Router } from "@aom-js/router";
import { docs, ModuleRoot } from "./init";
import { Api } from "./routes";
import { Mcp } from "./routes/mcp";

@Controller()
@Before(Logger.Init)
@Bridge("/", ModuleRoot)
@Bridge("/api", Api)
class Index {}

export const router = new Router(Index, docs);

// инструменты — маршруты с `@MCPPoint`, поэтому их перечень собирается после роутера
Mcp.tools = new McpTools([{ router, docs }]);
