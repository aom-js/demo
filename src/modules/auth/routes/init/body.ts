import { BodyBuilder } from "@aom-js/api";
import { Controller } from "@aom-js/router";
import { ConfirmCodeDTO, LoginDTO, RequestCodeDTO } from "./schemas";

@Controller()
export class LoginBody extends BodyBuilder(LoginDTO) {}

@Controller()
export class RequestCodeBody extends BodyBuilder(RequestCodeDTO) {}

@Controller()
export class ConfirmCodeBody extends BodyBuilder(ConfirmCodeDTO) {}
