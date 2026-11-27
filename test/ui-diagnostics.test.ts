import { describe, it, expect } from "vitest";
import { scanUiRegionDiagnostics } from "../src/ui/diagnostics.js";
import { scanDiagnostics, maskUiRegions } from "../src/diagnostics/rules.js";
import { findTemplateRegions } from "../src/template/detector.js";

const D = "${";

function scan(inner: string) {
  return scanUiRegionDiagnostics(inner, 0);
}

describe("scanUiRegionDiagnostics — tags", () => {
  it("accepts all 13 IR primitives without diagnostics", () => {
    const inner =
      `<shell><column><row><text>t</text><button><text>b</text></button>` +
      `<image src="x" /><text-input /><switch /><slider />` +
      `<scroll-view></scroll-view><list></list><platform-view module="m" view="v" />` +
      `<canvas /></row></column></shell>`;
    expect(scan(inner)).toEqual([]);
  });

  it("flags html tags with a migration quick-fix", () => {
    const diags = scan(`<div>x</div>`);
    const d = diags.find((x) => x.code === "ui-unknown-tag");
    expect(d).toBeDefined();
    expect(d!.message).toContain("<div>");
    expect(d!.fixes && d!.fixes.length).toBeGreaterThan(0);
  });

  it("flags unknown tags listing valid primitives", () => {
    const diags = scan(`<cosa />`);
    const d = diags.find((x) => x.code === "ui-unknown-tag");
    expect(d).toBeDefined();
    expect(d!.message).toContain("column");
  });

  it("flags mismatched closing tags", () => {
    const diags = scan(`<column><text>x</row></column>`);
    expect(diags.some((d) => d.code === "ui-mismatched-close-tag")).toBe(true);
  });

  it("flags unclosed tags", () => {
    const diags = scan(`<column><text>x</text>`);
    expect(diags.some((d) => d.code === "ui-unclosed-tag")).toBe(true);
  });

  it("accepts self-closing leaf nodes", () => {
    expect(scan(`<image src="a.png" label="x" />`)).toEqual([]);
    expect(scan(`<text-input placeholder="n" />`)).toEqual([]);
    expect(scan(`<switch />`)).toEqual([]);
    expect(scan(`<slider />`)).toEqual([]);
  });
});

describe("scanUiRegionDiagnostics — events", () => {
  it("accepts universal events", () => {
    expect(scan(`<button @press=${D}h}><text>x</text></button>`)).toEqual([]);
    expect(scan(`<scroll-view @scroll=${D}h}></scroll-view>`)).toEqual([]);
    expect(scan(`<text-input @input=${D}h} />`)).toEqual([]);
  });

  it("flags html DOM events with a suggestion", () => {
    const diags = scan(`<button @click=${D}h}><text>x</text></button>`);
    const d = diags.find((x) => x.code === "ui-unknown-event");
    expect(d).toBeDefined();
    expect(d!.message).toContain("@press");
  });

  it("flags unknown events listing the valid set", () => {
    const diags = scan(`<button @presion=${D}h}><text>x</text></button>`);
    const d = diags.find((x) => x.code === "ui-unknown-event");
    expect(d).toBeDefined();
    expect(d!.message).toContain("@press");
  });

  it("accepts the .worklet modifier on continuous events", () => {
    expect(scan(`<scroll-view @scroll.worklet=${D}h}></scroll-view>`)).toEqual([]);
  });

  it("flags non-worklet modifiers", () => {
    const diags = scan(`<scroll-view @scroll.foo=${D}h}></scroll-view>`);
    expect(diags.some((d) => d.code === "ui-invalid-modifier")).toBe(true);
  });
});

