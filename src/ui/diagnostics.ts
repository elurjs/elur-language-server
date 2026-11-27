/**
 * diagnostics.ts — Static analysis and quick-fix metadata for `ui`` ` templates.
 */

import { levenshtein } from "../modifiers/suggestions.js";
import { skipTemplateExpr } from "./context.js";
import {
  STATE_STYLE_NAMES,
  STATE_STYLE_NAME_SET,
  UI_DOM_EVENT_ALIASES,
  UI_ELEMENTS,
  UI_ELEMENT_NAMES,
  UI_ELEMENT_SET,
  UI_EVENTS,
  UI_EVENT_NAMES,
  UI_EVENT_SET,
  UI_HTML_TAG_REPLACEMENTS,
  UI_PROPS,
  UI_PROP_ALIASES,
  UI_PROP_NAMES,
  UI_PROP_SET,
  UI_STYLE_KEYS,
  UI_STYLE_KEY_ALIASES,
  UI_STYLE_KEY_NAMES,
  UI_STYLE_KEY_SET,
  validateUiStyleLiteral,
  type UiNodeType,
} from "./schema.js";

export interface UiQuickFixSpec {
  id: string;
  title: string;
  range: { start: number; end: number };
  newText: string;
  preferred?: boolean;
}

export interface UiDiagnostic {
  code: string;
  severity: "warning" | "information";
  message: string;
  range: { start: number; end: number };
  fixes?: UiQuickFixSpec[];
}

function closestMatch(input: string, candidates: readonly string[], maxDist = 2): string | null {
  let best: string | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    if (c.toLowerCase() === input.toLowerCase()) {
      return c;
    }
    const d = levenshtein(input, c);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return bestDist <= maxDist ? best : null;
}

interface OpenTagEntry {
  tagName: string;
  tagStartAbs: number;
  tagEndAbs: number;
  closeAngleAbs: number;
}

const STATE_NAME_ALIASES: Readonly<Record<string, string>> = {
  hover: "hovered",
  active: "pressed",
  press: "pressed",
  focus: "focused",
  select: "selected",
  disable: "disabled",
};

const STYLE_ENUM_VALUE_ALIASES: Readonly<Record<string, string>> = {
  start: "flex-start",
  end: "flex-end",
  between: "space-between",
  around: "space-around",
  evenly: "space-evenly",
};

/**
 * Scans the inner content of a single `ui`` ` template region and returns all
 * IR-level diagnostics with absolute document offsets (`baseOffset + local`).
 *
 * Child `${...}` interpolations are skipped as opaque holes because any nested
 * `ui`` ` inside them is scanned via its own `TemplateRegion`.
 */
