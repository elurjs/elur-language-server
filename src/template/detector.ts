/**
 * detector.ts — Detect html``, raw(``), and ui`` template regions in source text.
 *
 * Recognizes both tagged templates (html`...`, ui`...`) and function-wrapped template
 * literals (raw(`...`)).
 *
 * Ported from elur-vscode/template-tags.js.
 */

const TEMPLATE_TAGS = new Set(["html", "raw", "ui"]);

export interface TemplateRegion {
  /** Matched lowercase template tag name (e.g. "html", "raw", "ui"). */
  tag: string;
  /** Absolute offset of the opening backtick + 1 (start of inner content). */
  innerStart: number;
  /** Absolute offset of the closing backtick. */
  innerEnd: number;
  /** The inner content string. */
  inner: string;
  /** Base indentation depth (in indent units) of the tag line. */
  baseIndent: number;
}

/**
 * Returns the innermost template region containing `cursorOffset`, or null if
 * the cursor is outside all configured template regions.
 */
export function getEnclosingTemplateRegion(
  documentText: string,
  cursorOffset: number,
  allowedTags: readonly string[] = [...TEMPLATE_TAGS],
): TemplateRegion | null {
  const regions = findTemplateRegions(documentText, 2, allowedTags);
  let best: TemplateRegion | null = null;
  for (const r of regions) {
    if (cursorOffset >= r.innerStart && cursorOffset <= r.innerEnd) {
      if (!best || (r.innerEnd - r.innerStart) < (best.innerEnd - best.innerStart)) {
        best = r;
      }
    }
  }
  return best;
}

/**
 * Returns true if the cursor at `cursorOffset` is inside a html``, raw(``),
 * or ui`` template region.
 *
 * Uses findTemplateRegions to correctly handle nested template literals
 * (e.g. `html\`<div>${() => \`inner\`}</div>\``).
 */
export function isInsideTaggedTemplate(
  documentText: string,
  cursorOffset: number,
  allowedTags: readonly string[] = [...TEMPLATE_TAGS],
): boolean {
  return getEnclosingTemplateRegion(documentText, cursorOffset, allowedTags) !== null;
}

/**
 * Finds the closing backtick of a template starting at `from` (position after
 * the opening backtick). Handles nested ${...} and nested template literals.
 * Returns -1 if not found.
 */
function findTemplateClose(text: string, from: number): number {
  let i = from;
  const len = text.length;

  while (i < len) {
    if (text[i] === "`") return i;

    if (text[i] === "$" && text[i + 1] === "{") {
      i += 2;
      let depth = 1;
      while (i < len && depth > 0) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}") depth--;
        else if (text[i] === "`") {
          i++;
          const nestedClose = findTemplateClose(text, i);
          if (nestedClose === -1) return -1;
          i = nestedClose;
        } else if (text[i] === '"' || text[i] === "'") {
          const q = text[i];
          i++;
          while (i < len && text[i] !== q) {
            if (text[i] === "\\") i++;
            i++;
          }
        }
        i++;
      }
      continue;
    }
    i++;
  }
  return -1;
}

/**
 * Scans the document text and returns all html`` and raw(``) template regions.
 * Regions are returned in order of appearance. Nested templates are included.
 */
export function findTemplateRegions(
  text: string,
  tabSize = 2,
  allowedTags: readonly string[] = [...TEMPLATE_TAGS],
): TemplateRegion[] {
  const regions: TemplateRegion[] = [];
  const tagSet = new Set(allowedTags.map((t) => t.toLowerCase()));
  scanRegions(text, 0, regions, tabSize, tagSet);
  return regions;
}

function scanRegions(
  text: string,
  baseOffset: number,
  regions: TemplateRegion[],
  tabSize: number,
  tagSet: Set<string>,
): void {
  const len = text.length;
  let i = 0;

  while (i < len) {
    // Skip line comments
    if (text[i] === "/" && text[i + 1] === "/") {
      while (i < len && text[i] !== "\n") i++;
      continue;
    }
    // Skip block comments
    if (text[i] === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < len - 1 && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    // Skip strings
    if (text[i] === '"' || text[i] === "'") {
      const q = text[i];
      i++;
      while (i < len && text[i] !== q) {
        if (text[i] === "\\") i++;
        i++;
      }
      i++;
      continue;
    }

    if (/[a-zA-Z_$]/.test(text[i])) {
      const tagStart = i;
      while (i < len && /[\w$]/.test(text[i])) i++;
      const tag = text.slice(tagStart, i).toLowerCase();

      if (tagSet.has(tag)) {
        let j = i;
        while (j < len && (text[j] === " " || text[j] === "\t")) j++;

        // Determine if this is a tagged template (html`...`) or a
        // function-wrapped template literal (raw(`...`)).
        let isFunctionWrapped = false;
        if (j < len && text[j] === "(") {
          isFunctionWrapped = true;
          j++;
          while (j < len && /\s/.test(text[j])) j++;
        }

        if (j < len && text[j] === "`") {
          const openBacktick = j;
          const innerStart = openBacktick + 1;

          // Compute base indent
          let lineStart = tagStart;
          while (lineStart > 0 && text[lineStart - 1] !== "\n") lineStart--;

          let spaceCount = 0;
          let k = lineStart;
          while (k < tagStart && (text[k] === " " || text[k] === "\t")) {
            spaceCount += text[k] === "\t" ? tabSize : 1;
            k++;
          }
          const baseIndent = Math.round(spaceCount / tabSize);

          const closeBacktick = findTemplateClose(text, innerStart);
          if (closeBacktick === -1) {
            i = j + 1;
            continue;
          }

          const inner = text.slice(innerStart, closeBacktick);
          const innerStartAbs = baseOffset + innerStart;
          const innerEndAbs = baseOffset + closeBacktick;

          scanRegions(inner, innerStartAbs, regions, tabSize, tagSet);

          regions.push({
            tag,
            innerStart: innerStartAbs,
            innerEnd: innerEndAbs,
            inner,
            baseIndent,
          });

          // Skip past the closing `)` for function-wrapped templates
          i = closeBacktick + 1;
          if (isFunctionWrapped) {
            while (i < len && /\s/.test(text[i])) i++;
            if (i < len && text[i] === ")") i++;
          }
          continue;
        }
      }
    }
    i++;
  }
}
