import { RateLimit, RateLimiterMemory, type HttpCtx } from "@aom-js/api";
import { After, Body, Controller, Ctx, Middleware, This } from "@aom-js/router";

// shortcut: счётчики — в памяти процесса; если экземпляров службы несколько, взять RateLimiterPostgres

/** Сколько запросов принимает служба с одного адреса. */
@Controller()
export class AddressLimit extends RateLimit {
  static readonly Limiter = new RateLimiterMemory({ keyPrefix: "address", points: 30, duration: 60 });

  /** ставит ключ, после чего считает общий шаг движка `Apply` */
  @Middleware()
  @After(AddressLimit.Apply)
  static async ByAddress(@This() self: AddressLimit, @Ctx() ctx: HttpCtx) {
    self.key = ctx.req.socket?.remoteAddress ?? "unknown";
  }
}

/** Сколько попыток даётся на один логин — с каких бы адресов ни приходили. */
@Controller()
export class LoginLimit extends RateLimit {
  static readonly Limiter = new RateLimiterMemory({ keyPrefix: "login", points: 10, duration: 60 });

  @Middleware()
  @After(LoginLimit.Apply)
  static async ByLogin(@This() self: LoginLimit, @Body() { login }: { login: string }) {
    self.key = login.trim().toLowerCase();
  }
}