export function scanUiRegionDiagnostics(
  inner: string,
  baseOffset: number,
  enableStyleHints = true,
): UiDiagnostic[] {
  const diags: UiDiagnostic[] = [];
  const len = inner.length;
  const stack: OpenTagEntry[] = [];
  let i = 0;

  while (i < len) {
    // Skip child `${...}` expressions
    if (inner[i] === "$" && inner[i + 1] === "{") {
      i = skipTemplateExpr(inner, i);
      continue;
    }

    // Skip HTML comments
    if (inner.slice(i, i + 4) === "<!--") {
      const end = inner.indexOf("-->", i + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }

    if (inner[i] !== "<") {
      i++;
      continue;
    }

    // Closing tag `</name>`
    if (inner[i + 1] === "/") {
      const closeStart = i;
      const nameStart = i + 2;
      let j = nameStart;
      while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;
      const closeName = inner.slice(nameStart, j);
      let closeGt = j;
      while (closeGt < len && inner[closeGt] !== ">") closeGt++;

      if (closeGt >= len) {
        break;
      }

      if (stack.length === 0) {
        diags.push({
          code: "ui-stray-close-tag",
          severity: "warning",
          message: `Unexpected closing tag </${closeName}> with no matching open tag.`,
          range: { start: baseOffset + closeStart, end: baseOffset + closeGt + 1 },
          fixes: [
            {
              id: "remove-stray-close-tag",
              title: `Remove stray </${closeName}>`,
              range: { start: baseOffset + closeStart, end: baseOffset + closeGt + 1 },
              newText: "",
              preferred: true,
            },
          ],
        });
      } else {
        const top = stack.pop()!;
        if (closeName && closeName !== top.tagName) {
          diags.push({
            code: "ui-mismatched-close-tag",
            severity: "warning",
            message: `Closing tag </${closeName}> does not match open tag <${top.tagName}>.`,
            range: { start: baseOffset + nameStart, end: baseOffset + j },
            fixes: [
              {
                id: "fix-close-tag-name",
                title: `Change closing tag to </${top.tagName}>`,
                range: { start: baseOffset + nameStart, end: baseOffset + j },
                newText: top.tagName,
                preferred: true,
              },
            ],
          });
        }
      }

      i = closeGt + 1;
      continue;
    }

    // Open tag `<name ...>`
    const tagNameStart = i + 1;
    let j = tagNameStart;
    while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;
    if (j === tagNameStart) {
      i++;
      continue;
    }

    const tagName = inner.slice(tagNameStart, j);
    const isKnownTag = UI_ELEMENT_SET.has(tagName);

    if (!isKnownTag) {
      const lowerTag = tagName.toLowerCase();
      const htmlMig = UI_HTML_TAG_REPLACEMENTS[lowerTag];
      const closest = htmlMig ? htmlMig.replacement : closestMatch(tagName, UI_ELEMENT_NAMES);
      const fixes: UiQuickFixSpec[] = [];

      if (closest) {
        fixes.push({
          id: `replace-tag-${closest}`,
          title: `Replace <${tagName}> with <${closest}>`,
          range: { start: baseOffset + tagNameStart, end: baseOffset + j },
          newText: closest,
          preferred: true,
        });
      }

      const detail = htmlMig
        ? htmlMig.hint
        : closest
          ? `Did you mean \`<${closest}>\`?`
          : `Valid primitives: ${UI_ELEMENT_NAMES.join(", ")}.`;

      diags.push({
        code: "ui-unknown-tag",
        severity: "warning",
        message: `Unknown IR element <${tagName}> in ui\`\`. ${detail}`,
        range: { start: baseOffset + tagNameStart, end: baseOffset + j },
        fixes,
      });
    }

    // Parse attributes up to `>` or `/>`
    let k = j;
    let selfClosed = false;
    let closedAnglePos = -1;

    while (k < len) {
      while (k < len && /\s/.test(inner[k])) k++;
      if (k >= len) break;

      if (inner[k] === ">") {
        closedAnglePos = k;
        k++;
        break;
      }

      if (inner[k] === "/" && inner[k + 1] === ">") {
        selfClosed = true;
        closedAnglePos = k + 1;
        k += 2;
        break;
      }

      if (inner[k] === "$" && inner[k + 1] === "{") {
        k = skipTemplateExpr(inner, k);
        continue;
      }

      const attrStart = k;
      while (k < len && !/[\s=/>]/.test(inner[k])) k++;
      const attrEnd = k;
      if (attrEnd === attrStart) {
        k++;
        continue;
      }
      const rawAttr = inner.slice(attrStart, attrEnd);

      // Parse optional `= value`
      let afterAttr = k;
      while (afterAttr < len && (inner[afterAttr] === " " || inner[afterAttr] === "\t")) afterAttr++;

      let valKind: "none" | "string" | "expr" = "none";
      let strVal = "";
      let strValStart = -1;
      let strValEnd = -1;
      let exprDollar = -1;
      let exprEnd = -1;

      if (afterAttr < len && inner[afterAttr] === "=") {
        k = afterAttr + 1;
        while (k < len && (inner[k] === " " || inner[k] === "\t")) k++;
        if (k < len && (inner[k] === '"' || inner[k] === "'")) {
          const q = inner[k];
          valKind = "string";
          strValStart = k + 1;
          k++;
          while (k < len && inner[k] !== q) k++;
          strValEnd = k;
          strVal = inner.slice(strValStart, strValEnd);
          if (k < len && inner[k] === q) k++;
        } else if (k < len && inner[k] === "$" && inner[k + 1] === "{") {
          valKind = "expr";
          exprDollar = k;
          exprEnd = skipTemplateExpr(inner, k);
          k = exprEnd;
        }
      }

      // 1. Validate `@event.modifier` bindings
      if (rawAttr.startsWith("@")) {
        validateUiEventAttr(rawAttr, baseOffset + attrStart, enableStyleHints, diags);
        continue;
      }

      // 2. Validate `style="..."` string mistake
      if (rawAttr === "style" && valKind === "string") {
        diags.push({
          code: "ui-style-string",
          severity: "warning",
          message: "In ui``, `style` must be an object expression (e.g. style=${{ gap: 12 }}), not a CSS string.",
          range: { start: baseOffset + attrStart, end: baseOffset + strValEnd + 1 },
        });
        continue;
      }

      // 3. Validate `style=${{ ... }}` / `stateStyle=${{ ... }}`
      if ((rawAttr === "style" || rawAttr === "stateStyle") && valKind === "expr" && exprDollar >= 0) {
        const closeBracePos = inner[exprEnd - 1] === "}" ? exprEnd - 1 : exprEnd;
        validateStyleObjectExpr(
          inner,
          exprDollar + 2,
          closeBracePos,
          baseOffset,
          rawAttr,
          diags,
        );
        continue;
      }

      // 4. Validate prop name & enum value on known non-platform-view elements
      if (isKnownTag && tagName !== "platform-view") {
        if (!UI_PROP_SET.has(rawAttr)) {
          const alias = UI_PROP_ALIASES[rawAttr];
          const closest = alias?.replacement ?? closestMatch(rawAttr, UI_PROP_NAMES);
          const fixes: UiQuickFixSpec[] = [];
          if (closest) {
            fixes.push({
              id: `replace-prop-${closest}`,
              title: `Replace "${rawAttr}" with "${closest}"`,
              range: { start: baseOffset + attrStart, end: baseOffset + attrEnd },
              newText: closest,
              preferred: true,
            });
          }
          const msg = alias
            ? alias.message
            : closest
              ? `Unknown prop "${rawAttr}" on <${tagName}> in ui\`\`. Did you mean "${closest}"?`
              : `Unknown prop "${rawAttr}" on <${tagName}> in ui\`\`.`;
          diags.push({
            code: "ui-unknown-prop",
            severity: "warning",
            message: msg,
            range: { start: baseOffset + attrStart, end: baseOffset + attrEnd },
            fixes,
          });
        } else if (valKind === "string") {
          const propSpec = UI_PROPS[rawAttr];
          if (propSpec.strictEnum && propSpec.enumValues && !propSpec.enumValues.includes(strVal)) {
            const closest = closestMatch(strVal, propSpec.enumValues);
            const fixes: UiQuickFixSpec[] = closest
              ? [
                  {
                    id: `replace-prop-val-${closest}`,
                    title: `Replace "${strVal}" with "${closest}"`,
                    range: { start: baseOffset + strValStart, end: baseOffset + strValEnd },
                    newText: closest,
                    preferred: true,
                  },
                ]
              : [];
            diags.push({
              code: "ui-invalid-prop-value",
              severity: "warning",
              message: `Invalid value "${strVal}" for \`${rawAttr}\`. Expected: ${propSpec.enumValues.map((v) => `"${v}"`).join(" | ")}.`,
              range: { start: baseOffset + strValStart, end: baseOffset + strValEnd },
              fixes,
            });
          }
        }
      }
    }

    if (closedAnglePos !== -1 && !selfClosed) {
      stack.push({
        tagName,
        tagStartAbs: baseOffset + tagNameStart,
        tagEndAbs: baseOffset + j,
        closeAngleAbs: baseOffset + closedAnglePos,
      });
    }

    i = k;
  }

  // Remaining unclosed open tags — in `ui.ts`, every non-`/>` tag MUST be closed!
  for (const open of stack) {
    const spec = UI_ELEMENTS[open.tagName as UiNodeType];
    const preferSelfClose = Boolean(spec?.selfClosePreferred);
    const selfCloseFix: UiQuickFixSpec = {
      id: "self-close-tag",
      title: `Self-close <${open.tagName} ... />`,
      range: { start: open.closeAngleAbs, end: open.closeAngleAbs },
      newText: " /",
      preferred: preferSelfClose,
    };
    const closeTagFix: UiQuickFixSpec = {
      id: "append-close-tag",
      title: `Add closing </${open.tagName}>`,
      range: { start: open.closeAngleAbs + 1, end: open.closeAngleAbs + 1 },
      newText: `</${open.tagName}>`,
      preferred: !preferSelfClose,
    };

    diags.push({
      code: "ui-unclosed-tag",
      severity: "warning",
      message: `Unclosed <${open.tagName}> tag — ui\`\` requires self-closing "/>" or a matching "</${open.tagName}>".`,
      range: { start: open.tagStartAbs, end: open.tagEndAbs },
      fixes: preferSelfClose ? [selfCloseFix, closeTagFix] : [closeTagFix, selfCloseFix],
    });
  }

  return diags;
}

function validateUiEventAttr(
  rawAttr: string,
  attrStartAbs: number,
  enableStyleHints: boolean,
  diags: UiDiagnostic[],
): void {
  const withoutAt = rawAttr.slice(1);
  if (!withoutAt) return;

  const dotIdx = withoutAt.indexOf(".");
  const eventName = dotIdx === -1 ? withoutAt : withoutAt.slice(0, dotIdx);
  const evEndAbs = attrStartAbs + 1 + eventName.length;

  if (!UI_EVENT_SET.has(eventName)) {
    const alias = UI_DOM_EVENT_ALIASES[eventName.toLowerCase()];
    const closest = alias ?? closestMatch(eventName, UI_EVENT_NAMES);
    const fixes: UiQuickFixSpec[] = closest
      ? [
          {
            id: `replace-ui-event-${closest}`,
            title: `Replace @${eventName} with @${closest}`,
            range: { start: attrStartAbs, end: evEndAbs },
            newText: `@${closest}`,
            preferred: true,
          },
        ]
      : [];

    const hint = closest
      ? `Did you mean \`@${closest}\`?`
      : `Valid Universal events: ${UI_EVENT_NAMES.map((e) => `@${e}`).join(", ")}.`;

    diags.push({
      code: "ui-unknown-event",
      severity: "warning",
      message: `Unknown Universal event @${eventName} in ui\`\`. ${hint}`,
      range: { start: attrStartAbs, end: evEndAbs },
      fixes,
    });
  }

  if (dotIdx === -1) return;

  let segOffsetAbs = evEndAbs; // points to `.`
  const modRaw = withoutAt.slice(dotIdx + 1);
  const mods = modRaw.split(".");
  let seenWorklet = false;

  for (const mod of mods) {
    const modStartAbs = segOffsetAbs; // includes leading `.`
    const modEndAbs = segOffsetAbs + 1 + mod.length;
    segOffsetAbs = modEndAbs;

    if (!mod) continue;

    if (mod !== "worklet") {
      const fixes: UiQuickFixSpec[] = [];
      if (levenshtein(mod, "worklet") <= 2) {
        fixes.push({
          id: "replace-with-worklet",
          title: `Replace .${mod} with .worklet`,
          range: { start: modStartAbs, end: modEndAbs },
          newText: ".worklet",
          preferred: true,
        });
      }
      fixes.push({
        id: `remove-ui-modifier-${mod}`,
        title: `Remove unsupported modifier .${mod}`,
        range: { start: modStartAbs, end: modEndAbs },
        newText: "",
        preferred: fixes.length === 0,
      });

      diags.push({
        code: "ui-invalid-modifier",
        severity: "warning",
        message: `Modifier .${mod} is not supported in ui\`\` templates (only .worklet is supported).`,
        range: { start: modStartAbs, end: modEndAbs },
        fixes,
      });
      continue;
    }

    if (seenWorklet) {
      diags.push({
        code: "ui-duplicate-modifier",
        severity: "warning",
        message: "Duplicate modifier .worklet",
        range: { start: modStartAbs, end: modEndAbs },
        fixes: [
          {
            id: "remove-duplicate-worklet",
            title: "Remove duplicate .worklet",
            range: { start: modStartAbs, end: modEndAbs },
            newText: "",
            preferred: true,
          },
        ],
      });
      continue;
    }

    seenWorklet = true;
    const evSpec = UI_EVENTS[eventName];
    if (enableStyleHints && evSpec && evSpec.defaultClass === "discrete") {
      diags.push({
        code: "ui-worklet-on-discrete",
        severity: "information",
        message: `.worklet forces continuous delivery; @${eventName} is discrete by default (typical worklet events: pan, scroll, hover, input, pointer, pinch).`,
        range: { start: modStartAbs, end: modEndAbs },
      });
    }
  }
}

function validateStyleObjectExpr(
  inner: string,
  exprStart: number,
  exprEnd: number,
  baseOffset: number,
  mode: "style" | "stateStyle",
  diags: UiDiagnostic[],
): void {
  let i = exprStart;
  while (i < exprEnd && /\s/.test(inner[i])) i++;
  if (inner[i] === "(") {
    const arrowMatch = inner.slice(i, Math.min(exprEnd, i + 40)).match(/^\(\s*\)\s*=>\s*\(\s*(?=\{)/);
    if (arrowMatch) i += arrowMatch[0].length;
  }
  if (i >= exprEnd || inner[i] !== "{") return;

  const objEnd = findMatchingBraceLocal(inner, i, exprEnd);
  const bodyEnd = inner[objEnd - 1] === "}" ? objEnd - 1 : objEnd;

  if (mode === "style") {
    validateStylePropsBlock(inner, i + 1, bodyEnd, baseOffset, false, diags);
  } else {
    validateStateStyleOuterBlock(inner, i + 1, bodyEnd, baseOffset, diags);
  }
}

function validateStateStyleOuterBlock(
  inner: string,
  from: number,
  limit: number,
  baseOffset: number,
  diags: UiDiagnostic[],
): void {
  let i = from;
  while (i < limit) {
    i = skipJsTriviaAndCommas(inner, i, limit);
    if (i >= limit || inner[i] === "}") break;

    if (inner.slice(i, i + 3) === "...") {
      i = skipJsExprUntilCommaOrBrace(inner, i + 3, limit);
      continue;
    }

    const keyToken = readObjectKey(inner, i, limit);
    if (!keyToken) break;
    i = keyToken.nextPos;

    if (!STATE_STYLE_NAME_SET.has(keyToken.name)) {
      const alias = STATE_NAME_ALIASES[keyToken.name.toLowerCase()];
      const closest = alias ?? closestMatch(keyToken.name, STATE_STYLE_NAMES);
      const fixes: UiQuickFixSpec[] = closest
        ? [
            {
              id: `replace-state-name-${closest}`,
              title: `Replace "${keyToken.name}" with "${closest}"`,
              range: { start: baseOffset + keyToken.keyStart, end: baseOffset + keyToken.keyEnd },
              newText: closest,
              preferred: true,
            },
          ]
        : [];
      diags.push({
        code: "ui-unknown-state-style-state",
        severity: "warning",
        message: `Unknown stateStyle state "${keyToken.name}". Expected: ${STATE_STYLE_NAMES.join(" | ")}.`,
        range: { start: baseOffset + keyToken.keyStart, end: baseOffset + keyToken.keyEnd },
        fixes,
      });
    }

    i = skipJsTrivia(inner, i, limit);
    if (i >= limit || inner[i] !== ":") continue;
    i++;
    i = skipJsTrivia(inner, i, limit);

    if (i < limit && inner[i] === "{") {
      const nestedEnd = findMatchingBraceLocal(inner, i, limit);
      const nestedBodyEnd = inner[nestedEnd - 1] === "}" ? nestedEnd - 1 : nestedEnd;
      validateStylePropsBlock(inner, i + 1, nestedBodyEnd, baseOffset, true, diags);
      i = nestedEnd;
    } else {
      i = skipJsExprUntilCommaOrBrace(inner, i, limit);
    }
  }
}

function validateStylePropsBlock(
  inner: string,
  from: number,
  limit: number,
  baseOffset: number,
  inStateStyle: boolean,
  diags: UiDiagnostic[],
): void {
  let i = from;
  while (i < limit) {
    i = skipJsTriviaAndCommas(inner, i, limit);
    if (i >= limit || inner[i] === "}") break;

    // Spread `...theme.body()`
    if (inner.slice(i, i + 3) === "...") {
      i = skipJsExprUntilCommaOrBrace(inner, i + 3, limit);
      continue;
    }

    const keyToken = readObjectKey(inner, i, limit);
    if (!keyToken) break;
    i = keyToken.nextPos;

    const keyKnown = UI_STYLE_KEY_SET.has(keyToken.name);
    if (!keyKnown) {
      const alias = UI_STYLE_KEY_ALIASES[keyToken.name];
      const closest = alias ?? closestMatch(keyToken.name, UI_STYLE_KEY_NAMES);
      const fixes: UiQuickFixSpec[] = closest
        ? [
            {
              id: `replace-style-key-${closest}`,
              title: `Replace "${keyToken.name}" with "${closest}"`,
              range: { start: baseOffset + keyToken.keyStart, end: baseOffset + keyToken.keyEnd },
              newText: closest,
              preferred: true,
            },
          ]
        : [];
      diags.push({
        code: "ui-unknown-style-key",
        severity: "warning",
        message: closest
          ? `Unknown portable style key "${keyToken.name}". Did you mean "${closest}"?`
          : `Unknown portable style key "${keyToken.name}" (not in STRICT_FLEXBOX_KEYS).`,
        range: { start: baseOffset + keyToken.keyStart, end: baseOffset + keyToken.keyEnd },
        fixes,
      });
    } else if (inStateStyle && !UI_STYLE_KEYS[keyToken.name].inStateStyle) {
      diags.push({
        code: "ui-invalid-state-style-key",
        severity: "warning",
        message: `Style key "${keyToken.name}" triggers layout and cannot be used inside stateStyle (ADR-0131).`,
        range: { start: baseOffset + keyToken.keyStart, end: baseOffset + keyToken.keyEnd },
      });
    }

    i = skipJsTrivia(inner, i, limit);
    if (i >= limit || inner[i] !== ":") {
      // Shorthand property `{ gap }` — value is a JS variable, skip literal check
      continue;
    }

    i++; // past `:`
    i = skipJsTrivia(inner, i, limit);
    const valStart = i;
    const valEnd = skipJsExprUntilCommaOrBrace(inner, i, limit);
    i = valEnd;

    if (keyKnown) {
      const rawVal = inner.slice(valStart, valEnd).trim();
      const lit = parseStaticPrimitiveLiteral(rawVal);
      if (lit !== null) {
        const check = validateUiStyleLiteral(keyToken.name, lit.value);
        if (!check.valid) {
          const trimOffset = inner.slice(valStart, valEnd).indexOf(rawVal);
          const litStartAbs = baseOffset + valStart + trimOffset;
          const litEndAbs = litStartAbs + rawVal.length;
          const fixes = buildStyleValueFixes(keyToken.name, lit.value, litStartAbs, litEndAbs);
          diags.push({
            code: "ui-invalid-style-value",
            severity: "warning",
            message: `Invalid value ${rawVal} for style \`${keyToken.name}\`. ${check.hint || ""}`.trim(),
            range: { start: litStartAbs, end: litEndAbs },
            fixes,
          });
        }
      }
    }
  }
}

function buildStyleValueFixes(
  styleKey: string,
  val: string | number | boolean,
  startAbs: number,
  endAbs: number,
): UiQuickFixSpec[] {
  const spec = UI_STYLE_KEYS[styleKey];
  if (!spec) return [];

  if (typeof val === "string") {
    // Numeric unit string like `"16px"` or `"45deg"` → `16` / `45`
    if (spec.valueKind === "dim-auto" || spec.valueKind === "dim" || spec.valueKind === "number") {
      const m = val.match(/^(-?\d+(?:\.\d+)?)(?:px|dp|sp|deg)?$/i);
      if (m) {
        return [
          {
            id: `numeric-style-val-${m[1]}`,
            title: `Use numeric logical value ${m[1]}`,
            range: { start: startAbs, end: endAbs },
            newText: m[1],
            preferred: true,
          },
        ];
      }
    }

    if (spec.valueKind === "enum" && spec.enumValues) {
      const alias = STYLE_ENUM_VALUE_ALIASES[val.toLowerCase()];
      const candidate = alias && spec.enumValues.includes(alias)
        ? alias
        : closestMatch(val, spec.enumValues);
      if (candidate) {
        return [
          {
            id: `enum-style-val-${candidate}`,
            title: `Replace with "${candidate}"`,
            range: { start: startAbs, end: endAbs },
            newText: `"${candidate}"`,
            preferred: true,
          },
        ];
      }
    }
  }

  return [];
}

function parseStaticPrimitiveLiteral(
  raw: string,
): { value: string | number | boolean } | null {
  if (!raw) return null;
  if (raw === "true") return { value: true };
  if (raw === "false") return { value: false };
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    return { value: Number(raw) };
  }
  if (
    (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) ||
    (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2)
  ) {
    const body = raw.slice(1, -1);
    const quote = raw[0];
    // Reject compound expressions like `"a" + "b"`
    if (!body.includes(quote)) {
      return { value: body };
    }
  }
  return null;
}

function readObjectKey(
  text: string,
  from: number,
  limit: number,
): { name: string; keyStart: number; keyEnd: number; nextPos: number } | null {
  let i = from;
  if (text[i] === '"' || text[i] === "'") {
    const q = text[i];
    const keyStart = i + 1;
    i++;
    while (i < limit && text[i] !== q) {
      if (text[i] === "\\") i++;
      i++;
    }
    const keyEnd = i;
    if (i < limit && text[i] === q) i++;
    return { name: text.slice(keyStart, keyEnd), keyStart, keyEnd, nextPos: i };
  }
  if (/[a-zA-Z_$]/.test(text[i])) {
    const keyStart = i;
    while (i < limit && /[a-zA-Z0-9_$]/.test(text[i])) i++;
    return { name: text.slice(keyStart, i), keyStart, keyEnd: i, nextPos: i };
  }
  return null;
}

function skipJsTrivia(text: string, from: number, limit: number): number {
  let i = from;
  while (i < limit) {
    if (/\s/.test(text[i])) {
      i++;
      continue;
    }
    if (text[i] === "/" && text[i + 1] === "/") {
      i += 2;
      while (i < limit && text[i] !== "\n") i++;
      continue;
    }
    if (text[i] === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? limit : end + 2;
      continue;
    }
    break;
  }
  return i;
}

function skipJsTriviaAndCommas(text: string, from: number, limit: number): number {
  let i = from;
  while (i < limit) {
    const next = skipJsTrivia(text, i, limit);
    if (next < limit && text[next] === ",") {
      i = next + 1;
      continue;
    }
    return next;
  }
  return i;
}

function findMatchingBraceLocal(text: string, openBrace: number, limit: number): number {
  let i = openBrace + 1;
  let depth = 1;
  while (i < limit && depth > 0) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < limit && text[i] !== q) {
        if (text[i] === "\\") i++;
        i++;
      }
      i++;
      continue;
    }
    if (ch === "`") {
      i++;
      while (i < limit && text[i] !== "`") {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === "$" && text[i + 1] === "{") {
          i = skipTemplateExpr(text, i);
          continue;
        }
        i++;
      }
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    i++;
  }
  return i;
}

function skipJsExprUntilCommaOrBrace(text: string, from: number, limit: number): number {
  let i = from;
  let brace = 0;
  let paren = 0;
  let bracket = 0;

  while (i < limit) {
    const ch = text[i];
    if (brace === 0 && paren === 0 && bracket === 0 && (ch === "," || ch === "}")) {
      return i;
    }
    if (ch === "/" && text[i + 1] === "/") {
      i += 2;
      while (i < limit && text[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? limit : end + 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < limit && text[i] !== q) {
        if (text[i] === "\\") i++;
        i++;
      }
      i++;
      continue;
    }
    if (ch === "`") {
      i++;
      while (i < limit && text[i] !== "`") {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === "$" && text[i + 1] === "{") {
          i = skipTemplateExpr(text, i);
          continue;
        }
        i++;
      }
      i++;
      continue;
    }
    if (ch === "{") brace++;
    else if (ch === "}") brace--;
    else if (ch === "(") paren++;
    else if (ch === ")") paren = Math.max(0, paren - 1);
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket = Math.max(0, bracket - 1);
    i++;
  }

  return i;
}
