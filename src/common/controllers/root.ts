import { AuthBasic, BaseRootController, BaseVisualizerController, RouteElement, RoutesStructure } from "@aom-js/api";
import { Before, Bridge, Controller, Title, type MarkerType } from "@aom-js/router";

/** Карта API: `/visualizer` — страница, `/visualizer.json` — её данные. Закрыта так же, как описание. */
@Controller()
@Before(AuthBasic.Required)
@Title("Карта API")
export class VisualizerController extends BaseVisualizerController {}

/** Корень каждой службы: перечень маршрутов, `/openapi.json`, `/swagger.html` и карта API. */
@Controller()
@Bridge("/", VisualizerController)
export class ModuleRootController extends BaseRootController {
  static readonly RouteElement = RouteElement;

  static readonly RoutesStructure = RoutesStructure;

  markersToRoute(_element: RouteElement, _markers: MarkerType) {}
}
