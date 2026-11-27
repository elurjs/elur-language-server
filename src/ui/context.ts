/**
 * context.ts — Lexical cursor & hover analyzer for `ui`` ` template content.
 *
 * Understands:
 * - Open/close/self-closing IR tags (`<column>`, `<text-input />`, `</column>`)
 * - Universal `@event` and `.worklet` modifiers
 * - Element props, directives, and semantic attributes (`attr="..."`, `attr=${...}`, boolean `attr`)
 * - Style object literals (`style=${{ ... }}` and `style=${() => ({ ... })}`)
 * - State style specs (`stateStyle=${{ pressed: { ... } }}`)
 * - Spread expressions (`...theme.body()`) and arbitrary nested JS expressions `${...}`
 */

export type UiCursorContext =
  | {
      kind: "tag-name";
      prefix: string;
      replaceStart: number;
      replaceEnd: number;
      hasClosingAngle: boolean;
    }
  | {
      kind: "close-tag";
      prefix: string;
      expectedTag?: string;
      replaceStart: number;
      replaceEnd: number;
      hasClosingAngle: boolean;
    }
  | {
      kind: "event-name";
      tagName: string;
      prefix: string;
      replaceStart: number;
      replaceEnd: number;
      hasEqualsAfter: boolean;
    }
  | {
      kind: "event-modifier";
      tagName: string;
      eventName: string;
      usedModifiers: string[];
      prefix: string;
      replaceStart: number;
      replaceEnd: number;
    }
  | {
      kind: "attr-name";
      tagName: string;
      prefix: string;
      existingAttrs: ReadonlySet<string>;
      replaceStart: number;
      replaceEnd: number;
      hasEqualsAfter: boolean;
    }
  | {
      kind: "attr-value-string";
      tagName: string;
      attrName: string;
      prefix: string;
      replaceStart: number;
      replaceEnd: number;
    }
  | {
      kind: "style-key";
      tagName: string;
      prefix: string;
      existingKeys: ReadonlySet<string>;
      replaceStart: number;
      replaceEnd: number;
      hasColonAfter: boolean;
    }
  | {
      kind: "state-style-state";
      tagName: string;
      prefix: string;
      existingStates: ReadonlySet<string>;
      replaceStart: number;
      replaceEnd: number;
      hasColonAfter: boolean;
    }
  | {
      kind: "state-style-key";
      tagName: string;
      stateName: string;
      prefix: string;
      existingKeys: ReadonlySet<string>;
      replaceStart: number;
      replaceEnd: number;
      hasColonAfter: boolean;
    }
  | {
      kind: "style-value";
      tagName: string;
      styleKey: string;
      prefix: string;
      inQuotes: boolean;
      replaceStart: number;
      replaceEnd: number;
    }
  | { kind: "js-expr" }
  | { kind: "text" };

export type UiHoverTarget =
  | { kind: "tag"; name: string; start: number; end: number }
  | { kind: "event"; name: string; start: number; end: number }
  | { kind: "modifier"; name: string; start: number; end: number }
  | { kind: "prop"; name: string; tagName: string; start: number; end: number }
  | { kind: "style-key"; name: string; start: number; end: number }
  | { kind: "state-name"; name: string; start: number; end: number };

/**
 * Given `text` with `${` at `dollarOffset`, returns the offset just AFTER the
 * matching `}`, or `text.length` if unclosed. Safely skips strings, comments,
 * and nested template literals.
 */
export function skipTemplateExpr(text: string, dollarOffset: number): number {
  return skipTemplateExprDetailed(text, dollarOffset).end;
}

/**
 * skipTemplateExpr + whether the closing `}` was actually found. When the
 * user is mid-typing the expression is usually unclosed, and the last typed
 * char can be a nested `}` — `end`/`text.length` alone cannot distinguish
 * the two situations.
 */
