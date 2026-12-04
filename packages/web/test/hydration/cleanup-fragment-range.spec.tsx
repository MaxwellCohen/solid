/**
 * @jsxImportSource @solidjs/web
 * @vitest-environment jsdom
 */
// `cleanupFragment` over a document stream's placeholder: start marker to
// its `<?end name>`, past a range nested in the fallback. The range is the
// inline runtime's to read (`$dpr`), so the runtime is loaded as a streamed
// document loads it.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { hydrate } from "@solidjs/web";
import { sharedConfig } from "solid-js/internal";

const RANGE =
  '<p>a</p><!--?start name="A"--><i>a</i>' +
  '<!--?start name="B"--><i>b</i><!--?end name="B"-->' +
  '<u>tail ?end name="A"</u><!--?end name="A"--><p>z</p>';

const RUNTIME = readFileSync("src/server.ts", "utf8").match(/const REPLACE_SCRIPT = `([^`]+)`/)![1];

function boot(html: string) {
  (globalThis as any)._$HY = { r: {}, events: [], completed: new WeakSet(), fe() {} };
  delete (globalThis as any).$dpm;
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(root);
  (0, eval)(RUNTIME);
  const dispose = hydrate(() => undefined, root);
  return { root, dispose };
}

describe("cleanupFragment", () => {
  let dispose: (() => void) | undefined;
  afterEach(() => {
    dispose?.();
    document.body.innerHTML = "";
  });

  test("removes through its end marker, nested range included", () => {
    const b = boot(RANGE);
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("A");
    expect(b.root.innerHTML).toBe("<p>a</p><p>z</p>");
    expect("A" in (globalThis as any).$dpm).toBe(false);
  });

  test("the nested range alone leaves the outer one standing", () => {
    const b = boot(RANGE);
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("B");
    expect(b.root.innerHTML).toBe(
      '<p>a</p><!--?start name="A"--><i>a</i><u>tail ?end name="A"</u><!--?end name="A"--><p>z</p>'
    );
  });

  test("a `pl-*` template is not a document placeholder", () => {
    const html = '<p>a</p><template id="pl-L"></template><i>l</i><!--pl-L--><p>z</p>';
    const b = boot(html);
    dispose = b.dispose;
    sharedConfig.cleanupFragment!("L");
    expect(b.root.innerHTML).toBe(html);
  });
});
