import { describe, it, expect } from "vitest";
import { analyzeUiHoverTarget } from "../src/ui/context.js";
import { buildUiHover } from "../src/ui/hover.js";
import { Position } from "vscode-languageserver/node";
import type { MarkupContent } from "vscode-languageserver/node";

const D = "${";

function posAt(offset: number): Position {
  return Position.create(0, offset);
}

function hoverText(inner: string, needle: string): string | null {
  const target = analyzeUiHoverTarget(inner, inner.indexOf(needle) + 1);
  if (!target) return null;
  const hover = buildUiHover(target, 0, posAt);
  if (!hover) return null;
  return (hover.contents as MarkupContent).value;
}

describe("buildUiHover", () => {
  it("documents IR tags with the platform matrix", () => {
    const md = hoverText(`<column><text>x</text></column>`, "column");
    expect(md).toContain("<column>");
    expect(md).toContain("Android");
    expect(md).toContain("Yoga");
  });

  it("documents events with payload and class", () => {
    const md = hoverText(`<button @press=${D}h}><text>x</text></button>`, "press");
    expect(md).toContain("@press");
    expect(md).toContain("discrete");
  });

  it("documents the worklet modifier", () => {
    const md = hoverText(`<scroll-view @scroll.worklet=${D}h}></scroll-view>`, "worklet");
    expect(md).toContain("worklet");
    expect(md!.toLowerCase()).toContain("ui");
  });

  it("documents props", () => {
    const md = hoverText(`<text-input placeholder="n" />`, "placeholder");
    expect(md).toContain("placeholder");
  });

  it("documents style keys with type info", () => {
    const md = hoverText(`<column style=${D}{ gap: 4 }}></column>`, "gap");
    expect(md).toContain("gap");
  });

  it("documents stateStyle states with priority", () => {
    const md = hoverText(`<button stateStyle=${D}{ pressed: {} }}><text>x</text></button>`, "pressed");
    expect(md).toContain("pressed");
    expect(md).toContain("disabled");
  });
});
