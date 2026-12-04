/**
 * @jsxImportSource @solidjs/web
 * @vitest-environment jsdom
 */
// `solid-js` beside an `@solidjs/web` whose inline runtime keeps no list of
// placeholders (its peer range allows the pair): the server wrote `pl-ID`
// placeholders, and the fragment ledger has to find them itself.
import { afterEach, expect, test } from "vitest";
import { enableHydration } from "solid-js";
import { enableServerComponentHydration } from "solid-js/internal";

afterEach(() => {
  document.body.innerHTML = "";
  delete (globalThis as any)._$HY;
});

test("a settled fragment parked behind a `pl-ID` placeholder is still pending", () => {
  delete (globalThis as any).$dpm;
  (globalThis as any)._$HY = {
    r: { X_fr: { s: 1 } },
    events: [],
    completed: new WeakSet(),
    fe() {}
  };
  document.body.innerHTML =
    '<template id="pl-X"></template><i>wait</i><!--pl-X--><template id="X"><b>done</b></template>';
  enableHydration();
  enableServerComponentHydration();
  expect((globalThis as any)._$HY.fr.pending()).toBe(true);
  document.getElementById("pl-X")!.remove();
  expect((globalThis as any)._$HY.fr.pending()).toBe(false);
});
