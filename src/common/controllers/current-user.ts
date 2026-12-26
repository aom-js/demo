import { AuthHeaderToken, AuthRequiredResponse } from "@aom-js/api";
import { After, Before, Controller, Middleware, Responses, This } from "@aom-js/router";
import { findToken } from "@/common/auth";
import { messages } from "@/constants";
import type { Logins, LoginsTokens, Users } from "@/entities";
import { DBData } from "./db-data";

/** Кто спрашивает: шаг `Required` пускает только с действующим токеном. */
@Controller()
export class CurrentUser {
  user: Users;

  login: Logins;

  token: LoginsTokens;

  constructor(@This(DBData) readonly db: DBData) {}

  /** сначала заголовок `Authorization: Bearer …`, затем поиск токена */
  @Middleware()
  @Before(AuthHeaderToken.Required)
  @After(CurrentUser.Define)
  static async Required() {}

  @Middleware()
  @Responses(AuthRequiredResponse.JSONSchema())
  static async Define(@This() self: CurrentUser, @This(AuthHeaderToken) { value }: AuthHeaderToken) {
    await self.define(value);
  }

  async define(accessToken: string) {
    const token = await findToken(this.db.em, accessToken);
    if (!token) throw new AuthRequiredResponse(messages.AUTH_WRONG_TOKEN);
    this.token = token;
    this.login = token.login;
    this.user = token.login.user;
  }
}
