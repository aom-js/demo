import { describe, expect, test } from "bun:test";
import { Before, Bridge, Controller, Get, OpenApi, Router } from "@aom-js/router";
import { AccessController } from "@/common/controllers/access";
import { Permissions } from "@/common/types";
import { context } from "~test/helpers/context";

/*
 * Как маркер ведёт себя при наследовании. От этого зависит, где писать маршруты общих разделов:
 * базовый класс даёт шаги, а маршруты с маркерами объявляет каждый наследник.
 */
@Controller()
class Base {
  @Get("/inherited")
  @AccessController.TypesRequired(Permissions.CONTENT)
  static async Inherited() {
    return "ok";
  }
}

@Controller()
class Section extends Base {
  @Get("/own")
  @AccessController.TypesRequired(Permissions.CONTENT)
  static async Own() {
    return "ok";
  }
}

@Controller()
@Before(AccessController.Init)
@Bridge("/section", Section)
class Index {}

const router = new Router(Index, new OpenApi({ title: "t", version: "1" }));
const find = (path: string) => router.routes.find((route) => route.path === path)!;
const open = (path: string, points: string[], types = [Permissions.CONTENT]) => {
  const route = find(path);
  const access = new AccessController();
  access.enabled = true;
  access.allow(types, points);
  return access.checkAccessPoint(route.endpoint.$.toString(), route.markers.access);
};

describe("маркер доступа", () => {
  test("точка — «Класс_метод» того класса, где объявлен маршрут", () => {
    expect(find("/section/own").markers.access.accessPoints).toMatchObject([{ ident: "Section_Own" }]);
  });

  test("роль открывает точку, только если действует и её тип", () => {
    expect(open("/section/own", ["Section_Own"])).toBe(true);
    expect(open("/section/own", [])).toBe(false);
    expect(open("/section/own", ["Section_Own"], [Permissions.ADMIN])).toBe(false);
  });

  test("унаследованный маршрут теряет типы прав и закрыт для всех, даже для полного доступа", () => {
    const route = find("/section/inherited");
    expect(route.markers.access).toMatchObject({ accessPoints: [{ ident: "Section_Inherited" }], accessTypes: [] });
    expect(open("/section/inherited", ["Section_Inherited"], Object.values(Permissions))).toBe(false);
  });

  test("закрытый маршрут без роли — 403", async () => {
    await expect(find("/section/own").apply(context())).rejects.toMatchObject({ status: 403 });
  });
});
