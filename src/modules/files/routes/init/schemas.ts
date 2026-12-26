import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { IsIn } from "class-validator";
import { AspectRatios } from "@/common/types";

/** Каждая ширина — отдельный файл на диске, поэтому набор ограничен: иначе диск заполнит любой прохожий. */
export const CROP_WIDTHS = [320, 640, 1280, 1920];

@ComponentSchema({ description: "Обрезка" })
export class CropDTO {
  @PropertySchema.Enum({ value: AspectRatios, description: "Пропорции" })
  ratio: AspectRatios;

  @PropertySchema.Number({
    description: `Наибольшая ширина: ${CROP_WIDTHS.join(", ")}`,
    isOptional: true,
    decorators: [IsIn(CROP_WIDTHS)],
  })
  maxWidth?: number;
}
