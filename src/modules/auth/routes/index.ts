import { ConflictResponse, MessageResponse, WrongDataResponse } from "@aom-js/api";
import {
  Before,
  Body,
  Controller,
  Description,
  Middleware,
  Next,
  Nextpoint,
  Post,
  Responses,
  This,
  Title,
  UseTag,
} from "@aom-js/router";
import { activeLogin, issueToken, TokenDTO } from "@/common/auth";
import { CurrentUser } from "@/common/controllers/current-user";
import { DBData } from "@/common/controllers/db-data";
import { contactOf, normalizeLogin } from "@/common/functions/logins";
import { checkSecret, hashSecret, newToken } from "@/common/functions/secrets";
import { UnavailableResponse } from "@/common/responses";
import { LoginTypes, SecretTypes } from "@/common/types";
import { messages } from "@/constants";
import { Logins, LoginsSecrets } from "@/entities";
import { PusherIsolator } from "@/isolators/pusher";
import { ConfirmCodeBody, LoginBody, RequestCodeBody } from "./init/body";
import { acceptCode, createCode, dropCode } from "./init/codes";
import { AddressLimit, LoginLimit } from "./init/limits";
import { RequestCodeResponse } from "./init/schemas";

// с этим хешем сверяется пароль незнакомого логина: по времени ответа не узнать, есть ли такой
const decoy = await hashSecret(newToken());

@Controller()
@Title("Вход")
@Before(Auth.Tag, AddressLimit.ByAddress)
export class Auth {
  /** логин, который вошёл; его ставит маршрут, а токен выдаёт общий шаг `NewToken` */
  login: Logins;

  constructor(@This(DBData) readonly db: DBData) {}

  /** раздел в описании API */
  @Middleware()
  @UseTag(Auth)
  static async Tag() {}

  @Post("/login")
  @Title("Войти по паролю")
  @Before(LoginBody.Body, LoginLimit.ByLogin)
  @Responses(WrongDataResponse.JSONSchema())
  @Next(Auth.NewToken)
  static async Login(@This() self: Auth, @This(LoginBody) { body }: LoginBody) {
    const { em } = self.db;
    const value = normalizeLogin(LoginTypes.PLAIN, body.login);
    const login = value && (await em.findOne(Logins, { type: LoginTypes.PLAIN, value, ...activeLogin }));
    const secret = login && (await em.findOne(LoginsSecrets, { login: login.id, type: SecretTypes.PASSWORD }));
    const valid = await checkSecret(body.password, secret ? secret.hash : decoy);
    if (!login || !secret || !valid) throw new WrongDataResponse(messages.AUTH_WRONG_CREDENTIALS);
    self.login = login;
  }

  /** логин по почте или телефону из тела — общий шаг для запроса и подтверждения кода */
  @Middleware()
  @Responses(WrongDataResponse.JSONSchema())
  static async FindContact(@This() self: Auth, @Body() body: { login: string }) {
    const found = contactOf(body.login);
    if (!found) throw new WrongDataResponse(messages.AUTH_WRONG_CONTACT);
    const login = await self.db.em.findOne(Logins, { ...found, ...activeLogin }, { populate: ["user"] });
    if (!login) throw new WrongDataResponse(messages.AUTH_LOGIN_NOT_FOUND);
    self.login = login;
  }

  @Post("/request")
  @Title("Получить одноразовый код")
  @Description("Код уходит на почту или телефон. Ответ сообщает, какие согласия понадобятся при подтверждении.")
  @Before(RequestCodeBody.Body, LoginLimit.ByLogin, Auth.FindContact)
  @Responses(
    RequestCodeResponse.JSONSchema("Код отправлен"),
    ConflictResponse.JSONSchema(),
    UnavailableResponse.JSONSchema(),
  )
  static async RequestCode(@This() { login, db }: Auth) {
    const code = await createCode(db.em, login);
    if (!code) throw new ConflictResponse(messages.AUTH_CODE_TOO_OFTEN);
    const delivered = await PusherIsolator.Send(login.type, login.value, {
      title: "Код для входа",
      body: `Код для входа: ${code}`,
      html: `<p>Код для входа: <b>${code}</b></p>`,
    }).catch((error) => {
      console.error("код не отправлен", error);
      return false;
    });
    if (!delivered) {
      await dropCode(db.em, login);
      throw new UnavailableResponse(messages.AUTH_CODE_NOT_SENT);
    }
    return Object.assign(new RequestCodeResponse(messages.AUTH_CODE_SENT), {
      loginType: login.type,
      policyConfirmationRequired: !login.user.policyConfirmedAt,
      privacyConfirmationRequired: !login.user.privacyConfirmedAt,
    });
  }

  @Post("/confirm")
  @Title("Войти по одноразовому коду")
  @Before(ConfirmCodeBody.Body, LoginLimit.ByLogin, Auth.FindContact)
  @Responses(WrongDataResponse.JSONSchema(), ConflictResponse.JSONSchema())
  @Next(Auth.NewToken)
  static async ConfirmCode(@This() { login, db }: Auth, @This(ConfirmCodeBody) { body }: ConfirmCodeBody) {
    const { user } = login;
    if (!user.policyConfirmedAt && !body.policyConfirmed) {
      throw new ConflictResponse(messages.AUTH_POLICY_REQUIRED);
    }
    if (!user.privacyConfirmedAt && !body.privacyConfirmed) {
      throw new ConflictResponse(messages.AUTH_PRIVACY_REQUIRED);
    }
    if (!(await acceptCode(db.em, login, body.code))) throw new WrongDataResponse(messages.AUTH_WRONG_CODE);
    // записывает `NewToken`: он сохраняет всё, что изменилось в `em` этого запроса
    user.policyConfirmedAt ??= new Date();
    user.privacyConfirmedAt ??= new Date();
  }

  @Post("/logout")
  @Title("Выйти")
  @Description("Гаснет только токен этого запроса")
  @Before(CurrentUser.Required)
  @Responses(MessageResponse.JSONSchema())
  static async Logout(@This(CurrentUser) { token, db }: CurrentUser) {
    token.deletedAt = new Date();
    await db.em.flush();
    return new MessageResponse(messages.AUTH_LOGGED_OUT);
  }

  @Nextpoint()
  @Responses(TokenDTO.JSONSchema("Токен входа"))
  static async NewToken(@This() { login, db }: Auth) {
    return issueToken(db.em, login);
  }
}
