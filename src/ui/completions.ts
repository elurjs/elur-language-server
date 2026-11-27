/**
 * completions.ts — Context-aware LSP completions for `ui`` ` templates.
 */

import {
  CompletionItemKind,
  InsertTextFormat,
  MarkupKind,
  type CompletionItem,
  type Position,
} from "vscode-languageserver/node";
import type { UiCursorContext } from "./context.js";
import {
  STATE_STYLE_NAMES,
  UI_ELEMENTS,
  UI_ELEMENT_NAMES,
  UI_EVENTS,
  UI_EVENT_NAMES,
  UI_MODIFIERS,
  UI_MODIFIER_HELP,
  UI_PROPS,
  UI_PROP_NAMES,
  UI_STYLE_KEYS,
  UI_STYLE_KEY_NAMES,
  describeExpectedStyleValue,
  formatCapabilityMarkdown,
  type UiNodeType,
  type UiPropSpec,
  type UiStyleKeySpec,
} from "./schema.js";

function makeRange(
  regionStartOffset: number,
  start: number,
  end: number,
  positionAt: (offset: number) => Position,
) {
  return {
    start: positionAt(regionStartOffset + start),
    end: positionAt(regionStartOffset + end),
  };
}

function propInsertSnippet(spec: UiPropSpec, hasEqualsAfter: boolean): { text: string; isSnippet: boolean } {
  if (hasEqualsAfter) {
    return { text: spec.name, isSnippet: false };
  }
  switch (spec.valueKind) {
    case "style":
      return { text: `${spec.name}=\${{ $1 }}`, isSnippet: true };
    case "stateStyle":
      return {
        text: `${spec.name}=\${{ \${1|pressed,hovered,focused,selected,disabled|}: { $2 } }}`,
        isSnippet: true,
      };
    case "string":
      return { text: `${spec.name}="$1"`, isSnippet: true };
    case "enum":
      if (spec.strictEnum && spec.enumValues && spec.enumValues.length > 0 && spec.enumValues.length <= 10) {
        return {
          text: `${spec.name}="\${1|${spec.enumValues.join(",")}|}"`,
          isSnippet: true,
        };
      }
      return { text: `${spec.name}="$1"`, isSnippet: true };
    case "boolean":
      return { text: `${spec.name}=\${\${1:true}}`, isSnippet: true };
    case "number":
    case "expr":
      return { text: `${spec.name}=\${$1}`, isSnippet: true };
  }
}

function tagInsertSnippet(tag: UiNodeType, hasClosingAngle: boolean): { text: string; isSnippet: boolean } {
  if (hasClosingAngle) {
    return { text: tag, isSnippet: false };
  }
  const spec = UI_ELEMENTS[tag];
  if (tag === "image") {
    return { text: `image src="$1" label="$2" />`, isSnippet: true };
  }
  if (tag === "text-input") {
    return { text: `text-input placeholder="$1" />`, isSnippet: true };
  }
  if (spec.selfClosePreferred) {
    return { text: `${tag} $1/>`, isSnippet: true };
  }
  return { text: `${tag}>$0</${tag}>`, isSnippet: true };
}

function styleKeyInsertSnippet(spec: UiStyleKeySpec, hasColonAfter: boolean): { text: string; isSnippet: boolean } {
  if (hasColonAfter) {
    return { text: spec.name, isSnippet: false };
  }
  if (spec.valueKind === "enum" && spec.enumValues && spec.enumValues.length <= 10) {
    return {
      text: `${spec.name}: "\${1|${spec.enumValues.join(",")}|}"`,
      isSnippet: true,
    };
  }
  if (spec.valueKind === "string") {
    return { text: `${spec.name}: "$1"`, isSnippet: true };
  }
  return { text: `${spec.name}: $1`, isSnippet: true };
}

