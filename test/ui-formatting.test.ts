import { describe, it, expect } from "vitest";
import { formatTemplateInner } from "../src/formatting/printer.js";
import { findTemplateRegions } from "../src/template/detector.js";

const D = "${";

describe("ui`` formatting", () => {
  it("formats nested IR nodes with indentation", () => {
    const inner = `<column style=${D}{ gap: 12 }}><text>Hola</text><button @press=${D}inc}><text>+</text></button></column>`;
    const out = formatTemplateInner(inner, 0, "  ");
    expect(out).toContain("\n");
    const textLine = out.split("\n").find((l) => l.includes("<text>Hola"));
    const buttonLine = out.split("\n").find((l) => l.includes("<button"));
    expect(textLine!.indexOf("<")).toBeGreaterThan(buttonLine === undefined ? -1 : 0);
  });

  it("keeps self-closing leaf nodes", () => {
    const inner = `<column><text-input placeholder="n" /><image src="a.png" /></column>`;
    const out = formatTemplateInner(inner, 0, "  ");
    expect(out).toContain("<text-input placeholder=\"n\" />");
    expect(out).toContain("<image src=\"a.png\" />");
  });

  it("formats the regions detected for ui tags end-to-end", () => {
    const text = `const t = ui\`<column><text>x</text></column>\`;`;
    const regions = findTemplateRegions(text);
    expect(regions).toHaveLength(1);
    const out = formatTemplateInner(regions[0].inner, regions[0].baseIndent, "  ");
    expect(out).toContain("<column>");
    expect(out).toContain("</column>");
  });
});
