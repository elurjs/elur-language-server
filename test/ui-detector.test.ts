import { describe, it, expect } from "vitest";
import {
  findTemplateRegions,
  getEnclosingTemplateRegion,
  isInsideTaggedTemplate,
} from "../src/template/detector.js";

describe("ui`` template detection", () => {
  it("detects a ui tagged template with tag=ui", () => {
    const text = "const t = ui`<column><text>hola</text></column>`;";
    const regions = findTemplateRegions(text);
    expect(regions).toHaveLength(1);
    expect(regions[0].tag).toBe("ui");
    expect(regions[0].inner.trim()).toBe("<column><text>hola</text></column>");
  });

  it("distinguishes html/raw/ui regions in the same file", () => {
    const text = [
      "const a = html`<div>x</div>`;",
      "const b = raw(`<div>y</div>`);",
      "const c = ui`<column />`;",
    ].join("\n");
    const regions = findTemplateRegions(text);
    expect(regions.map((r) => r.tag)).toEqual(["html", "raw", "ui"]);
  });

  it("detects nested ui`` inside a ${} hole as its own region", () => {
    const text = "const t = ui`<column>${() => cond ? ui`<text>a</text>` : null}</column>`;";
    const regions = findTemplateRegions(text);
    expect(regions.length).toBe(2);
    expect(regions.every((r) => r.tag === "ui")).toBe(true);
  });

  it("does not detect ui in plain strings", () => {
    const text = 'const s = "ui`<column>`";';
    expect(findTemplateRegions(text)).toHaveLength(0);
  });

  it("isInsideTaggedTemplate is true inside ui regions by default tags", () => {
    const text = "const t = ui`<column><text>hola</text></column>`;";
    expect(isInsideTaggedTemplate(text, text.indexOf("hola"))).toBe(true);
  });
});

describe("getEnclosingTemplateRegion", () => {
  it("returns the innermost region when nested", () => {
    const text = "const t = ui`<column>${() => ui`<text>a</text>`}</column>`;";
    const inner = findTemplateRegions(text).sort(
      (a, b) => (a.innerEnd - a.innerStart) - (b.innerEnd - b.innerStart),
    )[0];
    const offset = text.indexOf(">a<") + 1;
    const region = getEnclosingTemplateRegion(text, offset);
    expect(region).not.toBeNull();
    expect(region!.innerStart).toBe(inner.innerStart);
    expect(region!.innerEnd).toBe(inner.innerEnd);
  });

  it("returns null outside any template", () => {
    const text = "const t = ui`<column>x</column>`; const z = 1;";
    expect(getEnclosingTemplateRegion(text, text.indexOf("z = 1"))).toBeNull();
  });

  it("respects the allowedTags filter", () => {
    const text = "const t = ui`<column>x</column>`;";
    const offset = text.indexOf("x</column>");
    expect(getEnclosingTemplateRegion(text, offset, ["html"])).toBeNull();
    expect(getEnclosingTemplateRegion(text, offset, ["ui"])?.tag).toBe("ui");
  });
});
