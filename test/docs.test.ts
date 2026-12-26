/** Документация не расходится с кодом: ссылки ведут куда обещано, названные файлы существуют. */
import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { APP_ROOT } from "@/config/config";

const pages = ["README.md", ...readdirSync(join(APP_ROOT, "docs")).map((name) => `docs/${name}`)];
const read = (page: string) => readFileSync(join(APP_ROOT, page), "utf8");
/** без блоков кода: `[…](…)` и `#` в них — не ссылки и не заголовки */
const prose = (page: string) => read(page).replace(/^```.*?^```/gms, "");
const links = (page: string) => [...prose(page).matchAll(/\]\(([^)\s]+)\)/g)].map(([, target]) => target);
/** якорь заголовка, как его строит GitHub */
const anchors = (page: string) =>
  [...prose(page).matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"),
  );

test.each(pages)("%s: ссылки и якоря живые", (page) => {
  const broken = links(page).filter((link) => {
    if (/^https?:/.test(link)) return false;
    const [path, anchor] = link.split("#");
    const target = path ? relative(APP_ROOT, join(APP_ROOT, dirname(page), path)) : page;
    return !existsSync(join(APP_ROOT, target)) || (anchor && !anchors(target).includes(anchor));
  });
  expect(broken).toEqual([]);
});

test.each(pages)("%s: файлы, названные в тексте, существуют", (page) => {
  const named = [...prose(page).matchAll(/`((?:src|test|scripts|migrations|docs)\/[^`\s<>*…]*)`/g)].map(([, path]) => path);
  expect(named.filter((path) => !existsSync(join(APP_ROOT, path)))).toEqual([]);
});

test("каждый документ есть в оглавлении", () => {
  const listed = links("docs/README.md").map((link) => `docs/${link}`);
  expect(pages.filter((page) => /^docs\/(?!README)/.test(page) && !listed.includes(page))).toEqual([]);
});

test("у каждого приёма названы код и тест", () => {
  const rows = prose("docs/composition.md").match(/^\| (?!-|Приём).*$/gm) ?? [];
  expect(rows.length).toBeGreaterThan(20);
  expect(rows.filter((row) => !row.includes("](../src/") || !row.includes("](../test/"))).toEqual([]);
});
