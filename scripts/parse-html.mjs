import { JSDOM } from "jsdom";
import { jQueryFactory } from "jquery/factory-slim";

export function parseHtml(html) {
  // JSDOM defaults to no script execution or external resource loading.
  return jQueryFactory(new JSDOM(html).window);
}
