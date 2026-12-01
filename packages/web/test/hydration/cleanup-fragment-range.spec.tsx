/**
 * @jsxImportSource @solidjs/web
 * @vitest-environment jsdom
 */
// `cleanupFragment` over a document stream's placeholder: the plain scaffold,
// `pl-*` template to its `<!--pl-X-->`, past a scaffold nested in the
// fallback. (A `templateFor` range's markers are gone by then: the inline
// runtime and `hydrate()` drop them.)
import { afterEach, describe, expect, test } from "vitest";
import { hydrate } from "@solidjs/web";
import { sharedConfig } from "solid-js/internal";

const RANGE =
  '<p>a</p><template id="pl-A"></template><i>a</i>' +
  '<template id="pl-B"></template><i>b</i><!--pl-B-->' +
  "<u>tail pl-A</u><!--pl-A--><p>z</p>";

function boot(html: string) {
  (globalThis as any)._$HY = { r: {}, events: [], completed: new WeakSet(), fe() {} };
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(root);
  const dispose = hydrate(() => undefined, document.createElement("div"));
  return { root, dispose };
}

describe("cleanupFragment", () => {
  let dispose: (() => void) | undefined;
  afterEach(() => {
    dispose?.();
    document.body.innerHTML = "";
  });

  test("removes through its closer, nested scaffold included", () => {
    const b = boot(RANGE);
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("A");
    expect(b.root.innerHTML).toBe("<p>a</p><p>z</p>");
  });

  test("the nested scaffold alone leaves the outer one standing", () => {
    const b = boot(RANGE);
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("B");
    expect(b.root.innerHTML).toBe(
      '<p>a</p><template id="pl-A"></template><i>a</i><u>tail pl-A</u><!--pl-A--><p>z</p>'
    );
  });

  test("plain `pl-*` scaffold (frame streams)", () => {
    const b = boot('<p>a</p><template id="pl-L"></template><i>l</i>pl-L<!--pl-L--><p>z</p>');
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("L");
    expect(b.root.innerHTML).toBe("<p>a</p><p>z</p>");
  });
});