export function buildUiCompletions(
  ctx: UiCursorContext,
  regionStartOffset: number,
  positionAt: (offset: number) => Position,
): CompletionItem[] | null {
  switch (ctx.kind) {
    case "js-expr":
    case "text":
      return null;

    case "tag-name": {
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);
      return UI_ELEMENT_NAMES
        .filter((name) => name.startsWith(p))
        .map((name, idx) => {
          const spec = UI_ELEMENTS[name];
          const ins = tagInsertSnippet(name, ctx.hasClosingAngle);
          const doc = [
            `**\`<${name}>\`** — ${spec.summary}`,
            "",
            `| Web | Android | Linux | Windows |`,
            `| --- | --- | --- | --- |`,
            `| ${spec.platforms.web} | ${spec.platforms.android} | ${spec.platforms.linux} | ${spec.platforms.windows} |`,
          ].join("\n");
          return {
            label: name,
            kind: CompletionItemKind.Class,
            filterText: name,
            sortText: `0_${String(idx).padStart(2, "0")}_${name}`,
            detail: "Elur Universal IR primitive",
            documentation: { kind: MarkupKind.Markdown, value: doc },
            insertTextFormat: ins.isSnippet ? InsertTextFormat.Snippet : InsertTextFormat.PlainText,
            textEdit: { range, newText: ins.text },
          };
        });
    }

    case "close-tag": {
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);
      const candidates = [...UI_ELEMENT_NAMES];
      if (ctx.expectedTag && !candidates.includes(ctx.expectedTag as UiNodeType)) {
        candidates.unshift(ctx.expectedTag as UiNodeType);
      }
      return candidates
        .filter((name) => name.toLowerCase().startsWith(p))
        .map((name) => {
          const isExpected = name === ctx.expectedTag;
          const newText = ctx.hasClosingAngle ? name : `${name}>`;
          return {
            label: `/${name}`,
            kind: CompletionItemKind.Class,
            filterText: name,
            sortText: isExpected ? `0_${name}` : `1_${name}`,
            preselect: isExpected,
            detail: isExpected ? `Close <${name}>` : "Elur Universal closing tag",
            insertTextFormat: InsertTextFormat.PlainText,
            textEdit: { range, newText },
          };
        });
    }

    case "event-name": {
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);
      return UI_EVENT_NAMES
        .filter((ev) => ev.toLowerCase().startsWith(p))
        .map((ev) => {
          const spec = UI_EVENTS[ev];
          const newText = ctx.hasEqualsAfter ? `@${ev}` : `@${ev}=\${$1}`;
          const doc = [
            `**\`@${ev}\`** (\`${spec.defaultClass}\`)`,
            "",
            spec.description,
            "",
            `Payload \`e.data\`: \`${spec.payload}\``,
            "",
            formatCapabilityMarkdown(spec.capability),
          ].join("\n");
          return {
            label: `@${ev}`,
            kind: CompletionItemKind.Event,
            filterText: `@${ev}`,
            sortText: `0_${ev}`,
            detail: `Elur ui event (${spec.defaultClass})`,
            documentation: { kind: MarkupKind.Markdown, value: doc },
            insertTextFormat: ctx.hasEqualsAfter ? InsertTextFormat.PlainText : InsertTextFormat.Snippet,
            textEdit: { range, newText },
          };
        });
    }

    case "event-modifier": {
      const p = ctx.prefix.toLowerCase();
      const used = new Set(ctx.usedModifiers.map((m) => m.toLowerCase()));
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);
      return UI_MODIFIERS
        .filter((mod) => !used.has(mod) && mod.startsWith(p))
        .map((mod) => ({
          label: `.${mod}`,
          kind: CompletionItemKind.EnumMember,
          filterText: mod,
          detail: "Elur UI-thread worklet modifier",
          documentation: { kind: MarkupKind.Markdown, value: UI_MODIFIER_HELP[mod] },
          insertTextFormat: InsertTextFormat.PlainText,
          textEdit: { range, newText: mod },
        }));
    }

    case "attr-name": {
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);
      const items: CompletionItem[] = [];
      const tag = ctx.tagName as UiNodeType;

      for (const name of UI_PROP_NAMES) {
        if (ctx.existingAttrs.has(name) && name !== ctx.prefix) continue;
        if (!name.toLowerCase().startsWith(p)) continue;

        const spec = UI_PROPS[name];
        if (spec.elements && !spec.elements.includes(tag)) {
          continue;
        }

        const isElementSpecific = Boolean(spec.elements);
        const sortTier = isElementSpecific ? "0" : spec.category === "semantics" ? "1" : "2";
        const detail = isElementSpecific
          ? `<${ctx.tagName}> prop`
          : spec.category === "semantics"
            ? "Elur semantics (a11y)"
            : "Elur ui directive";
        const ins = propInsertSnippet(spec, ctx.hasEqualsAfter);
        const docParts = [`**\`${name}\`** — ${spec.description}`];
        if (spec.capability) {
          docParts.push("", formatCapabilityMarkdown(spec.capability));
        }

        items.push({
          label: name,
          kind: spec.category === "directive" ? CompletionItemKind.Keyword : CompletionItemKind.Property,
          filterText: name,
          sortText: `${sortTier}_${name}`,
          detail,
          documentation: { kind: MarkupKind.Markdown, value: docParts.join("\n") },
          insertTextFormat: ins.isSnippet ? InsertTextFormat.Snippet : InsertTextFormat.PlainText,
          textEdit: { range, newText: ins.text },
        });
      }

      // Include `@event` bindings when prefix is empty or starts with `@`
      if (p === "") {
        for (const ev of UI_EVENT_NAMES) {
          if (ctx.existingAttrs.has(`@${ev}`)) continue;
          const spec = UI_EVENTS[ev];
          items.push({
            label: `@${ev}`,
            kind: CompletionItemKind.Event,
            filterText: `@${ev}`,
            sortText: `3_${ev}`,
            detail: `Elur ui event (${spec.defaultClass})`,
            documentation: {
              kind: MarkupKind.Markdown,
              value: `**\`@${ev}\`** — ${spec.description}\n\nPayload: \`${spec.payload}\``,
            },
            insertTextFormat: InsertTextFormat.Snippet,
            textEdit: { range, newText: `@${ev}=\${$1}` },
          });
        }
      }

      return items;
    }

    case "attr-value-string": {
      const spec = UI_PROPS[ctx.attrName];
      if (!spec) return null;
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);

      const values = spec.enumValues
        ? [...spec.enumValues]
        : spec.valueKind === "boolean"
          ? ["true", "false"]
          : [];
      if (values.length === 0) return null;

      return values
        .filter((v) => v.toLowerCase().startsWith(p))
        .map((v, idx) => ({
          label: v,
          kind: CompletionItemKind.Value,
          filterText: v,
          sortText: `0_${String(idx).padStart(2, "0")}_${v}`,
          detail: `${ctx.attrName} value`,
          insertTextFormat: InsertTextFormat.PlainText,
          textEdit: { range, newText: v },
        }));
    }

    case "style-key":
    case "state-style-key": {
      const onlyStateKeys = ctx.kind === "state-style-key";
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);

      return UI_STYLE_KEY_NAMES
        .filter((key) => {
          const spec = UI_STYLE_KEYS[key];
          if (onlyStateKeys && !spec.inStateStyle) return false;
          if (ctx.existingKeys.has(key) && key !== ctx.prefix) return false;
          return key.toLowerCase().startsWith(p);
        })
        .map((key) => {
          const spec = UI_STYLE_KEYS[key];
          const ins = styleKeyInsertSnippet(spec, ctx.hasColonAfter);
          const doc = [
            `**\`${key}\`** — *${spec.group}* (\`${spec.route}\`)`,
            "",
            `Accepted values: \`${describeExpectedStyleValue(spec)}\``,
            "",
            spec.description,
          ].join("\n");

          return {
            label: key,
            kind: CompletionItemKind.Property,
            filterText: key,
            sortText: `0_${key}`,
            detail: `${spec.group} · ${spec.route}`,
            documentation: { kind: MarkupKind.Markdown, value: doc },
            insertTextFormat: ins.isSnippet ? InsertTextFormat.Snippet : InsertTextFormat.PlainText,
            textEdit: { range, newText: ins.text },
          };
        });
    }

    case "state-style-state": {
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);

      return STATE_STYLE_NAMES
        .filter((st) => (!ctx.existingStates.has(st) || st === ctx.prefix) && st.startsWith(p))
        .map((st, idx) => {
          const newText = ctx.hasColonAfter ? st : `${st}: { $1 }`;
          return {
            label: st,
            kind: CompletionItemKind.EnumMember,
            filterText: st,
            sortText: `0_${idx}_${st}`,
            detail: "stateStyle visual state (ADR-0131)",
            insertTextFormat: ctx.hasColonAfter ? InsertTextFormat.PlainText : InsertTextFormat.Snippet,
            textEdit: { range, newText },
          };
        });
    }

    case "style-value": {
      const spec = UI_STYLE_KEYS[ctx.styleKey];
      if (!spec) return null;
      const p = ctx.prefix.toLowerCase();
      const range = makeRange(regionStartOffset, ctx.replaceStart, ctx.replaceEnd, positionAt);

      let candidates: string[] = [];
      if (spec.valueKind === "enum" && spec.enumValues) {
        candidates = [...spec.enumValues];
      } else if (spec.valueKind === "fontWeight") {
        candidates = ["normal", "bold"];
      } else if (spec.valueKind === "dim-auto") {
        candidates = ["auto", "100%"];
      } else if (spec.valueKind === "dim") {
        candidates = ["100%"];
      }

      if (candidates.length === 0) return null;

      return candidates
        .filter((val) => val.toLowerCase().startsWith(p))
        .map((val, idx) => {
          const newText = ctx.inQuotes ? val : `"${val}"`;
          return {
            label: ctx.inQuotes ? val : `"${val}"`,
            kind: CompletionItemKind.Value,
            filterText: val,
            sortText: `0_${String(idx).padStart(2, "0")}_${val}`,
            detail: `${ctx.styleKey} (${spec.group})`,
            insertTextFormat: InsertTextFormat.PlainText,
            textEdit: { range, newText },
          };
        });
    }
  }
}
