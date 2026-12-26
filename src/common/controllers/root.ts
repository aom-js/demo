import { AuthBasic, BaseRootController, BaseVisualizerController, RouteElement, RoutesStructure } from "@aom-js/api";
import { Before, Bridge, Controller, Title, type MarkerType } from "@aom-js/router";
import { ComponentSchema, PropertySchema } from "@aom-js/schemer";
import { AccessController, AccessMarker } from "./access";

@ComponentSchema({ description: "Маршрут службы" })
export class ModuleRouteElement extends RouteElement {
  @PropertySchema.Type({ value: () => AccessMarker, isOptional: true, description: "Требования доступа" })
  access?: AccessMarker;
}

@ComponentSchema({ description: "Маршруты службы" })
export class ModuleRoutesStructure extends RoutesStructure<ModuleRouteElement> {
  @PropertySchema.Type({ value: () => ModuleRouteElement, isArray: true, description: "Маршруты" })
  routes: ModuleRouteElement[] = [];
}

/** Карта API: `/visualizer` — страница, `/visualizer.json` — её данные. Закрыта так же, как описание. */
@Controller()
@Before(AuthBasic.Required)
@Title("Карта API")
export class VisualizerController extends BaseVisualizerController {}

/** Корень каждой службы: перечень маршрутов, `/openapi.json`, `/swagger.html` и карта API. */
@Controller()
@Bridge("/", VisualizerController)
export class ModuleRootController extends BaseRootController {
  static readonly RouteElement = ModuleRouteElement;

  static readonly RoutesStructure = ModuleRoutesStructure;

  /** маркеры маршрута — в ответ `GET /`: оттуда берут точки доступа для ролей */
  markersToRoute(element: ModuleRouteElement, markers: MarkerType) {
    element.access = markers[AccessController.MarkerName];
  }
}
