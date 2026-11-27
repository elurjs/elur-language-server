/**
 * hover.ts — Rich Markdown hover documentation for `ui`` ` templates.
 */

import { MarkupKind, type Hover, type Position } from "vscode-languageserver/node";
import type { UiHoverTarget } from "./context.js";
import {
  STATE_STYLE_NAME_SET,
  UI_ELEMENTS,
  UI_EVENTS,
  UI_MODIFIER_HELP,
  UI_PROPS,
  UI_STYLE_KEYS,
  describeExpectedStyleValue,
  formatCapabilityMarkdown,
  type UiNodeType,
} from "./schema.js";

export function buildUiHover(
  target: UiHoverTarget,
  regionStartOffset: number,
  positionAt: (offset: number) => Position,
): Hover | null {
  const range = {
    start: positionAt(regionStartOffset + target.start),
    end: positionAt(regionStartOffset + target.end),
  };

  switch (target.kind) {
    case "tag": {
      const spec = UI_ELEMENTS[target.name as UiNodeType];
      if (!spec) return null;
      const md = [
        `**\`<${spec.name}>\`** — *Elur Universal IR Primitive*`,
        "",
        spec.summary,
        "",
        `| Web | Android | Linux | Windows |`,
        `| --- | --- | --- | --- |`,
        `| ${spec.platforms.web} | ${spec.platforms.android} | ${spec.platforms.linux} | ${spec.platforms.windows} |`,
      ].join("\n");
      return { contents: { kind: MarkupKind.Markdown, value: md }, range };
    }

    case "event": {
      const spec = UI_EVENTS[target.name];
      if (!spec) return null;
      const md = [
        `**\`@${spec.name}\`** — *Elur Universal Event* (\`${spec.defaultClass}\`)`,
        "",
        spec.description,
        "",
        "```ts",
        `EventEnvelope<"${spec.name}">["data"]: ${spec.payload}`,
        "```",
        "",
        formatCapabilityMarkdown(spec.capability),
      ].join("\n");
      return { contents: { kind: MarkupKind.Markdown, value: md }, range };
    }

    case "modifier": {
      const help = UI_MODIFIER_HELP[target.name];
      if (!help) return null;
      const md = `**\`.${target.name}\`** — *UI-thread Worklet Modifier*\n\n${help}`;
      return { contents: { kind: MarkupKind.Markdown, value: md }, range };
    }

    case "prop": {
      const spec = UI_PROPS[target.name];
      if (!spec) return null;
      const badge =
        spec.category === "semantics"
          ? "Semantics v3 (`update-semantics`)"
          : spec.category === "directive"
            ? "Authoring Directive"
            : `IR Prop${spec.elements ? ` (\`<${spec.elements.join(">, <")}>\`)` : ""}`;
      const parts = [
        `**\`${spec.name}\`** — *${badge}*`,
        "",
        spec.description,
      ];
      if (spec.enumValues && spec.enumValues.length > 0) {
        parts.push("", `Values: ${spec.enumValues.map((v) => `\`"${v}"\``).join(" · ")}`);
      }
      if (spec.capability) {
        parts.push("", formatCapabilityMarkdown(spec.capability));
      }
      return { contents: { kind: MarkupKind.Markdown, value: parts.join("\n") }, range };
    }

    case "style-key": {
      const spec = UI_STYLE_KEYS[target.name];
      if (!spec) return null;
      const md = [
        `**\`${spec.name}\`** — *${spec.group}* (\`${spec.route}\`)`,
        "",
        `Type: \`${describeExpectedStyleValue(spec)}\``,
        "",
        spec.description,
        "",
        `Allowed in \`stateStyle\`: ${spec.inStateStyle ? "`yes`" : "`no` (triggers layout)"}`,
      ].join("\n");
      return { contents: { kind: MarkupKind.Markdown, value: md }, range };
    }

    case "state-name": {
      if (!STATE_STYLE_NAME_SET.has(target.name)) return null;
      const md = [
        `**\`${target.name}\`** — *\`stateStyle\` Visual State* (ADR-0131)`,
        "",
        "Applied natively by the host without crossing the JS bridge on interaction.",
        "",
        "Priority (highest → lowest): `disabled` > `pressed` > `focused` > `hovered` > `selected`.",
      ].join("\n");
      return { contents: { kind: MarkupKind.Markdown, value: md }, range };
    }
  }
}
