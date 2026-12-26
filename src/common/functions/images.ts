import type { AspectRatios } from "@/common/types";

/** наибольший прямоугольник в пропорциях `ratio`, вписанный в картинку, — по центру */
export function cropBox(imageWidth: number, imageHeight: number, ratio: AspectRatios) {
  const [across, down] = ratio.split(":").map(Number);
  const width = Math.max(1, Math.min(imageWidth, Math.floor((imageHeight * across) / down)));
  const height = Math.max(1, Math.min(imageHeight, Math.floor((imageWidth * down) / across)));
  const left = Math.floor((imageWidth - width) / 2);
  const top = Math.floor((imageHeight - height) / 2);
  return { left, top, width, height };
}
