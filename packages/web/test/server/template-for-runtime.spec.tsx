// @vitest-environment jsdom
// The inline `$df` runtime over `templateFor` ranges. With scripts on it owns
// every swap: `$dpi` lists each range's start marker by id and renames the
// ones a native parser would patch (processing instructions; a parser
// without them reads comments), and `$dfr` swaps the range, start marker to
// `<?end name>`.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";

const src = readFileSync("src/server.ts", "utf8");
const SCRIPT = ["REPLACE", "GATE", "FOREIGN", "LISTS"]
  .map(k => src.match(new RegExp(`const ${k}_SCRIPT = \`([^\`]+)\``))![1])
  .join(";");

function boot() {
  delete (globalThis as any).$dpm;
  const fe = vi.fn();
  (globalThis as any)._$HY = { fe };
  new Function(
    SCRIPT +
      ";globalThis.$df=$df;globalThis.$dfl=$dfl;globalThis.$dfn=$dfn;globalThis.$dfz=$dfz;globalThis.$dpi=$dpi;globalThis.$dpm=$dpm"
  )();
  return fe;
}

describe("$df with templateFor ranges", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  test("no native support: the range swaps, marker comments included", () => {
    document.body.innerHTML =
      '<p>a</p><!--?start name="X"--><i>wait</i><!--?end name="X"--><p>z</p>' +
      '<template id="X" for="X"><b>done</b></template>';
    const fe = boot();
    (globalThis as any).$df("X");
    expect(document.body.innerHTML).toBe("<p>a</p><b>done</b><p>z</p>");
    expect(fe).toHaveBeenCalledOnce();
    // the reveal record lists what the swap inserted
    expect([...(globalThis as any)._$HY.v.X]).toEqual([document.querySelector("b")]);
  });

  test("a nested swap keeps every node list that held its range current", () => {
    document.body.innerHTML =
      '<!--?start name="O"--><i>o</i><!--?end name="O"-->' +
      '<template id="O" for="O"><b>outer</b><!--?start name="I"-->' +
      '<i>wait</i><!--?end name="I"--><u>tail</u></template>' +
      '<template id="I" for="I"><b>inner</b></template>';
    boot();
    const hy = (globalThis as any)._$HY;
    (globalThis as any).$df("O");
    const outer = hy.v.O;
    hy.hs = { S: [...outer] };
    (globalThis as any).$df("I");
    const names = (l: Node[]) => l.map(n => n.textContent);
    expect(names(outer)).toEqual(["outer", "inner", "tail"]);
    expect(names(hy.hs.S)).toEqual(["outer", "inner", "tail"]);
    expect(outer.every((n: Node) => n.isConnected)).toBe(true);
  });

  test("a rejected fragment's record lists the server's outcome", () => {
    document.body.innerHTML =
      '<!--?start name="X"--><i>wait</i><!--?end name="X"-->' +
      '<template id="X" for="X" e><p>failed</p></template>';
    boot();
    (globalThis as any).$df("X");
    const record = (globalThis as any)._$HY.v.X;
    expect([...record]).toEqual([document.querySelector("p")]);
  });

  test("a range nested in the fallback does not close the outer one", () => {
    document.body.innerHTML =
      '<!--?start name="A"--><i>a</i>' +
      '<!--?start name="B"--><i>b</i><!--?end name="B"-->' +
      '<u>tail</u><!--?end name="A"--><p>z</p>' +
      '<template id="A" for="A"><b>done</b></template>';
    boot();
    (globalThis as any).$df("A");
    expect(document.body.innerHTML).toBe("<b>done</b><p>z</p>");
  });

  // What a parser with processing instructions leaves: every marker comment
  // under `root` (template contents included) as a node of type 7. Returns
  // the start markers by name.
  function native(root: ParentNode, out: Record<string, ProcessingInstruction> = {}) {
    const walk = document.createTreeWalker(root, 128 | 1);
    const comments: Comment[] = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 8) comments.push(n as Comment);
      else if ((n as Element).localName === "template")
        native((n as HTMLTemplateElement).content, out);
    }
    for (const c of comments) {
      const m = /^\?(start|end) name="([^"]+)"$/.exec(c.data);
      if (!m) continue;
      const pi = document.createProcessingInstruction(m[1], `name="${m[2]}"`);
      c.replaceWith(pi);
      if (m[1] === "start") out[m[2]] = pi;
    }
    return out;
  }

  test("native markers: loading the runtime renames each start, $df swaps the range", () => {
    document.body.innerHTML =
      '<p>a</p><!--?start name="X"--><i>wait</i><!--?end name="X"--><p>z</p>' +
      '<template id="X" for="X"><b>done</b></template>';
    const start = native(document.body).X;
    const fe = boot();
    // no longer named: a `<template for="X">` parsed from here on has no target
    expect(start.isConnected).toBe(true);
    expect(start.data).toBe('n="X"');
    expect((globalThis as any).$dpm.X).toBe(start);
    (globalThis as any).$df("X");
    expect(document.body.innerHTML).toBe("<p>a</p><b>done</b><p>z</p>");
    expect(fe).toHaveBeenCalledWith("X", document.body);
    // the reveal record lists what the swap inserted
    expect([...(globalThis as any)._$HY.v.X]).toEqual([document.querySelector("b")]);
    // and the swapped range's marker is no longer listed
    expect("X" in (globalThis as any).$dpm).toBe(false);
  });

  test("a nested range is renamed and listed before its content joins the document", () => {
    document.body.innerHTML =
      '<!--?start name="A"--><i>wait</i><!--?end name="A"-->' +
      '<template id="A" for="A"><section><!--?start name="B"--><i>inner</i><!--?end name="B"--></section></template>' +
      '<template id="B" for="B"><b>deep</b></template>';
    const inner = native(document.body).B;
    boot();
    // inert template content is not the document's: still a named marker
    expect(inner.data).toBe('name="B"');
    let named = true;
    (globalThis as any)._$HY.fe = () => (named = inner.data === 'name="B"');
    (globalThis as any).$df("A");
    expect(named).toBe(false);
    expect(inner.isConnected).toBe(true);
    (globalThis as any).$df("B");
    expect(document.querySelector("section")!.innerHTML).toBe("<b>deep</b>");
  });

  test("a second pass over a renamed marker lists it again", () => {
    document.body.innerHTML = '<!--?start name="R"--><i>wait</i><!--?end name="R"-->';
    const start = native(document.body).R;
    boot();
    delete (globalThis as any).$dpm.R;
    (globalThis as any).$dpi(document);
    expect((globalThis as any).$dpm.R).toBe(start);
    expect(start.data).toBe('n="R"');
  });

  test("a collapsed fallback leaves its parking template, nested ranges listed", () => {
    document.body.innerHTML =
      '<!--?start name="C"--><template p><section><!--?start name="D"--><i>inner</i><!--?end name="D"--></section></template><!--?end name="C"-->';
    native(document.body);
    boot();
    expect((globalThis as any).$dfl("C")).toBe(1);
    const section = document.querySelector("body > section")!;
    expect(document.querySelector("template")).toBe(null);
    expect((section.nextSibling as ProcessingInstruction).target).toBe("end");
    expect((globalThis as any).$dpm.D.parentNode).toBe(section);
    expect((globalThis as any).$dpm.D.data).toBe('n="D"');
  });

  test("a shown fallback drops the patch that shows it with scripts off", () => {
    document.body.innerHTML =
      '<!--?start name="C"--><template p><i>wait</i></template><!--?end name="C"-->' +
      '<template for="C"><!--?start name="C"--><i>wait</i><!--?end name="C"--></template>' +
      '<template id="C" for="C"><b>done</b></template>';
    boot();
    (globalThis as any).$dfl("C");
    expect(document.querySelectorAll("i").length).toBe(1);
    // the content template (it has an id) stays for its swap
    expect([...document.querySelectorAll("template")].map(t => t.id)).toEqual(["C"]);
    (globalThis as any).$df("C");
    expect(document.body.innerHTML).toBe("<b>done</b>");
  });

  test("a later call for a shown fallback drops a patch written since", () => {
    document.body.innerHTML =
      '<!--?start name="C"--><template p><i>wait</i></template><!--?end name="C"-->';
    boot();
    const shown = vi.fn();
    (globalThis as any)._$HY.fl = { C: shown };
    (globalThis as any).$dfl("C");
    document.body.insertAdjacentHTML(
      "beforeend",
      '<template for="C"><!--?start name="C"--><i>wait</i><!--?end name="C"--></template>'
    );
    (globalThis as any).$dfl("C");
    expect(document.querySelector("template[for]")).toBe(null);
    expect(document.querySelectorAll("i").length).toBe(1);
    expect(shown).toHaveBeenCalledOnce();
  });

  test("a comment that is no range's marker stays", () => {
    document.body.innerHTML =
      "<p>keep<!--?end-->this<!--?start q--></p>" +
      '<!--?start name="X"--><i>wait</i><!--?end name="X"-->' +
      '<template id="X" for="X"><b>done</b></template>';
    boot();
    (globalThis as any).$df("X");
    expect(document.body.innerHTML).toBe("<p>keep<!--?end-->this<!--?start q--></p><b>done</b>");
  });

  test("text that reads like an end marker does not close a range", () => {
    document.body.innerHTML =
      '<!--?start name="X"-->?end name="X"<i>wait</i><!--?end name="X"--><p>z</p>' +
      '<template id="X" for="X"><b>done</b></template>';
    boot();
    (globalThis as any).$df("X");
    expect(document.body.innerHTML).toBe("<b>done</b><p>z</p>");
  });

  test("the runtime's own pass runs ahead of a task in its script", () => {
    document.body.innerHTML =
      '<template id="X" e></template><p>a</p><!--?start name="X"--><i>wait</i><!--?end name="X"-->';
    (globalThis as any)._$HY = { fe() {} };
    new Function(SCRIPT + ';$df("X")')();
    expect(document.body.innerHTML).toBe("<p>a</p>");
  });

  test("a placeholder that left the document is no longer found", () => {
    document.body.innerHTML =
      '<!--?start name="X"--><i>wait</i><!--?end name="X"-->' +
      '<template id="X" for="X"><b>done</b></template>';
    boot();
    (globalThis as any).$dpm.X.remove();
    expect((globalThis as any).$df("X")).toBe(0);
    expect((globalThis as any)._$HY.dq).toEqual({ X: 1 });
  });

  test("a shown fallback calls the client's hook for its id", () => {
    document.body.innerHTML =
      '<!--?start name="C"--><template p><i>wait</i></template><!--?end name="C"-->';
    boot();
    const shown = vi.fn(() => expect(document.querySelector("body > i")).not.toBe(null));
    (globalThis as any)._$HY.fl = { C: shown };
    (globalThis as any).$dfl("C");
    expect(shown).toHaveBeenCalledOnce();
  });

  test("patched natively all the same: $df records the reveal", () => {
    document.body.innerHTML = "<p>a</p><b>done</b><p>z</p>";
    const fe = boot();
    (globalThis as any).$df("X");
    expect(document.body.innerHTML).toBe("<p>a</p><b>done</b><p>z</p>");
    expect(fe).toHaveBeenCalledWith("X", undefined);
    // idempotent
    (globalThis as any).$df("X");
    expect(fe).toHaveBeenCalledOnce();
  });

  test("a `pl-*` placeholder (frame markup, older documents) still swaps", () => {
    document.body.innerHTML =
      '<template id="pl-Y"></template><i>wait</i><!--pl-Y--><template id="Y"><b>ok</b></template>';
    boot();
    (globalThis as any).$df("Y");
    expect(document.body.innerHTML).toBe("<b>ok</b>");
  });

  const SVG = "http://www.w3.org/2000/svg";

  test("SVG range: content is reparsed into the SVG namespace", () => {
    document.body.innerHTML =
      '<svg id="r"><!--?start name="SR"--><text>w</text><!--?end name="SR"--></svg>' +
      '<template id="SR" for="SR"><circle r="2"></circle></template>';
    boot();
    (globalThis as any).$df("SR");
    const kids = [...document.getElementById("r")!.children];
    expect(kids.map(k => k.localName)).toEqual(["circle"]);
    expect(kids[0].namespaceURI).toBe(SVG);
  });

  test("SVG range: a collapsed fallback is its parking element's children", () => {
    // Inside <svg> `<template>` is a foreign element: no `content`.
    document.body.innerHTML =
      '<svg id="cr"><!--?start name="CR"--><template p><desc>wait</desc></template><!--?end name="CR"--></svg>';
    boot();
    (globalThis as any).$dfl("CR");
    const kids = [...document.getElementById("cr")!.children];
    expect(kids.map(k => k.localName)).toEqual(["desc"]);
    expect(kids[0].namespaceURI).toBe(SVG);
  });
  const MATH = "http://www.w3.org/1998/Math/MathML";

  test("SVG placeholder: content is reparsed into the SVG namespace", () => {
    document.body.innerHTML =
      '<svg id="s"><template id="pl-S"></template><!--pl-S--></svg>' +
      '<template id="S"><circle r="2"></circle><text>hi</text></template>';
    boot();
    (globalThis as any).$df("S");
    const kids = [...document.getElementById("s")!.children];
    expect(kids.map(k => k.localName)).toEqual(["circle", "text"]);
    expect(kids.every(k => k.namespaceURI === SVG)).toBe(true);
  });

  test("SVG placeholder: where Trusted Types block the reparse, the content still goes in", () => {
    document.body.innerHTML =
      '<svg id="t"><template id="pl-T"></template><!--pl-T--></svg>' +
      '<template id="T"><circle r="2"></circle></template>';
    const fe = boot();
    const create = document.createElementNS;
    document.createElementNS = function (this: Document, ns: string, name: string) {
      const el = create.call(this, ns, name);
      Object.defineProperty(el, "innerHTML", {
        set() {
          throw new TypeError("This document requires 'TrustedHTML' assignment.");
        }
      });
      return el;
    } as typeof document.createElementNS;
    try {
      expect((globalThis as any).$df("T")).toBe(1);
    } finally {
      document.createElementNS = create;
    }
    expect([...document.getElementById("t")!.children].map(k => k.localName)).toEqual(["circle"]);
    expect(fe).toHaveBeenCalledWith("T", document.getElementById("t"));
  });

  test("SVG placeholder: an <image> the HTML parser read as <img> is an SVG image", () => {
    document.body.innerHTML =
      '<svg id="i"><template id="pl-I"></template><!--pl-I--></svg>' +
      '<template id="I"><image href="a.png" width="3"></image>' +
      '<foreignObject><img src="b.png"></foreignObject></template>';
    boot();
    (globalThis as any).$df("I");
    const [image, foreign] = [...document.getElementById("i")!.children];
    expect(image.localName).toBe("image");
    expect(image.namespaceURI).toBe(SVG);
    expect(image.getAttribute("href")).toBe("a.png");
    // HTML content of the fragment keeps its <img>
    const img = foreign.firstElementChild!;
    expect(img.localName).toBe("img");
    expect(img.namespaceURI).toBe("http://www.w3.org/1999/xhtml");
  });

  test("SVG placeholder: a collapsed fallback is the placeholder's children", () => {
    // Inside <svg> `<template>` is a foreign element: no `content`.
    document.body.innerHTML =
      '<svg id="c"><template id="pl-V"><desc>wait</desc></template><!--pl-V--></svg>';
    boot();
    (globalThis as any).$dfl("V");
    const shown = document.getElementById("pl-V")!.nextSibling as Element;
    expect(shown.localName).toBe("desc");
    expect(shown.namespaceURI).toBe(SVG);
  });

  test("MathML placeholder: content is reparsed into the MathML namespace", () => {
    document.body.innerHTML =
      '<math id="m"><template id="pl-M"></template><!--pl-M--></math>' +
      '<template id="M"><mi>x</mi><mo>+</mo></template>';
    boot();
    (globalThis as any).$df("M");
    const kids = [...document.getElementById("m")!.children];
    expect(kids.map(k => k.localName)).toEqual(["mi", "mo"]);
    expect(kids.every(k => k.namespaceURI === MATH)).toBe(true);
  });

  test("foreignObject placeholder keeps HTML content", () => {
    document.body.innerHTML =
      '<svg><foreignObject id="f"><template id="pl-F"></template><!--pl-F--></foreignObject></svg>' +
      '<template id="F"><div>ok</div></template>';
    boot();
    (globalThis as any).$df("F");
    const d = document.getElementById("f")!.firstElementChild!;
    expect(d.namespaceURI).toBe("http://www.w3.org/1999/xhtml");
  });
});
