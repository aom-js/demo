import type { AomServerSettings } from "@aom-js/api";
import { OpenApi } from "@aom-js/router";
import { env } from "@/config/env";

/** адрес и порт службы: `AUTH_API_HOST`, `AUTH_API_PORT` */
export const settingsOf = (name: string): AomServerSettings => ({
  name,
  url: env(`${name.toUpperCase()}_API_HOST`),
  port: +env(`${name.toUpperCase()}_API_PORT`),
});

/** описание службы для OpenAPI */
export const docsOf = (name: string, description: string) =>
  new OpenApi({
    title: `aom-js demo: ${name}`,
    description,
    version: "2.0.0",
    contact: { name: "aom-js", url: "https://aom.js.org" },
  });
