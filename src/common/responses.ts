import { ErrorMessage } from "@aom-js/api";
import { ComponentSchema } from "@aom-js/schemer";

/** 503: не ответила служба, без которой запрос не выполнить */
@ComponentSchema({ description: "Служба временно недоступна" })
export class UnavailableResponse extends ErrorMessage {
  static status = 503;

  static description = "Служба временно недоступна";
}
