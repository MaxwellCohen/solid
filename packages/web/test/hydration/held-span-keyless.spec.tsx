/**
 * @jsxImportSource @solidjs/web
 * @vitest-environment jsdom
 *
 * An element with no hydration key (`<NoHydration>` markup) in the span of a
 * boundary that waits on its `lazy()` module is never claimed, so no slot
 * tracks it: it stays when the boundary claims, and goes with the rest of
 * the server markup when the boundary renders fresh.
 */
import { afterEach, expect, test, vi } from "vitest";
import { flush, lazy, Loading, NoHydration } from "solid-js";
import { hydrate } from "@solidjs/web";

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const HTML =
  "<!--ph-0--><main _hk=00000>Server page</main><aside>static</aside><!--/ph-0--><footer _hk=1>Footer</footer>";
const Page = () => (
  <>
    <main>Client page</main>
    <NoHydration>
      <aside>static</aside>
    </NoHydration>
  </>
);

let dispose: (() => void) | undefined;
let container: HTMLDivElement | undefined;
afterEach(async () => {
  dispose?.();
  dispose = undefined;
  await sleep(0);
  container?.remove();
});

function start(preload: Promise<void>) {
  container = document.createElement("div");
  document.body.appendChild(container);
  container.innerHTML = HTML;
  (globalThis as any)._$HY = {
    events: [],
    completed: new WeakSet(),
    r: {
      "0_assets": { "0000": "/assets/Page.js" },
      "0_fr": Object.assign(Promise.resolve(true), { s: 1, v: true })
    },
    fe() {},
    modules: {},
    loading: { "0000": preload }
  };
  const LazyPage = lazy(async () => ({ default: Page }), undefined, "src/Page.tsx");
  dispose = hydrate(
    () => (
      <>
        <Loading fallback="Loading...">
          <LazyPage />
        </Loading>
        <footer>Footer</footer>
      </>
    ),
    container
  );
}

async function settle() {
  await sleep(0);
  flush();
  await sleep(0);
  flush();
  await sleep(10);
}

test("a failed preload takes the keyless markup with the rest", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    let reject!: (e: Error) => void;
    start(new Promise<void>((_, r) => (reject = r)));
    const aside = container!.querySelector("aside")!;
    reject(new Error("chunk 404"));
    await settle();
    expect(aside.isConnected).toBe(false);
    expect(container!.textContent).toBe("Client pagestaticFooter");
  } finally {
    error.mockRestore();
  }
});

test("a span of keyless markup alone outlasts another boundary's fresh render", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    let reject!: (e: Error) => void;
    start(new Promise<void>((_, r) => (reject = r)));
    const hy = (globalThis as any)._$HY;
    const aside = document.createElement("aside");
    container!.append(aside);
    hy.hs.other = Object.assign([], { x: [aside] });
    reject(new Error("chunk 404"));
    await settle();
    expect(hy.hs.other.x).toEqual([aside]);
  } finally {
    error.mockRestore();
  }
});

test("a module that lands leaves the keyless markup in place", async () => {
  let land!: () => void;
  start(
    new Promise<void>(r => (land = r)).then(() => {
      (globalThis as any)._$HY.modules["0000"] = { default: Page };
    })
  );
  const [main, aside] = [container!.querySelector("main")!, container!.querySelector("aside")!];
  land();
  await settle();
  expect(main.isConnected && aside.isConnected).toBe(true);
  expect(container!.textContent).toBe("Server pagestaticFooter");
});