describe("scanUiRegionDiagnostics — props", () => {
  it("flags unknown props", () => {
    const diags = scan(`<text propinventado="x">t</text>`);
    expect(diags.some((d) => d.code === "ui-unknown-prop")).toBe(true);
  });

  it("flags invalid enum prop values", () => {
    const diags = scan(`<text-input keyboard="banana" />`);
    const d = diags.find((x) => x.code === "ui-invalid-prop-value");
    expect(d).toBeDefined();
    expect(d!.message).toContain('"email"');
  });

  it("accepts valid enum prop values", () => {
    expect(scan(`<text-input keyboard="email" />`)).toEqual([]);
  });

  it("accepts common props on any element", () => {
    const inner =
      `<text as="h1" label="a" hint="h" dir="ltr">x</text>`;
    expect(scan(inner)).toEqual([]);
  });
});

describe("scanUiRegionDiagnostics — styles", () => {
  it("flags unknown style keys with a suggestion", () => {
    const diags = scan(`<column style=${D}{ gapp: 4 }}></column>`);
    const d = diags.find((x) => x.code === "ui-unknown-style-key");
    expect(d).toBeDefined();
    expect(d!.message).toContain('"gap"');
  });

  it("flags invalid enum style values", () => {
    const diags = scan(`<column style=${D}{ justifyContent: "centro" }}></column>`);
    const d = diags.find((x) => x.code === "ui-invalid-style-value");
    expect(d).toBeDefined();
    expect(d!.message).toContain('"center"');
  });

  it("accepts valid flex styles", () => {
    const inner =
      `<column style=${D}{ gap: 12, justifyContent: "center", alignItems: "flex-start", flexGrow: 1, padding: 20 }}></column>`;
    expect(scan(inner)).toEqual([]);
  });

  it("flags unknown stateStyle states", () => {
    const diags = scan(`<button stateStyle=${D}{ hover2: {} }}><text>x</text></button>`);
    expect(diags.some((d) => d.code === "ui-unknown-state-style-state")).toBe(true);
  });

  it("accepts valid stateStyle states", () => {
    const inner =
      `<button stateStyle=${D}{ pressed: { backgroundColor: "#333" }, disabled: { opacity: 0.5 } }><text>x</text></button>`;
    expect(scan(inner)).toEqual([]);
  });
});

describe("scanUiRegionDiagnostics — holes and offsets", () => {
  it("skips ${} holes as opaque (no false positives inside JS)", () => {
    const inner = `<column>${D}() => items.map(x => x)}</column>`;
    expect(scan(inner)).toEqual([]);
  });

  it("reports absolute offsets when baseOffset is non-zero", () => {
    const base = 100;
    const inner = `<div>x</div>`;
    const diags = scanUiRegionDiagnostics(inner, base);
    expect(diags[0].range.start).toBeGreaterThanOrEqual(base);
  });
});

describe("maskUiRegions — html/ui vocabulary isolation", () => {
  it("html scan does not flag .worklet inside ui regions after masking", () => {
    const text = `const t = ui\`<scroll-view @scroll.worklet=${D}h}></scroll-view>\`;`;
    const regions = findTemplateRegions(text);
    const masked = maskUiRegions(text, regions);
    expect(scanDiagnostics(masked, true)).toEqual([]);
    // Sin enmascarar, las reglas html sí lo marcan:
    expect(scanDiagnostics(text, true).some((d) => d.code === "unknown-modifier")).toBe(true);
  });

  it("masking preserves offsets (1:1 length)", () => {
    const text = `const t = ui\`<column><text>x</text></column>\`; const z = 1;`;
    const regions = findTemplateRegions(text);
    const masked = maskUiRegions(text, regions);
    expect(masked.length).toBe(text.length);
    expect(masked.indexOf("z = 1")).toBe(text.indexOf("z = 1"));
  });

  it("html regions are unaffected by the mask", () => {
    const text = `const a = html\`<button @click.foo=${D}h}>x</button>\`;\nconst b = ui\`<column />\`;`;
    const regions = findTemplateRegions(text);
    const masked = maskUiRegions(text, regions);
    expect(scanDiagnostics(masked, true).some((d) => d.code === "unknown-modifier")).toBe(true);
  });

  it("no-op when there are no ui regions", () => {
    const text = `const a = html\`<div>x</div>\`;`;
    expect(maskUiRegions(text, [])).toBe(text);
  });
});
