import { describe, it, expect } from "vitest";
import {
  analyzeUiCursorContext,
  analyzeUiHoverTarget,
  skipTemplateExpr,
} from "../src/ui/context.js";

const D = "${";

/** Inserta el cursor como `|` en el sample y devuelve {inner, offset}. */
function cur(sample: string): { inner: string; offset: number } {
  const offset = sample.indexOf("|");
  if (offset === -1) throw new Error("sample sin cursor |");
  return { inner: sample.slice(0, offset) + sample.slice(offset + 1), offset };
}

function ctxOf(sample: string) {
  const { inner, offset } = cur(sample);
  return analyzeUiCursorContext(inner, offset);
}

describe("skipTemplateExpr", () => {
  it("skips simple expressions", () => {
    const s = "${x}rest";
    expect(skipTemplateExpr(s, 0)).toBe(4);
  });

  it("skips nested braces, strings and template literals", () => {
    const s = '${() => ({ a: `t${1}` })}rest';
    expect(skipTemplateExpr(s, 0)).toBe(s.indexOf("rest"));
  });

  it("handles unclosed input by returning length", () => {
    const s = "${abc";
    expect(skipTemplateExpr(s, 0)).toBe(s.length);
  });
});

describe("analyzeUiCursorContext — tags", () => {
  it("tag-name after <", () => {
    const ctx = ctxOf(`<te|`);
    expect(ctx.kind).toBe("tag-name");
    if (ctx.kind === "tag-name") expect(ctx.prefix).toBe("te");
  });

  it("tag-name at empty <", () => {
    const ctx = ctxOf(`<|`);
    expect(ctx.kind).toBe("tag-name");
    if (ctx.kind === "tag-name") expect(ctx.prefix).toBe("");
  });

  it("close-tag after </", () => {
    const ctx = ctxOf(`<column><text>x</text></col|`);
    expect(ctx.kind).toBe("close-tag");
    if (ctx.kind === "close-tag") {
      expect(ctx.prefix).toBe("col");
      expect(ctx.expectedTag).toBe("column");
    }
  });

  it("js-expr inside ${}", () => {
    const ctx = ctxOf(`<text>${D}count.|value}</text>`);
    expect(ctx.kind).toBe("js-expr");
  });

  it("text in plain content position", () => {
    const ctx = ctxOf(`<text>hola |mundo</text>`);
    expect(ctx.kind).toBe("text");
  });
});

describe("analyzeUiCursorContext — events", () => {
  it("event-name after @ inside a tag", () => {
    const ctx = ctxOf(`<button @pr|`);
    expect(ctx.kind).toBe("event-name");
    if (ctx.kind === "event-name") {
      expect(ctx.tagName).toBe("button");
      expect(ctx.prefix).toBe("pr");
    }
  });

  it("event-modifier after the dot", () => {
    const ctx = ctxOf(`<scroll-view @scroll.wor|`);
    expect(ctx.kind).toBe("event-modifier");
    if (ctx.kind === "event-modifier") {
      expect(ctx.eventName).toBe("scroll");
      expect(ctx.prefix).toBe("wor");
    }
  });
});

describe("analyzeUiCursorContext — props", () => {
  it("attr-name inside a tag", () => {
    const ctx = ctxOf(`<text-input place|`);
    expect(ctx.kind).toBe("attr-name");
    if (ctx.kind === "attr-name") {
      expect(ctx.tagName).toBe("text-input");
      expect(ctx.prefix).toBe("place");
    }
  });

  it("attr-value-string inside quotes", () => {
    const ctx = ctxOf(`<text-input keyboard="em|" />`);
    expect(ctx.kind).toBe("attr-value-string");
    if (ctx.kind === "attr-value-string") {
      expect(ctx.attrName).toBe("keyboard");
      expect(ctx.prefix).toBe("em");
    }
  });

  it("existingAttrs excludes already-written attrs", () => {
    const ctx = ctxOf(`<text as="h1" |`);
    expect(ctx.kind).toBe("attr-name");
    if (ctx.kind === "attr-name") {
      expect(ctx.existingAttrs.has("as")).toBe(true);
    }
  });
});

describe("analyzeUiCursorContext — styles", () => {
  it("style-key inside style object", () => {
    const ctx = ctxOf(`<column style=${D}{ ga|`);
    expect(ctx.kind).toBe("style-key");
    if (ctx.kind === "style-key") expect(ctx.prefix).toBe("ga");
  });

  it("style-value after colon", () => {
    const ctx = ctxOf(`<column style=${D}{ justifyContent: "ce|`);
    expect(ctx.kind).toBe("style-value");
    if (ctx.kind === "style-value") {
      expect(ctx.styleKey).toBe("justifyContent");
      expect(ctx.prefix).toBe("ce");
    }
  });

  it("state-style-state inside stateStyle", () => {
    const ctx = ctxOf(`<button stateStyle=${D}{ pre|`);
    expect(ctx.kind).toBe("state-style-state");
    if (ctx.kind === "state-style-state") expect(ctx.prefix).toBe("pre");
  });

  it("state-style-key nested inside a state", () => {
    const ctx = ctxOf(`<button stateStyle=${D}{ pressed: { back|`);
    expect(ctx.kind).toBe("state-style-key");
    if (ctx.kind === "state-style-key") {
      expect(ctx.stateName).toBe("pressed");
      expect(ctx.prefix).toBe("back");
    }
  });
});

describe("analyzeUiHoverTarget", () => {
  function hoverAt(sample: string, needle: string) {
    const { inner } = cur(sample.replace(needle, `|${needle}`));
    return analyzeUiHoverTarget(inner, sample.indexOf(needle));
  }

  it("tag name", () => {
    const inner = `<column><text>x</text></column>`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("text"));
    expect(t?.kind).toBe("tag");
    if (t?.kind === "tag") expect(t.name).toBe("text");
  });

  it("event name", () => {
    const inner = `<button @press=${D}h}><text>x</text></button>`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("press") + 1);
    expect(t?.kind).toBe("event");
    if (t?.kind === "event") expect(t.name).toBe("press");
  });

  it("worklet modifier", () => {
    const inner = `<scroll-view @scroll.worklet=${D}h}></scroll-view>`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("worklet") + 2);
    expect(t?.kind).toBe("modifier");
    if (t?.kind === "modifier") expect(t.name).toBe("worklet");
  });

  it("prop name", () => {
    const inner = `<text-input placeholder="n" />`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("placeholder") + 2);
    expect(t?.kind).toBe("prop");
    if (t?.kind === "prop") expect(t.name).toBe("placeholder");
  });

  it("style key", () => {
    const inner = `<column style=${D}{ gap: 4 }}></column>`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("gap") + 1);
    expect(t?.kind).toBe("style-key");
    if (t?.kind === "style-key") expect(t.name).toBe("gap");
  });

  it("null on plain text", () => {
    const inner = `<text>hola mundo</text>`;
    const t = analyzeUiHoverTarget(inner, inner.indexOf("mundo") + 1);
    expect(t).toBeNull();
  });
});
