import { expect, test } from "bun:test";
import { visibleAttachments, visibleItems } from "~test/fixtures/rules";
import { world } from "~test/fixtures/world";

test("опечатка в имени видна сразу, при описании мира", () => {
  expect(() => world((w) => w.user("ed", { roles: ["editr"] }))).toThrow(/roles: editr/);
  expect(() => world((w) => w.item("lamp", { category: "light" }))).toThrow(/categories: light/);
  expect(() =>
    world((w) => {
      w.item("lamp");
      w.category("lamp");
    }),
  ).toThrow(/занято/);
});

test("правило видимости: товар включён, не удалён, и категория его не прячет", () => {
  const def = world((w) => {
    w.user("root");
    w.category("open");
    w.category("closed", { enabled: false });
    w.item("free");
    w.item("inOpen", { category: "open" });
    w.item("inClosed", { category: "closed" });
    w.item("off", { enabled: false });
    w.item("gone", { deleted: true });
    w.publication("news", { author: "root", attachments: [{ item: "free" }, { item: "off" }, { user: "root" }] });
  });
  expect(visibleItems(def)).toEqual(["free", "inOpen"]);
  expect(visibleAttachments(def, "news")).toEqual(["free", "root"]);
});
