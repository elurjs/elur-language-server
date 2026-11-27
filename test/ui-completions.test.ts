import { describe, it, expect } from "vitest";
import { analyzeUiCursorContext } from "../src/ui/context.js";
import { buildUiCompletions } from "../src/ui/completions.js";
import { Position } from "vscode-languageserver/node";

const D = "${";

function cur(sample: string): { inner: string; offset: number } {
  const offset = sample.indexOf("|");
  return { inner: sample.slice(0, offset) + sample.slice(offset + 1), offset };
}

function posAt(offset: number): Position {
  return Position.create(0, offset);
}

function completionsFor(sample: string) {
  const { inner, offset } = cur(sample);
  const ctx = analyzeUiCursorContext(inner, offset);
  return buildUiCompletions(ctx, 0, posAt);
}

describe("buildUiCompletions — tags", () => {
  it("offers IR primitives on <", () => {
    const items = completionsFor(`<|`);
    expect(items).not.toBeNull();
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("column");
    expect(labels).toContain("text-input");
    expect(labels).toContain("scroll-view");
    expect(labels).not.toContain("div");
  });

  it("filters by prefix", () => {
    const items = completionsFor(`<tex|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toEqual(["text", "text-input"]);
  });

  it("offers closing tags with the expected one preselected", () => {
    const items = completionsFor(`<column><text>x</text></col|`);
    expect(items).not.toBeNull();
    const col = items!.find((i) => i.label === "/column");
    expect(col).toBeDefined();
    expect(col!.preselect).toBe(true);
  });

  it("expands non-selfclosing tags with close skeleton", () => {
    const items = completionsFor(`<col|`);
    const col = items!.find((i) => i.label === "column");
    expect(col).toBeDefined();
    const edit = (col as { textEdit?: { newText?: string } }).textEdit;
    expect(edit?.newText).toContain("</column>");
  });
});

describe("buildUiCompletions — events", () => {
  it("offers universal events after @", () => {
    const items = completionsFor(`<button @|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("@press");
    expect(labels).toContain("@input");
    expect(labels).not.toContain("@click");
  });

  it("filters events by prefix", () => {
    const items = completionsFor(`<button @pr|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toEqual(["@press"]);
  });

  it("offers .worklet as event modifier", () => {
    const items = completionsFor(`<scroll-view @scroll.|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toEqual([".worklet"]);
  });
});

describe("buildUiCompletions — props", () => {
  it("offers props inside a tag", () => {
    const items = completionsFor(`<text-input |`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("placeholder");
    expect(labels).toContain("keyboard");
    expect(labels).toContain("value");
  });

  it("excludes already-present attrs", () => {
    const items = completionsFor(`<text-input placeholder="x" |`);
    const labels = items!.map((i) => i.label);
    expect(labels).not.toContain("placeholder");
  });

  it("includes @events on empty prefix", () => {
    const items = completionsFor(`<button |`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("@press");
  });

  it("offers enum values inside string attr values", () => {
    const items = completionsFor(`<text-input keyboard="em|" />`);
    const labels = items!.map((i) => i.label);
    expect(labels).toEqual(["email"]);
  });
});

describe("buildUiCompletions — styles", () => {
  it("offers style keys inside style object", () => {
    const items = completionsFor(`<column style=${D}{ |`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("gap");
    expect(labels).toContain("justifyContent");
    expect(labels).toContain("padding");
  });

  it("filters style keys by prefix", () => {
    const items = completionsFor(`<column style=${D}{ just|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toEqual(["justifyContent"]);
  });

  it("offers stateStyle states", () => {
    const items = completionsFor(`<button stateStyle=${D}{ |`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("pressed");
    expect(labels).toContain("disabled");
    expect(labels).not.toContain("hover");
  });

  it("offers style keys inside a state object", () => {
    const items = completionsFor(`<button stateStyle=${D}{ pressed: { back|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("backgroundColor");
  });

  it("offers enum style values", () => {
    const items = completionsFor(`<column style=${D}{ justifyContent: "ce|`);
    const labels = items!.map((i) => i.label);
    expect(labels).toContain("center");
  });

  it("null inside plain js expressions and text", () => {
    expect(completionsFor(`<text>${D}count.|value}</text>`)).toBeNull();
    expect(completionsFor(`<text>hola |mundo</text>`)).toBeNull();
  });
});
