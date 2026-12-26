import { expect, test } from "bun:test";
import { AspectRatios } from "@/common/types";
import { cropBox } from "@/common/functions/images";

test.each([
  [1000, 500, "1:1", { left: 250, top: 0, width: 500, height: 500 }],
  [500, 1000, "16:9", { left: 0, top: 359, width: 500, height: 281 }],
  [1600, 900, "16:9", { left: 0, top: 0, width: 1600, height: 900 }],
  [1, 1000, "16:9", { left: 0, top: 499, width: 1, height: 1 }],
] as const)("обрезка %i×%i до %s — по центру и не шире картинки", (width, height, ratio, box) => {
  expect(cropBox(width, height, ratio as AspectRatios)).toEqual(box);
});