function skipTemplateExprDetailed(
  text: string,
  dollarOffset: number,
): { end: number; closed: boolean } {
  const len = text.length;
  let i = dollarOffset + 2;
  let depth = 1;

  while (i < len && depth > 0) {
    const ch = text[i];
    if (ch === "/" && text[i + 1] === "/") {
      i += 2;
      while (i < len && text[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < len - 1 && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < len && text[i] !== q) {
        if (text[i] === "\\") i++;
        i++;
      }
      i++;
      continue;
    }
    if (ch === "`") {
      i++;
      while (i < len && text[i] !== "`") {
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

  return { end: i, closed: depth === 0 };
}

function readIdentForward(text: string, from: number, re: RegExp): number {
  let i = from;
  while (i < text.length && re.test(text[i])) i++;
  return i;
}

/**
 * Analyzes cursor position inside `${ ... }` of `style=${...}` or `stateStyle=${...}`.
 * `exprStart` is the offset right after `${`, `exprEnd` is the offset of closing `}` (or len).
 */
function analyzeStyleExprCursor(
  inner: string,
  exprStart: number,
  exprEnd: number,
  relOffset: number,
  tagName: string,
  mode: "style" | "stateStyle",
): UiCursorContext {
  let i = exprStart;
  const skipWsAndComments = () => {
    while (i < exprEnd) {
      if (/\s/.test(inner[i])) {
        i++;
        continue;
      }
      if (inner[i] === "/" && inner[i + 1] === "/") {
        i += 2;
        while (i < exprEnd && inner[i] !== "\n") i++;
        continue;
      }
      if (inner[i] === "/" && inner[i + 1] === "*") {
        i += 2;
        while (i < exprEnd - 1 && !(inner[i] === "*" && inner[i + 1] === "/")) i++;
        i += 2;
        continue;
      }
      break;
    }
  };

  skipWsAndComments();

  // Support optional reactive wrapper: `() => ({ ... })`
  if (inner[i] === "(") {
    const arrowProbe = inner.slice(i, Math.min(exprEnd, i + 40));
    const arrowMatch = arrowProbe.match(/^\(\s*\)\s*=>\s*\(\s*(?=\{)/);
    if (arrowMatch) {
      i += arrowMatch[0].length;
    }
  }

  if (i >= exprEnd || inner[i] !== "{") {
    return { kind: "js-expr" };
  }

  // Parse outer object literal `{ ... }` up to `relOffset`
  return parseObjectLevel(inner, i + 1, exprEnd, relOffset, tagName, mode, undefined);
}

function parseObjectLevel(
  inner: string,
  bodyStart: number,
  limit: number,
  relOffset: number,
  tagName: string,
  levelKind: "style" | "stateStyle" | "nestedStateStyle",
  stateName: string | undefined,
): UiCursorContext {
  const seenKeys = new Set<string>();
  let i = bodyStart;

  const skipTrivia = (): boolean => {
    while (i < limit) {
      if (i >= relOffset) return true;
      if (/\s/.test(inner[i])) {
        i++;
        continue;
      }
      if (inner[i] === "/" && inner[i + 1] === "/") {
        i += 2;
        while (i < limit && inner[i] !== "\n") i++;
        if (i >= relOffset) return true;
        continue;
      }
      if (inner[i] === "/" && inner[i + 1] === "*") {
        const cEnd = inner.indexOf("*/", i + 2);
        const next = cEnd === -1 ? limit : cEnd + 2;
        if (relOffset <= next) return true;
        i = next;
        continue;
      }
      break;
    }
    return i >= relOffset;
  };

  while (i < limit) {
    if (skipTrivia()) {
      return makeKeyContext(inner, relOffset, relOffset, tagName, levelKind, stateName, seenKeys);
    }

    if (inner[i] === "}") {
      return { kind: "js-expr" };
    }

    if (inner[i] === ",") {
      i++;
      continue;
    }

    // Spread property: `...expr`
    if (inner.slice(i, i + 3) === "...") {
      i += 3;
      const exprRes = skipPropertyValueExpr(inner, i, limit, relOffset);
      if (exprRes.cursorInside) return { kind: "js-expr" };
      i = exprRes.nextPos;
      continue;
    }

    // Property key (identifier or quoted key)
    let keyName = "";
    let keyStart = i;
    let keyEnd = i;

    if (inner[i] === '"' || inner[i] === "'") {
      const q = inner[i];
      keyStart = i + 1;
      i++;
      while (i < limit && inner[i] !== q) {
        if (inner[i] === "\\") i++;
        i++;
      }
      keyEnd = i;
      keyName = inner.slice(keyStart, keyEnd);
      if (relOffset >= keyStart && relOffset <= keyEnd) {
        const prefix = inner.slice(keyStart, relOffset);
        return makeKeyContext(inner, keyStart, keyEnd, tagName, levelKind, stateName, seenKeys, prefix);
      }
      if (i < limit && inner[i] === q) i++;
    } else if (/[a-zA-Z_$]/.test(inner[i])) {
      keyStart = i;
      while (i < limit && /[a-zA-Z0-9_$]/.test(inner[i])) i++;
      keyEnd = i;
      keyName = inner.slice(keyStart, keyEnd);
      if (relOffset >= keyStart && relOffset <= keyEnd) {
        const prefix = inner.slice(keyStart, relOffset);
        return makeKeyContext(inner, keyStart, keyEnd, tagName, levelKind, stateName, seenKeys, prefix);
      }
    } else {
      return { kind: "js-expr" };
    }

    // Look for `:`
    while (i < limit && /\s/.test(inner[i])) {
      if (i >= relOffset) {
        return makeKeyContext(inner, relOffset, relOffset, tagName, levelKind, stateName, seenKeys);
      }
      i++;
    }

    if (i >= limit || inner[i] !== ":") {
      // Shorthand property `{ gap }` or incomplete key
      if (keyName) seenKeys.add(keyName);
      if (i < limit && inner[i] === ",") {
        i++;
        continue;
      }
      if (i >= relOffset) {
        return makeKeyContext(inner, keyStart, keyEnd, tagName, levelKind, stateName, seenKeys, inner.slice(keyStart, relOffset));
      }
      i++;
      continue;
    }

    // Consume `:`
    i++;
    if (keyName) seenKeys.add(keyName);

    // Value of `keyName`
    while (i < limit && (inner[i] === " " || inner[i] === "\t" || inner[i] === "\n" || inner[i] === "\r")) {
      if (i >= relOffset) {
        if (levelKind === "stateStyle") {
          return { kind: "js-expr" };
        }
        return {
          kind: "style-value",
          tagName,
          styleKey: keyName,
          prefix: "",
          inQuotes: false,
          replaceStart: relOffset,
          replaceEnd: relOffset,
        };
      }
      i++;
    }

    if (i >= relOffset) {
      if (levelKind === "stateStyle") return { kind: "js-expr" };
      const identEnd = readIdentForward(inner, relOffset, /[a-zA-Z0-9_-]/);
      return {
        kind: "style-value",
        tagName,
        styleKey: keyName,
        prefix: "",
        inQuotes: false,
        replaceStart: relOffset,
        replaceEnd: identEnd,
      };
    }

    // Nested state object in `stateStyle=${{ pressed: { ... } }}`
    if (levelKind === "stateStyle" && inner[i] === "{") {
      const nested = findMatchingBrace(inner, i, limit);
      // While typing, the nested object is usually unclosed: its end is the
      // expression limit itself and the cursor at that very end is inside it.
      const insideNested = nested.closed
        ? relOffset > i && relOffset < nested.end
        : relOffset > i && relOffset <= nested.end;
      if (insideNested) {
        return parseObjectLevel(
          inner,
          i + 1,
          nested.closed ? nested.end - 1 : nested.end,
          relOffset,
          tagName,
          "nestedStateStyle",
          keyName,
        );
      }
      i = nested.end;
      continue;
    }

    // String literal value in style / nestedStateStyle: `justifyContent: "cen|"`
    if ((levelKind === "style" || levelKind === "nestedStateStyle") && (inner[i] === '"' || inner[i] === "'")) {
      const q = inner[i];
      const strStart = i + 1;
      i++;
      while (i < limit && inner[i] !== q && inner[i] !== "\n") {
        if (inner[i] === "\\") i++;
        i++;
      }
      const strEnd = i;
      if (relOffset >= strStart && relOffset <= strEnd) {
        return {
          kind: "style-value",
          tagName,
          styleKey: keyName,
          prefix: inner.slice(strStart, relOffset),
          inQuotes: true,
          replaceStart: strStart,
          replaceEnd: strEnd,
        };
      }
      if (i < limit && inner[i] === q) i++;
      continue;
    }

    // Bare identifier being typed right after `:`: `justifyContent: cen|`
    const valRes = skipPropertyValueExpr(inner, i, limit, relOffset);
    if (valRes.cursorInside) {
      if ((levelKind === "style" || levelKind === "nestedStateStyle") && valRes.simpleIdentRange) {
        const { start, end } = valRes.simpleIdentRange;
        return {
          kind: "style-value",
          tagName,
          styleKey: keyName,
          prefix: inner.slice(start, relOffset),
          inQuotes: false,
          replaceStart: start,
          replaceEnd: end,
        };
      }
      return { kind: "js-expr" };
    }
    i = valRes.nextPos;
  }

  return makeKeyContext(inner, relOffset, relOffset, tagName, levelKind, stateName, seenKeys);
}

function makeKeyContext(
  inner: string,
  replaceStart: number,
  replaceEnd: number,
  tagName: string,
  levelKind: "style" | "stateStyle" | "nestedStateStyle",
  stateName: string | undefined,
  seenKeys: Set<string>,
  prefix = "",
): UiCursorContext {
  let afterIdx = replaceEnd;
  while (afterIdx < inner.length && (inner[afterIdx] === " " || inner[afterIdx] === "\t")) {
    afterIdx++;
  }
  const hasColonAfter = inner[afterIdx] === ":";

  if (levelKind === "stateStyle") {
    return {
      kind: "state-style-state",
      tagName,
      prefix,
      existingStates: seenKeys,
      replaceStart,
      replaceEnd,
      hasColonAfter,
    };
  }
  if (levelKind === "nestedStateStyle") {
    return {
      kind: "state-style-key",
      tagName,
      stateName: stateName || "",
      prefix,
      existingKeys: seenKeys,
      replaceStart,
      replaceEnd,
      hasColonAfter,
    };
  }
  return {
    kind: "style-key",
    tagName,
    prefix,
    existingKeys: seenKeys,
    replaceStart,
    replaceEnd,
    hasColonAfter,
  };
}

function findMatchingBrace(
  text: string,
  openBraceOffset: number,
  limit: number,
): { end: number; closed: boolean } {
  let i = openBraceOffset + 1;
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
  return { end: i, closed: depth === 0 };
}

function skipPropertyValueExpr(
  text: string,
  from: number,
  limit: number,
  relOffset: number,
): {
  nextPos: number;
  cursorInside: boolean;
  simpleIdentRange?: { start: number; end: number };
} {
  let i = from;
  let braceDepth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;

  // Check if the entire property value so far is just a plain identifier `[a-zA-Z-]+`
  let simpleStart = -1;
  if (i < limit && /[a-zA-Z_-]/.test(text[i])) {
    simpleStart = i;
  }

  while (i < limit) {
    const ch = text[i];
    if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0 && (ch === "," || ch === "}")) {
      break;
    }
    if (ch === '"' || ch === "'") {
      simpleStart = -1;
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
      simpleStart = -1;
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
    if (ch === "{") {
      simpleStart = -1;
      braceDepth++;
    } else if (ch === "}") {
      braceDepth--;
    } else if (ch === "(") {
      simpleStart = -1;
      parenDepth++;
    } else if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (ch === "[") {
      simpleStart = -1;
      bracketDepth++;
    } else if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (simpleStart !== -1 && !/[a-zA-Z0-9_-]/.test(ch)) {
      if (!/\s/.test(ch)) simpleStart = -1;
    }
    i++;
  }

  const cursorInside = relOffset >= from && relOffset <= i;
  let simpleIdentRange: { start: number; end: number } | undefined;
  if (cursorInside && simpleStart !== -1) {
    const end = readIdentForward(text, simpleStart, /[a-zA-Z0-9_-]/);
    if (relOffset >= simpleStart && relOffset <= end) {
      simpleIdentRange = { start: simpleStart, end };
    }
  }

  return { nextPos: i, cursorInside, simpleIdentRange };
}

/**
 * Classifies the cursor at `relOffset` (0-based within `inner`) inside a `ui`` ` template.
 */
export function analyzeUiCursorContext(inner: string, relOffset: number): UiCursorContext {
  const len = inner.length;
  const tagStack: string[] = [];
  let i = 0;

  while (i < len && i < relOffset) {
    // JS interpolation in text/children position
    if (inner[i] === "$" && inner[i + 1] === "{") {
      const exprEnd = skipTemplateExpr(inner, i);
      if (relOffset >= i + 2 && relOffset < exprEnd) {
        return { kind: "js-expr" };
      }
      i = exprEnd;
      continue;
    }

    // HTML-style comment inside template
    if (inner.slice(i, i + 4) === "<!--") {
      const closeComment = inner.indexOf("-->", i + 4);
      if (closeComment === -1 || relOffset <= closeComment + 3) {
        return { kind: "text" };
      }
      i = closeComment + 3;
      continue;
    }

    if (inner[i] !== "<") {
      i++;
      continue;
    }

    // `<` encountered before `relOffset`
    if (inner[i + 1] === "/") {
      const nameStart = i + 2;
      let j = nameStart;
      while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;
      let closeAngle = j;
      while (closeAngle < len && /\s/.test(inner[closeAngle])) closeAngle++;

      if (relOffset >= nameStart && (relOffset <= j || closeAngle >= len || inner[closeAngle] !== ">" || relOffset <= closeAngle)) {
        if (closeAngle < len && inner[closeAngle] === ">" && relOffset > closeAngle) {
          // Cursor is past `</tag>`
        } else {
          return {
            kind: "close-tag",
            prefix: inner.slice(nameStart, Math.min(relOffset, j)),
            expectedTag: tagStack[tagStack.length - 1],
            replaceStart: nameStart,
            replaceEnd: j,
            hasClosingAngle: closeAngle < len && inner[closeAngle] === ">",
          };
        }
      }

      if (closeAngle < len && inner[closeAngle] === ">") {
        tagStack.pop();
        i = closeAngle + 1;
        continue;
      }
      i = j;
      continue;
    }

    // Potential open tag `<tagName ...>`
    const tagNameStart = i + 1;
    let j = tagNameStart;
    while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;

    // Cursor is right on `<|` or `<col|`
    if (relOffset >= tagNameStart && relOffset <= j) {
      return {
        kind: "tag-name",
        prefix: inner.slice(tagNameStart, relOffset),
        replaceStart: tagNameStart,
        replaceEnd: j,
        hasClosingAngle: inner[j] === ">",
      };
    }

    if (j === tagNameStart) {
      // Bare `<` followed by whitespace or operator
      i++;
      continue;
    }

    const tagName = inner.slice(tagNameStart, j);
    const existingAttrs = new Set<string>();
    let k = j;
    let closedTag = false;
    let selfClosed = false;

    while (k < len) {
      // Whitespace between attributes
      if (/\s/.test(inner[k])) {
        const wsStart = k;
        while (k < len && /\s/.test(inner[k])) k++;
        if (relOffset >= wsStart && relOffset <= k) {
          // Check if cursor is touching the start of an attribute right at `k`
          if (relOffset === k && k < len && /[a-zA-Z@]/.test(inner[k])) {
            break; // Let attribute parser below handle it with prefix ""
          }
          return {
            kind: "attr-name",
            tagName,
            prefix: "",
            existingAttrs,
            replaceStart: relOffset,
            replaceEnd: relOffset,
            hasEqualsAfter: false,
          };
        }
        continue;
      }

      if (inner[k] === ">") {
        if (relOffset <= k) {
          return {
            kind: "attr-name",
            tagName,
            prefix: "",
            existingAttrs,
            replaceStart: relOffset,
            replaceEnd: relOffset,
            hasEqualsAfter: false,
          };
        }
        closedTag = true;
        k++;
        break;
      }

      if (inner[k] === "/" && inner[k + 1] === ">") {
        if (relOffset <= k) {
          return {
            kind: "attr-name",
            tagName,
            prefix: "",
            existingAttrs,
            replaceStart: relOffset,
            replaceEnd: relOffset,
            hasEqualsAfter: false,
          };
        }
        closedTag = true;
        selfClosed = true;
        k += 2;
        break;
      }

      // Interpolated spread/expr directly inside tag
      if (inner[k] === "$" && inner[k + 1] === "{") {
        const exprEnd = skipTemplateExpr(inner, k);
        if (relOffset >= k + 2 && relOffset < exprEnd) {
          return { kind: "js-expr" };
        }
        k = exprEnd;
        continue;
      }

      // Attribute or `@event.modifier` token
      const attrStart = k;
      while (k < len && !/[\s=/>]/.test(inner[k])) k++;
      const attrEnd = k;
      const rawAttr = inner.slice(attrStart, attrEnd);

      // Peek for `=`
      let afterAttr = k;
      while (afterAttr < len && (inner[afterAttr] === " " || inner[afterAttr] === "\t")) {
        afterAttr++;
      }
      const hasEquals = afterAttr < len && inner[afterAttr] === "=";

      if (relOffset >= attrStart && relOffset <= attrEnd) {
        const typed = inner.slice(attrStart, relOffset);
        if (rawAttr.startsWith("@")) {
          const withoutAt = typed.slice(1);
          const dotIdx = withoutAt.indexOf(".");
          if (dotIdx === -1) {
            // Find end of event name segment (up to `.` or `attrEnd`)
            const fullWithoutAt = rawAttr.slice(1);
            const fullDot = fullWithoutAt.indexOf(".");
            const eventSegEnd = fullDot === -1 ? attrEnd : attrStart + 1 + fullDot;
            return {
              kind: "event-name",
              tagName,
              prefix: withoutAt,
              replaceStart: attrStart,
              replaceEnd: eventSegEnd,
              hasEqualsAfter: hasEquals || fullDot !== -1,
            };
          }
          const parts = withoutAt.split(".");
          const eventName = parts[0] || "";
          const lastDotOffset = attrStart + 1 + withoutAt.lastIndexOf(".");
          const modPrefix = parts[parts.length - 1] || "";
          const usedModifiers = parts.slice(1, -1).filter(Boolean);
          const modEnd = readIdentForward(inner, lastDotOffset + 1, /[a-zA-Z0-9-]/);
          return {
            kind: "event-modifier",
            tagName,
            eventName,
            usedModifiers,
            prefix: modPrefix,
            replaceStart: lastDotOffset + 1,
            replaceEnd: modEnd,
          };
        }

        return {
          kind: "attr-name",
          tagName,
          prefix: typed,
          existingAttrs,
          replaceStart: attrStart,
          replaceEnd: attrEnd,
          hasEqualsAfter: hasEquals,
        };
      }

      const cleanAttrName = rawAttr.startsWith("@") ? rawAttr.split(".")[0] : rawAttr;
      if (cleanAttrName) existingAttrs.add(cleanAttrName);

      if (!hasEquals) {
        if (attrEnd === k && k === attrStart) k++;
        continue;
      }

      // Consume `=`
      k = afterAttr + 1;
      while (k < len && (inner[k] === " " || inner[k] === "\t")) k++;

      // Cursor right after `=` (e.g. `keyboard=|`)
      if (relOffset === k && (k >= len || (inner[k] !== '"' && inner[k] !== "'" && !(inner[k] === "$" && inner[k + 1] === "{")))) {
        return {
          kind: "attr-value-string",
          tagName,
          attrName: rawAttr,
          prefix: "",
          replaceStart: relOffset,
          replaceEnd: relOffset,
        };
      }

      if (k < len && (inner[k] === '"' || inner[k] === "'")) {
        const q = inner[k];
        const valStart = k + 1;
        k++;
        while (k < len && inner[k] !== q) k++;
        const valEnd = k;
        if (relOffset >= valStart && relOffset <= valEnd) {
          return {
            kind: "attr-value-string",
            tagName,
            attrName: rawAttr,
            prefix: inner.slice(valStart, relOffset),
            replaceStart: valStart,
            replaceEnd: valEnd,
          };
        }
        if (k < len && inner[k] === q) k++;
        continue;
      }

      if (k < len && inner[k] === "$" && inner[k + 1] === "{") {
        const exprDollar = k;
        const exprScan = skipTemplateExprDetailed(inner, exprDollar);
        const exprEnd = exprScan.end;
        // `exprEnd` is one past `}` (if closed)
        const closeBracePos = exprScan.closed ? exprEnd - 1 : exprEnd;
        if (relOffset >= exprDollar + 2 && relOffset <= closeBracePos) {
          if (rawAttr === "style" || rawAttr === "stateStyle") {
            return analyzeStyleExprCursor(
              inner,
              exprDollar + 2,
              closeBracePos,
              relOffset,
              tagName,
              rawAttr,
            );
          }
          return { kind: "js-expr" };
        }
        k = exprEnd;
        continue;
      }
    }

    if (closedTag && !selfClosed) {
      tagStack.push(tagName);
    }
    i = k;
  }

  return { kind: "text" };
}

/**
 * Finds the semantic `ui`` ` token under `relOffset` for hover documentation.
 */
export function analyzeUiHoverTarget(inner: string, relOffset: number): UiHoverTarget | null {
  const len = inner.length;
  let i = 0;

  while (i < len) {
    if (inner[i] === "$" && inner[i + 1] === "{") {
      const exprEnd = skipTemplateExpr(inner, i);
      if (relOffset >= i && relOffset < exprEnd) {
        return null;
      }
      i = exprEnd;
      continue;
    }

    if (inner.slice(i, i + 4) === "<!--") {
      const end = inner.indexOf("-->", i + 4);
      const next = end === -1 ? len : end + 3;
      if (relOffset >= i && relOffset < next) return null;
      i = next;
      continue;
    }

    if (inner[i] !== "<") {
      i++;
      continue;
    }

    // Closing tag `</tag>`
    if (inner[i + 1] === "/") {
      const nameStart = i + 2;
      let j = nameStart;
      while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;
      if (j > nameStart && relOffset >= nameStart && relOffset <= j) {
        return { kind: "tag", name: inner.slice(nameStart, j), start: nameStart, end: j };
      }
      const closeGt = inner.indexOf(">", j);
      i = closeGt === -1 ? len : closeGt + 1;
      continue;
    }

    // Open tag `<tag ...>`
    const tagStart = i + 1;
    let j = tagStart;
    while (j < len && /[a-zA-Z0-9-]/.test(inner[j])) j++;
    if (j === tagStart) {
      i++;
      continue;
    }

    const tagName = inner.slice(tagStart, j);
    if (relOffset >= tagStart && relOffset <= j) {
      return { kind: "tag", name: tagName, start: tagStart, end: j };
    }

    let k = j;
    while (k < len && inner[k] !== ">") {
      if (/\s/.test(inner[k]) || inner[k] === "/") {
        k++;
        continue;
      }

      if (inner[k] === "$" && inner[k + 1] === "{") {
        k = skipTemplateExpr(inner, k);
        continue;
      }

      const attrStart = k;
      while (k < len && !/[\s=/>]/.test(inner[k])) k++;
      const attrEnd = k;
      const rawAttr = inner.slice(attrStart, attrEnd);

      if (rawAttr && relOffset >= attrStart && relOffset <= attrEnd) {
        if (rawAttr.startsWith("@")) {
          const withoutAt = rawAttr.slice(1);
          const dotIdx = withoutAt.indexOf(".");
          const evEnd = dotIdx === -1 ? attrEnd : attrStart + 1 + dotIdx;
          if (relOffset >= attrStart && relOffset <= evEnd) {
            return {
              kind: "event",
              name: inner.slice(attrStart + 1, evEnd),
              start: attrStart,
              end: evEnd,
            };
          }
          // Hovering on a `.modifier` segment
          let segPos = evEnd + 1;
          for (const seg of withoutAt.slice(dotIdx + 1).split(".")) {
            const segEnd = segPos + seg.length;
            if (relOffset >= segPos - 1 && relOffset <= segEnd) {
              return { kind: "modifier", name: seg, start: segPos, end: segEnd };
            }
            segPos = segEnd + 1;
          }
          return null;
        }
        return { kind: "prop", name: rawAttr, tagName, start: attrStart, end: attrEnd };
      }

      // Skip `= value`
      let afterAttr = k;
      while (afterAttr < len && (inner[afterAttr] === " " || inner[afterAttr] === "\t")) afterAttr++;
      if (afterAttr < len && inner[afterAttr] === "=") {
        k = afterAttr + 1;
        while (k < len && (inner[k] === " " || inner[k] === "\t")) k++;
        if (k < len && (inner[k] === '"' || inner[k] === "'")) {
          const q = inner[k];
          k++;
          while (k < len && inner[k] !== q) k++;
          if (k < len) k++;
        } else if (k < len && inner[k] === "$" && inner[k + 1] === "{") {
          const exprDollar = k;
          const exprScan = skipTemplateExprDetailed(inner, exprDollar);
          const exprEnd = exprScan.end;
          const closeBracePos = exprScan.closed ? exprEnd - 1 : exprEnd;
          if (relOffset >= exprDollar + 2 && relOffset < closeBracePos) {
            if (rawAttr === "style" || rawAttr === "stateStyle") {
              return findHoverInStyleObject(
                inner,
                exprDollar + 2,
                closeBracePos,
                relOffset,
                rawAttr,
              );
            }
            return null;
          }
          k = exprEnd;
        }
      }
    }

    i = k < len ? k + 1 : len;
  }

  return null;
}

function findHoverInStyleObject(
  inner: string,
  exprStart: number,
  exprEnd: number,
  relOffset: number,
  mode: "style" | "stateStyle",
): UiHoverTarget | null {
  let i = exprStart;
  while (i < exprEnd && /\s/.test(inner[i])) i++;
  if (inner[i] === "(") {
    const arrowMatch = inner.slice(i, Math.min(exprEnd, i + 40)).match(/^\(\s*\)\s*=>\s*\(\s*(?=\{)/);
    if (arrowMatch) i += arrowMatch[0].length;
  }
  if (i >= exprEnd || inner[i] !== "{") return null;
  return scanObjectKeysForHover(inner, i + 1, exprEnd, relOffset, mode === "stateStyle" ? "outerState" : "style");
}

function scanObjectKeysForHover(
  inner: string,
  from: number,
  limit: number,
  relOffset: number,
  kind: "style" | "outerState",
): UiHoverTarget | null {
  let i = from;
  while (i < limit) {
    while (i < limit && (/\s/.test(inner[i]) || inner[i] === ",")) i++;
    if (i >= limit || inner[i] === "}") return null;

    if (inner.slice(i, i + 3) === "...") {
      const skipped = skipPropertyValueExpr(inner, i + 3, limit, -1);
      i = skipped.nextPos;
      continue;
    }

    let keyStart = i;
    let keyEnd = i;
    let keyName = "";
    if (inner[i] === '"' || inner[i] === "'") {
      const q = inner[i];
      keyStart = i + 1;
      i++;
      while (i < limit && inner[i] !== q) {
        if (inner[i] === "\\") i++;
        i++;
      }
      keyEnd = i;
      keyName = inner.slice(keyStart, keyEnd);
      if (i < limit) i++;
    } else if (/[a-zA-Z_$]/.test(inner[i])) {
      keyStart = i;
      while (i < limit && /[a-zA-Z0-9_$]/.test(inner[i])) i++;
      keyEnd = i;
      keyName = inner.slice(keyStart, keyEnd);
    } else {
      return null;
    }

    while (i < limit && /\s/.test(inner[i])) i++;
    if (i < limit && inner[i] === ":") {
      if (relOffset >= keyStart && relOffset <= keyEnd) {
        return {
          kind: kind === "outerState" ? "state-name" : "style-key",
          name: keyName,
          start: keyStart,
          end: keyEnd,
        };
      }
      i++;
      while (i < limit && /\s/.test(inner[i])) i++;
      if (kind === "outerState" && i < limit && inner[i] === "{") {
        const nested = findMatchingBrace(inner, i, limit);
        const insideNested = nested.closed
          ? relOffset > i && relOffset < nested.end
          : relOffset > i && relOffset <= nested.end;
        if (insideNested) {
          return scanObjectKeysForHover(inner, i + 1,
            nested.closed ? nested.end - 1 : nested.end, relOffset, "style");
        }
        i = nested.end;
        continue;
      }
      const skipped = skipPropertyValueExpr(inner, i, limit, -1);
      i = skipped.nextPos;
    } else {
      if (relOffset >= keyStart && relOffset <= keyEnd && kind === "style") {
        return { kind: "style-key", name: keyName, start: keyStart, end: keyEnd };
      }
    }
  }
  return null;
}
