import { expect, test } from "bun:test";
import { runProbes } from "@aom-js/router/testing";
import { db } from "@/config/db";
import { router } from "@/modules/admin/router";
import { Countries } from "../routes";
import { CountriesFilter } from "./data";
import { CountriesIndexProbes } from "./probes";

test("GET /api/references/countries: отбор дошёл до запроса", async () => {
  const report = await runProbes(CountriesIndexProbes, router, { cursors: [Countries.Filter, CountriesFilter.Apply] });
  expect(report.checks).toBe(4);
  // база не понадобилась: шаги только складывают условия
  expect(await db.isConnected()).toBe(false);
});
