/**
 * schema.ts — Normative schema for Elur Universal `ui`` ` templates.
 *
 * Mirrors the frozen contracts in `@elurjs/universal` (`src/ir/schema.ts` IR v10,
 * `src/ir/semantics.ts` Semantics v3, `src/ir/events.ts` Events v5, and
 * `src/ir/catalog.ts`) without requiring a runtime dependency on `@elurjs/universal`.
 */

export type UiNodeType =
  | "column"
  | "row"
  | "text"
  | "button"
  | "image"
  | "text-input"
  | "switch"
  | "slider"
  | "scroll-view"
  | "list"
  | "platform-view"
  | "canvas"
  | "shell";

export type CapabilityLevel = "exact" | "approx" | "no";

export interface PlatformMatrix {
  web: string;
  android: string;
  linux: string;
  windows: string;
}

export interface CapabilityMatrix {
  web: CapabilityLevel;
  android: CapabilityLevel;
  linux: CapabilityLevel;
  windows: CapabilityLevel;
  note?: string;
}

export interface UiElementSpec {
  name: UiNodeType;
  summary: string;
  selfClosePreferred: boolean;
  platforms: PlatformMatrix;
}

export const UI_ELEMENTS: Readonly<Record<UiNodeType, UiElementSpec>> = {
  column: {
    name: "column",
    summary: "Vertical flex container (`flexDirection: \"column\"` by default).",
    selfClosePreferred: false,
    platforms: {
      web: "`<div>` flex",
      android: "`FrameLayout` positioned by Yoga",
      linux: "`GtkFixed` positioned by Yoga",
      windows: "`Canvas` positioned by Yoga",
    },
  },
  row: {
    name: "row",
    summary: "Horizontal flex container (`flexDirection: \"row\"` by default).",
    selfClosePreferred: false,
    platforms: {
      web: "`<div>` flex",
      android: "`FrameLayout` positioned by Yoga",
      linux: "`GtkFixed` positioned by Yoga",
      windows: "`Canvas` positioned by Yoga",
    },
  },
  text: {
    name: "text",
    summary: "Typography leaf node. Supports reactive interpolations, `as` semantic tag (`h1`..`h6`, `p`, `a`), `spans`, and `maxLines`.",
    selfClosePreferred: false,
    platforms: {
      web: "`<span>` (or semantic `as` tag)",
      android: "`TextView`",
      linux: "`GtkLabel` (word-char wrap)",
      windows: "`TextBlock` (wrap)",
    },
  },
  button: {
    name: "button",
    summary: "Interactive pressable control. Typically wraps a `<text>` child and binds `@press`.",
    selfClosePreferred: false,
    platforms: {
      web: "`<button>`",
      android: "`Button` (Yoga-controlled insets)",
      linux: "`GtkButton`",
      windows: "`Button`",
    },
  },
  image: {
    name: "image",
    summary: "Bitmap/vector image leaf node (`src`, `fallbackSrc`, `label`, `@load`, `@error`).",
    selfClosePreferred: true,
    platforms: {
      web: "`<img>`",
      android: "`ImageView` + Coil 3",
      linux: "`GtkPicture` + libsoup",
      windows: "`Image` + `BitmapImage`",
    },
  },
  "text-input": {
    name: "text-input",
    summary: "Single-line or `multiline` text field with IME composition safety (`value`, `placeholder`, `keyboard`, `enterkey`, `@input`, `@submit`).",
    selfClosePreferred: true,
    platforms: {
      web: "`<input>` / `<textarea>`",
      android: "`ElurEditText` (IME §8.2)",
      linux: "`GtkEntry` / `GtkTextView` + `GtkIMContext`",
      windows: "`TextBox`",
    },
  },
  switch: {
    name: "switch",
    summary: "Boolean/tristate toggle control (`checked`, `variant=\"switch|checkbox|radio\"`, `@change`).",
    selfClosePreferred: true,
    platforms: {
      web: "`<input type=\"checkbox|radio\">`",
      android: "`Switch` / `CheckBox` / `RadioButton`",
      linux: "`GtkSwitch` / `GtkCheckButton`",
      windows: "`ToggleSwitch` / `CheckBox` / `RadioButton`",
    },
  },
  slider: {
    name: "slider",
    summary: "Numeric range control (`value`, `min`, `max`, `@input`, `@change`).",
    selfClosePreferred: true,
    platforms: {
      web: "`<input type=\"range\">`",
      android: "`SeekBar`",
      linux: "`GtkScale`",
      windows: "`Slider`",
    },
  },
  "scroll-view": {
    name: "scroll-view",
    summary: "Scrollable viewport container (`horizontal`, `scrollTop`, `scrollLeft`, `paging`, `refreshing`, `@scroll`, `@refresh`, `@endReached`).",
    selfClosePreferred: false,
    platforms: {
      web: "`<div>` overflow",
      android: "`ElurScrollView`",
      linux: "`GtkScrolledWindow` + `GtkFixed`",
      windows: "`ScrollViewer` + `Canvas`",
    },
  },
  list: {
    name: "list",
    summary: "Keyed/virtualized collection node (usually produced via `${repeat({ ... })}`).",
    selfClosePreferred: false,
    platforms: {
      web: "`<div>` (`data-elur-type=\"list\"`)",
      android: "`ElurListView` → `RecyclerView`",
      linux: "`GtkFixed` (JS window)",
      windows: "`Canvas` (JS window)",
    },
  },
  "platform-view": {
    name: "platform-view",
    summary: "Embedded native host widget registered by a plugin module (`module`, `view`, custom props).",
    selfClosePreferred: true,
    platforms: {
      web: "Registered module DOM view",
      android: "Registered native `View`",
      linux: "`GtkWidget` (`ElurPlatformViewSource`)",
      windows: "— (not wired)",
    },
  },
  canvas: {
    name: "canvas",
    summary: "Declarative 2D draw-list surface (`draw` array of `CanvasCmd`, optional Skia `renderPolicy`).",
    selfClosePreferred: true,
    platforms: {
      web: "`<canvas>` 2D",
      android: "`ElurCanvasView` (Canvas / Skia)",
      linux: "— (ADR-0177)",
      windows: "—",
    },
  },
  shell: {
    name: "shell",
    summary: "Structural navigation viewport (`shellKind=\"stack|tabs|drawer|split\"`, `shellId`, `activeTab`).",
    selfClosePreferred: false,
    platforms: {
      web: "Structural `<div>` / `<nav>`",
      android: "`FrameLayout` / `BottomNavigationView`",
      linux: "`ElurClip` + `GtkFixed`",
      windows: "`Canvas` viewport",
    },
  },
};

export const UI_ELEMENT_NAMES = Object.keys(UI_ELEMENTS) as UiNodeType[];
export const UI_ELEMENT_SET: ReadonlySet<string> = new Set(UI_ELEMENT_NAMES);

export interface HtmlTagMigration {
  replacement: UiNodeType;
  hint: string;
}

export const UI_HTML_TAG_REPLACEMENTS: Readonly<Record<string, HtmlTagMigration>> = {
  div: { replacement: "column", hint: "Use `<column>` or `<row>` for flex layout containers in `ui`` `." },
  section: { replacement: "column", hint: "Use `<column as=\"section\">` for semantic sections in `ui`` `." },
  main: { replacement: "column", hint: "Use `<column as=\"main\">` in `ui`` `." },
  header: { replacement: "row", hint: "Use `<row as=\"header\">` or `<column as=\"header\">` in `ui`` `." },
  footer: { replacement: "column", hint: "Use `<column as=\"footer\">` in `ui`` `." },
  nav: { replacement: "row", hint: "Use `<row as=\"nav\">` or `<column as=\"nav\">` in `ui`` `." },
  article: { replacement: "column", hint: "Use `<column as=\"article\">` in `ui`` `." },
  aside: { replacement: "column", hint: "Use `<column as=\"aside\">` in `ui`` `." },
  form: { replacement: "column", hint: "Use `<column as=\"form\">` in `ui`` `." },
  ul: { replacement: "column", hint: "Use `<column>` or `${repeat(...)}` for lists in `ui`` `." },
  ol: { replacement: "column", hint: "Use `<column>` or `${repeat(...)}` for lists in `ui`` `." },
  li: { replacement: "row", hint: "Use `<row>` or `<column>` for list items in `ui`` `." },
  span: { replacement: "text", hint: "Use `<text>` (or `spans` prop for inline runs) in `ui`` `." },
  p: { replacement: "text", hint: "Use `<text as=\"p\">` or `<text>` in `ui`` `." },
  h1: { replacement: "text", hint: "Use `<text as=\"h1\">` for headings in `ui`` `." },
  h2: { replacement: "text", hint: "Use `<text as=\"h2\">` for headings in `ui`` `." },
  h3: { replacement: "text", hint: "Use `<text as=\"h3\">` for headings in `ui`` `." },
  h4: { replacement: "text", hint: "Use `<text as=\"h4\">` for headings in `ui`` `." },
  h5: { replacement: "text", hint: "Use `<text as=\"h5\">` for headings in `ui`` `." },
  h6: { replacement: "text", hint: "Use `<text as=\"h6\">` for headings in `ui`` `." },
  label: { replacement: "text", hint: "Use `<text>` or the `label` semantic prop on controls in `ui`` `." },
  strong: { replacement: "text", hint: "Use `<text style=${{ fontWeight: \"bold\" }}>` or `spans` in `ui`` `." },
  em: { replacement: "text", hint: "Use `<text style=${{ fontStyle: \"italic\" }}>` or `spans` in `ui`` `." },
  a: { replacement: "text", hint: "Use `<text href=\"...\">` or `<row as=\"a\" href=\"...\">` in `ui`` ` (ADR-0133)." },
  img: { replacement: "image", hint: "Use `<image src=\"...\" label=\"...\" />` in `ui`` `." },
  input: { replacement: "text-input", hint: "Use `<text-input />`, `<switch />`, or `<slider />` in `ui`` `." },
  textarea: { replacement: "text-input", hint: "Use `<text-input multiline />` in `ui`` `." },
};

export interface UiEventSpec {
  name: string;
  defaultClass: "discrete" | "continuous";
  payload: string;
  description: string;
  capability: CapabilityMatrix;
}

export const UI_EVENTS: Readonly<Record<string, UiEventSpec>> = {
  press: {
    name: "press",
    defaultClass: "discrete",
    payload: "{ key?: string }",
    description: "Primary activation intent (click, Enter/Space, tap). Includes `key` inside host-materialized `repeat({ template })` rows.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  longPress: {
    name: "longPress",
    defaultClass: "discrete",
    payload: "{ x: number; y: number }",
    description: "Sustained press / hold gesture. Suppresses trailing `press` when consumed.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  hover: {
    name: "hover",
    defaultClass: "continuous",
    payload: "Record<string, never>",
    description: "Pointer enters the node (mouse, trackpad, stylus).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  focus: {
    name: "focus",
    defaultClass: "discrete",
    payload: "Record<string, never>",
    description: "Node gains focus.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  blur: {
    name: "blur",
    defaultClass: "discrete",
    payload: "Record<string, never>",
    description: "Node loses focus.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  contextMenu: {
    name: "contextMenu",
    defaultClass: "discrete",
    payload: "{ x: number; y: number }",
    description: "Context menu activation (secondary click / context gesture).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  shortcut: {
    name: "shortcut",
    defaultClass: "discrete",
    payload: "{ combo: string }",
    description: "Window-scoped keyboard shortcut paired with the `shortcut=\"Mod+S\"` prop (ADR-0179).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  pan: {
    name: "pan",
    defaultClass: "continuous",
    payload: "{ phase: \"start\" | \"move\" | \"end\" | \"cancel\"; x: number; y: number; dx: number; dy: number }",
    description: "Continuous drag gesture in logical coordinates. Supports `.worklet`.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  scroll: {
    name: "scroll",
    defaultClass: "continuous",
    payload: "{ y: number; x?: number; vh: number; vw?: number; ch?: number; cw?: number; ty?: number; node?: number }",
    description: "Continuous scroll offset and viewport/content dimensions on `scroll-view` or `list`. Supports `.worklet`.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  input: {
    name: "input",
    defaultClass: "continuous",
    payload: "{ text: string; progress?: number; composing: boolean }",
    description: "IME composition-safe value change per keystroke (`text-input`) or drag tick (`slider` `progress`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  composition: {
    name: "composition",
    defaultClass: "discrete",
    payload: "{ phase: \"start\" | \"update\" | \"end\"; text: string }",
    description: "IME composition lifecycle phases on `text-input` (ADR-0109).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  change: {
    name: "change",
    defaultClass: "discrete",
    payload: "{ checked: boolean }",
    description: "Committed value/toggle state change (`switch`, `slider`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  select: {
    name: "select",
    defaultClass: "discrete",
    payload: "{ start: number; end: number }",
    description: "Text selection / caret range change on `text-input` (ADR-0021).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  submit: {
    name: "submit",
    defaultClass: "discrete",
    payload: "{ text: string }",
    description: "Primary IME action or physical Enter on single-line `text-input` (never fires mid-composition).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  action: {
    name: "action",
    defaultClass: "discrete",
    payload: "{ action: string }",
    description: "Custom accessibility action invoked by assistive tech (`actions` semantic prop, ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "no" },
  },
  pointer: {
    name: "pointer",
    defaultClass: "continuous",
    payload: "{ phase: \"enter\" | \"leave\" | \"move\"; x: number; y: number }",
    description: "Desktop/stylus pointer enter, move, and leave coordinates relative to the node (ADR-0159).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  key: {
    name: "key",
    defaultClass: "discrete",
    payload: "{ key: string; ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean }",
    description: "Physical key press normalized to `KeyboardEvent.key` vocabulary (ADR-0159).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  refresh: {
    name: "refresh",
    defaultClass: "discrete",
    payload: "Record<string, never>",
    description: "Pull-to-refresh gesture triggered on `scroll-view` or `list` (ADR-0216).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  endReached: {
    name: "endReached",
    defaultClass: "discrete",
    payload: "{ y?: number; ch?: number; distanceFromEnd?: number }",
    description: "Infinite-scroll threshold reached on `scroll-view` or `list` (`endReachedThreshold`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  load: {
    name: "load",
    defaultClass: "discrete",
    payload: "{ width?: number; height?: number; fallback?: boolean }",
    description: "Resource loaded successfully on `<image>` (ADR-0204).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "approx" },
  },
  error: {
    name: "error",
    defaultClass: "discrete",
    payload: "{ message?: string; fallback?: boolean }",
    description: "Unrecoverable resource load failure on `<image>` (ADR-0204).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "exact" },
  },
  pinch: {
    name: "pinch",
    defaultClass: "continuous",
    payload: "{ phase: \"start\" | \"move\" | \"end\" | \"cancel\"; scale: number; focalX: number; focalY: number }",
    description: "Two-finger multi-touch scale gesture (ADR-0196). Supports `.worklet`.",
    capability: { web: "approx", android: "approx", linux: "approx", windows: "approx" },
  },
};

export const UI_EVENT_NAMES = Object.keys(UI_EVENTS);
export const UI_EVENT_SET: ReadonlySet<string> = new Set(UI_EVENT_NAMES);

export const UI_DOM_EVENT_ALIASES: Readonly<Record<string, string>> = {
  click: "press",
  dblclick: "press",
  tap: "press",
  longpress: "longPress",
  contextmenu: "contextMenu",
  endreached: "endReached",
  keydown: "key",
  keyup: "key",
  keypress: "key",
  mouseenter: "hover",
  mouseover: "hover",
  pointerenter: "pointer",
  pointerleave: "pointer",
  pointermove: "pointer",
  pointerdown: "press",
  drag: "pan",
  touchmove: "pan",
};

export const UI_MODIFIERS = ["worklet"] as const;
export const UI_MODIFIER_HELP: Readonly<Record<string, string>> = {
  worklet:
    "Executes the handler in the UI-thread worklet context (`kind: \"worklet\"`) and forces `continuous` frame-coalesced delivery (ADR-0025, §6.3.3).",
};

export type UiPropCategory = "directive" | "semantics" | "prop";
export type UiPropValueKind =
  | "string"
  | "number"
  | "boolean"
  | "enum"
  | "style"
  | "stateStyle"
  | "expr";

export interface UiPropSpec {
  name: string;
  category: UiPropCategory;
  valueKind: UiPropValueKind;
  enumValues?: readonly string[];
  /** Strict enum check when static string literal is provided (false for open hints like `as` or `role`). */
  strictEnum?: boolean;
  /** Applicable elements; undefined means valid on all IR elements. */
  elements?: readonly UiNodeType[];
  description: string;
  capability?: CapabilityMatrix;
}

export const UI_PROPS: Readonly<Record<string, UiPropSpec>> = {
  // Universal authoring / structural attributes
  id: {
    name: "id",
    category: "directive",
    valueKind: "string",
    description: "Stable node identifier used for debugging, SDUI diagnostics, `data-elur-name`, and scroll restoration (ADR-0148).",
  },
  style: {
    name: "style",
    category: "directive",
    valueKind: "style",
    description: "Portable strict-flexbox style object (`style=${{ gap: 12, padding: 16 }}`). Individual keys accept Signals or `() => value`.",
  },
  stateStyle: {
    name: "stateStyle",
    category: "directive",
    valueKind: "stateStyle",
    description: "Zero-bridge visual state overrides (`pressed`, `hovered`, `focused`, `selected`, `disabled`) using visual/compositor style keys (ADR-0131).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "no" },
  },
  ref: {
    name: "ref",
    category: "directive",
    valueKind: "expr",
    description: "Binds a `NodeRef` (`createNodeRef()`) for imperative measurement (`measureInWindow`) without touching host views (ADR-0202).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  dragFx: {
    name: "dragFx",
    category: "directive",
    valueKind: "expr",
    description: "UI-thread gesture worklet driven directly by native touch/drag deltas without waking the JS thread (ADR-0087).",
  },
  animate: {
    name: "animate",
    category: "directive",
    valueKind: "expr",
    description: "Declarative enter/update keyframe `AnimationSpec` (`{ keyframes, duration, easing, iterations, fill }`, ADR-0023).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "no" },
  },
  "animate-exit": {
    name: "animate-exit",
    category: "directive",
    valueKind: "expr",
    description: "Declarative exit `AnimationSpec` played before node removal (`delete-node`, ADR-0023).",
    capability: { web: "approx", android: "approx", linux: "approx", windows: "no" },
  },
  as: {
    name: "as",
    category: "directive",
    valueKind: "enum",
    enumValues: [
      "h1", "h2", "h3", "h4", "h5", "h6",
      "p", "span", "a", "section", "nav", "main",
      "header", "footer", "article", "aside", "form",
      "label", "strong", "em", "code", "div",
    ],
    strictEnum: false,
    description: "Semantic tag materialization (`h1`..`h6` map to accessibility heading levels natively and HTML tags on Web, ADR-0049).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  dir: {
    name: "dir",
    category: "directive",
    valueKind: "enum",
    enumValues: ["ltr", "rtl"],
    strictEnum: true,
    description: "Layout and text directionality (`ltr` | `rtl`, ADR-0071).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  href: {
    name: "href",
    category: "directive",
    valueKind: "string",
    description: "Universal link destination: internal paths push to router, external URLs invoke `ElurBridge.openUrl`; implies `as=\"a\"` on Web (ADR-0133).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  sticky: {
    name: "sticky",
    category: "directive",
    valueKind: "boolean",
    description: "Pins node to the top edge of its ancestor `scroll-view` (`true` = 0 or numeric logical offset, ADR-0150).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "approx" },
  },
  shortcut: {
    name: "shortcut",
    category: "directive",
    valueKind: "string",
    description: "Key combination for `@shortcut` (`\"Mod+S\"`, `\"Ctrl+Shift+K\"`, `\"Escape\"`, ADR-0179).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  safeArea: {
    name: "safeArea",
    category: "directive",
    valueKind: "boolean",
    description: "Applies reactive safe-area padding from host `windowInsets` (ADR-0196).",
    capability: { web: "approx", android: "approx", linux: "approx", windows: "approx" },
  },
  keyboardAvoiding: {
    name: "keyboardAvoiding",
    category: "directive",
    valueKind: "boolean",
    description: "Applies reactive bottom padding from `windowInsets.imeBottom` when soft keyboard is open (ADR-0196).",
    capability: { web: "approx", android: "approx", linux: "approx", windows: "approx" },
  },
  layoutParams: {
    name: "layoutParams",
    category: "directive",
    valueKind: "expr",
    description: "Opaque configuration object for custom subtree layout delegates (`style={{ layout: \"masonry\" }}`, ADR-0122).",
    capability: { web: "approx", android: "exact", linux: "approx", windows: "approx" },
  },

  // Normative Semantics v3 (`update-semantics`, opcode 24 — ADR-0108/0117/0152)
  label: {
    name: "label",
    category: "semantics",
    valueKind: "string",
    description: "Accessible name (`alt` on web `<img>`, `aria-label` elsewhere, `contentDescription` on Android, `AutomationProperties.Name` on Windows).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "exact" },
  },
  accessible: {
    name: "accessible",
    category: "semantics",
    valueKind: "boolean",
    description: "Set `false` to hide decorative nodes from the accessibility tree (`aria-hidden=\"true\"` / `IMPORTANT_FOR_ACCESSIBILITY_NO`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  role: {
    name: "role",
    category: "semantics",
    valueKind: "enum",
    enumValues: [
      "button", "link", "heading", "img", "checkbox", "radio", "switch",
      "slider", "tab", "tablist", "tabpanel", "dialog", "alert", "status",
      " region", "navigation", "main", "banner", "contentinfo", "search",
      "list", "listitem", "progressbar",
    ].map((s) => s.trim()),
    strictEnum: false,
    description: "Explicit ARIA/accessibility role independent of visual primitive.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  live: {
    name: "live",
    category: "semantics",
    valueKind: "enum",
    enumValues: ["polite", "assertive"],
    strictEnum: true,
    description: "Accessibility live region announcement policy (`\"polite\"` | `\"assertive\"`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  checked: {
    name: "checked",
    category: "semantics",
    valueKind: "enum",
    enumValues: ["mixed"],
    strictEnum: false,
    description: "Checked state (`boolean | \"mixed\"`) materializing both widget state (`<switch>`) and accessibility state (ADR-0117/0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  selected: {
    name: "selected",
    category: "semantics",
    valueKind: "boolean",
    description: "Selected state (`aria-selected` / `View.isSelected` / UIA `SelectionItem`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  disabled: {
    name: "disabled",
    category: "semantics",
    valueKind: "boolean",
    description: "Disables interaction, focus, and announces disabled state across all hosts.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  hint: {
    name: "hint",
    category: "semantics",
    valueKind: "string",
    description: "Auxiliary accessibility description read after `label` (`aria-description` / `hintText` / UIA `HelpText`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  focused: {
    name: "focused",
    category: "semantics",
    valueKind: "boolean",
    description: "Programmatic focus control (`true` requests focus, `false` blurs, ADR-0117).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  focusable: {
    name: "focusable",
    category: "semantics",
    valueKind: "boolean",
    description: "Controls keyboard/D-pad tab focusability (`tabindex` / `View.isFocusable` / `IsTabStop`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  expanded: {
    name: "expanded",
    category: "semantics",
    valueKind: "boolean",
    description: "Disclosure / accordion expanded state (`aria-expanded` / TalkBack expand-collapse actions / UIA `ExpandCollapse`, ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  invalid: {
    name: "invalid",
    category: "semantics",
    valueKind: "enum",
    enumValues: ["grammar", "spelling"],
    strictEnum: false,
    description: "Validation error state (`boolean | \"grammar\" | \"spelling\"`, ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  required: {
    name: "required",
    category: "semantics",
    valueKind: "boolean",
    description: "Marks form control as required (ADR-0152).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "exact" },
  },
  valueMin: {
    name: "valueMin",
    category: "semantics",
    valueKind: "number",
    description: "Minimum accessible range value for custom range widgets (ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  valueMax: {
    name: "valueMax",
    category: "semantics",
    valueKind: "number",
    description: "Maximum accessible range value for custom range widgets (ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  valueNow: {
    name: "valueNow",
    category: "semantics",
    valueKind: "number",
    description: "Current accessible range value for custom range widgets (ADR-0152).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  valueText: {
    name: "valueText",
    category: "semantics",
    valueKind: "string",
    description: "Human-readable range value text, e.g. `\"3 of 5 stars\"` (ADR-0152).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "exact" },
  },
  actions: {
    name: "actions",
    category: "semantics",
    valueKind: "string",
    description: "Custom accessibility actions CSV `\"id|Label,id2|Label2\"`, dispatched via `@action` (ADR-0152).",
    capability: { web: "no", android: "exact", linux: "approx", windows: "no" },
  },

  // Element-specific props
  spans: {
    name: "spans",
    category: "prop",
    valueKind: "expr",
    elements: ["text"],
    description: "Inline styled/linked UTF-16 text runs `Array<{ start, end, style?, href? }>` on `<text>` (ADR-0147).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  maxLines: {
    name: "maxLines",
    category: "prop",
    valueKind: "number",
    elements: ["text"],
    description: "Maximum visible lines on `<text>` before truncation (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "exact" },
  },
  textOverflow: {
    name: "textOverflow",
    category: "prop",
    valueKind: "enum",
    enumValues: ["ellipsis", "clip"],
    strictEnum: true,
    elements: ["text"],
    description: "Line truncation mode on `<text>` (`\"ellipsis\"` | `\"clip\"`, ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "exact" },
  },
  selectable: {
    name: "selectable",
    category: "prop",
    valueKind: "boolean",
    elements: ["text"],
    description: "Allows user text selection on `<text>` (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  src: {
    name: "src",
    category: "prop",
    valueKind: "string",
    elements: ["image"],
    description: "Image URL or `data:` URI on `<image>`.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  fallbackSrc: {
    name: "fallbackSrc",
    category: "prop",
    valueKind: "string",
    elements: ["image"],
    description: "Fallback image URL used automatically if primary `src` fails to load (ADR-0204).",
    capability: { web: "exact", android: "approx", linux: "exact", windows: "exact" },
  },
  placeholder: {
    name: "placeholder",
    category: "prop",
    valueKind: "string",
    elements: ["text-input"],
    description: "Placeholder text shown when `<text-input>` is empty.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  value: {
    name: "value",
    category: "prop",
    valueKind: "expr",
    elements: ["text-input", "slider"],
    description: "Controlled value (`string` on `<text-input>`, `number` on `<slider>`).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  keyboard: {
    name: "keyboard",
    category: "prop",
    valueKind: "enum",
    enumValues: [
      "default", "email", "number", "decimal", "phone",
      "url", "password", "date", "time", "datetime",
    ],
    strictEnum: true,
    elements: ["text-input"],
    description: "Portable input/keyboard intent mapped to native `InputType`/`inputmode` (ADR-0021).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  enterkey: {
    name: "enterkey",
    category: "prop",
    valueKind: "enum",
    enumValues: ["done", "go", "next", "search", "send"],
    strictEnum: true,
    elements: ["text-input"],
    description: "IME action key label on `<text-input>` (`\"done\" | \"go\" | \"next\" | \"search\" | \"send\"`, ADR-0021).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "approx" },
  },
  autocomplete: {
    name: "autocomplete",
    category: "prop",
    valueKind: "enum",
    enumValues: [
      "off", "on", "name", "email", "username", "new-password",
      "current-password", "one-time-code", "tel", "street-address",
      "postal-code", "cc-number",
    ],
    strictEnum: false,
    elements: ["text-input"],
    description: "Autofill hint token on `<text-input>` (ADR-0021).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "approx" },
  },
  maxlength: {
    name: "maxlength",
    category: "prop",
    valueKind: "number",
    elements: ["text-input"],
    description: "Maximum UTF-16 code units allowed in `<text-input>`.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  selection: {
    name: "selection",
    category: "prop",
    valueKind: "expr",
    elements: ["text-input"],
    description: "Programmatic caret/selection range `{ start: number; end: number }` on `<text-input>`.",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "approx" },
  },
  multiline: {
    name: "multiline",
    category: "prop",
    valueKind: "boolean",
    elements: ["text-input"],
    description: "Enables multi-line text entry (`<textarea>` on Web, multi-line `EditText`/`GtkTextView`/`AcceptsReturn`, ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  rows: {
    name: "rows",
    category: "prop",
    valueKind: "number",
    elements: ["text-input"],
    description: "Initial visible line count for `<text-input multiline>` (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  readOnly: {
    name: "readOnly",
    category: "prop",
    valueKind: "boolean",
    elements: ["text-input"],
    description: "Makes `<text-input>` non-editable while preserving focus and selection (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "exact" },
  },
  autoCapitalize: {
    name: "autoCapitalize",
    category: "prop",
    valueKind: "enum",
    enumValues: ["none", "sentences", "words", "characters"],
    strictEnum: true,
    elements: ["text-input"],
    description: "Soft-keyboard auto-capitalization mode on `<text-input>` (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "no" },
  },
  spellcheck: {
    name: "spellcheck",
    category: "prop",
    valueKind: "boolean",
    elements: ["text-input"],
    description: "Enables or disables spellcheck on `<text-input>` (ADR-0201).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  variant: {
    name: "variant",
    category: "prop",
    valueKind: "enum",
    enumValues: ["switch", "checkbox", "radio"],
    strictEnum: true,
    elements: ["switch"],
    description: "Control presentation variant on `<switch>` (`\"switch\" | \"checkbox\" | \"radio\"`, ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  min: {
    name: "min",
    category: "prop",
    valueKind: "number",
    elements: ["slider"],
    description: "Minimum numeric bound on `<slider>`.",
    capability: { web: "approx", android: "exact", linux: "exact", windows: "approx" },
  },
  max: {
    name: "max",
    category: "prop",
    valueKind: "number",
    elements: ["slider"],
    description: "Maximum numeric bound on `<slider>`.",
    capability: { web: "approx", android: "exact", linux: "exact", windows: "approx" },
  },
  horizontal: {
    name: "horizontal",
    category: "prop",
    valueKind: "boolean",
    elements: ["scroll-view", "list"],
    description: "Switches scroll/collection axis to horizontal on `<scroll-view>` or `<list>` (ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  scrollTop: {
    name: "scrollTop",
    category: "prop",
    valueKind: "number",
    elements: ["scroll-view", "list"],
    description: "Logical vertical scroll offset on `<scroll-view>` or `<list>` (ADR-0148).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  scrollLeft: {
    name: "scrollLeft",
    category: "prop",
    valueKind: "number",
    elements: ["scroll-view", "list"],
    description: "Logical horizontal scroll offset on `<scroll-view>` or `<list>` (ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  paging: {
    name: "paging",
    category: "prop",
    valueKind: "boolean",
    elements: ["scroll-view", "list"],
    description: "Snaps scroll settles to viewport page multiples (ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "approx", windows: "approx" },
  },
  inverted: {
    name: "inverted",
    category: "prop",
    valueKind: "boolean",
    elements: ["scroll-view", "list"],
    description: "Anchors feed/chat scroll direction from the trailing end (ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  refreshing: {
    name: "refreshing",
    category: "prop",
    valueKind: "boolean",
    elements: ["scroll-view", "list"],
    description: "Controls the active pull-to-refresh indicator state (ADR-0216).",
    capability: { web: "exact", android: "approx", linux: "approx", windows: "approx" },
  },
  endReachedThreshold: {
    name: "endReachedThreshold",
    category: "prop",
    valueKind: "number",
    elements: ["scroll-view", "list"],
    description: "Relative viewport threshold `[0..1]` for firing `@endReached` (ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  columns: {
    name: "columns",
    category: "prop",
    valueKind: "number",
    elements: ["list"],
    description: "Multi-column grid count on `<list>` (CSS Grid / `GridLayoutManager` / Yoga wrap, ADR-0216).",
    capability: { web: "exact", android: "exact", linux: "exact", windows: "exact" },
  },
  draw: {
    name: "draw",
    category: "prop",
    valueKind: "expr",
    elements: ["canvas"],
    description: "Serializable array of `CanvasCmd` operations (`clear`, `rect`, `circle`, `arc`, `line`, `path`, `text`, transforms, ADR-0020).",
    capability: { web: "exact", android: "exact", linux: "no", windows: "no" },
  },
  renderPolicy: {
    name: "renderPolicy",
    category: "prop",
    valueKind: "enum",
    enumValues: ["auto", "native", "custom"],
    strictEnum: true,
    elements: ["canvas", "list"],
    description: "Rendering surface selector (`\"auto\" | \"native\" | \"custom\"` Skia, ADR-0009/0123).",
    capability: { web: "approx", android: "exact", linux: "approx", windows: "approx" },
  },
  module: {
    name: "module",
    category: "prop",
    valueKind: "string",
    elements: ["platform-view"],
    description: "Plugin module namespace for `<platform-view>`, e.g. `\"elur.camera\"` (§6.2).",
  },
  view: {
    name: "view",
    category: "prop",
    valueKind: "string",
    elements: ["platform-view"],
    description: "View identifier within `module` for `<platform-view>`, e.g. `\"preview\"` (§6.2).",
  },
  url: {
    name: "url",
    category: "prop",
    valueKind: "string",
    elements: ["platform-view"],
    description: "Target URL for webview platform-views.",
    capability: { web: "no", android: "exact", linux: "no", windows: "no" },
  },
  shellKind: {
    name: "shellKind",
    category: "prop",
    valueKind: "enum",
    enumValues: ["stack", "tabs", "drawer", "split"],
    strictEnum: true,
    elements: ["shell"],
    description: "Navigation shell topology (`\"stack\" | \"tabs\" | \"drawer\" | \"split\"`, ADR-0011).",
  },
  shellId: {
    name: "shellId",
    category: "prop",
    valueKind: "string",
    elements: ["shell"],
    description: "Shell instance identifier referenced by navigation ops (ADR-0011).",
  },
  activeTab: {
    name: "activeTab",
    category: "prop",
    valueKind: "string",
    elements: ["shell"],
    description: "Active tab id on `<shell shellKind=\"tabs\">` (ADR-0075).",
    capability: { web: "approx", android: "exact", linux: "no", windows: "no" },
  },
};

export const UI_PROP_NAMES = Object.keys(UI_PROPS);
export const UI_PROP_SET: ReadonlySet<string> = new Set(UI_PROP_NAMES);

export interface UiPropAlias {
  replacement?: string;
  message: string;
}

export const UI_PROP_ALIASES: Readonly<Record<string, UiPropAlias>> = {
  class: {
    message: "`ui`` ` does not use CSS classes (`class`). Use `style=${{ ... }}` instead.",
  },
  className: {
    message: "`ui`` ` does not use `className`. Use `style=${{ ... }}` instead.",
  },
  show: {
    message: "`show` is an `html`` ` directive. In `ui`` `, bind `style=${{ display: () => cond ? \"flex\" : \"none\" }}` or `${() => cond ? ui`...` : null}`.",
  },
  hide: {
    message: "`hide` is an `html`` ` directive. In `ui`` `, bind `style=${{ display: () => cond ? \"none\" : \"flex\" }}` or `${() => cond ? null : ui`...`}`.",
  },
  alt: {
    replacement: "label",
    message: "In `ui`` `, use `label` instead of `alt` (materializes `alt` on Web `<img>` and `contentDescription` on Android).",
  },
  "aria-label": {
    replacement: "label",
    message: "In `ui`` `, use the portable semantic prop `label` instead of `aria-label`.",
  },
  "aria-hidden": {
    replacement: "accessible",
    message: "In `ui`` `, use `accessible=${false}` instead of `aria-hidden`.",
  },
  "aria-live": {
    replacement: "live",
    message: "In `ui`` `, use the semantic prop `live` (`\"polite\"` | `\"assertive\"`) instead of `aria-live`.",
  },
  "aria-expanded": {
    replacement: "expanded",
    message: "In `ui`` `, use the semantic prop `expanded` instead of `aria-expanded`.",
  },
  "aria-selected": {
    replacement: "selected",
    message: "In `ui`` `, use the semantic prop `selected` instead of `aria-selected`.",
  },
  "aria-disabled": {
    replacement: "disabled",
    message: "In `ui`` `, use the semantic prop `disabled` instead of `aria-disabled`.",
  },
  "aria-invalid": {
    replacement: "invalid",
    message: "In `ui`` `, use the semantic prop `invalid` instead of `aria-invalid`.",
  },
  "aria-required": {
    replacement: "required",
    message: "In `ui`` `, use the semantic prop `required` instead of `aria-required`.",
  },
  tabindex: {
    replacement: "focusable",
    message: "In `ui`` `, use `focusable` instead of `tabindex`.",
  },
  tabIndex: {
    replacement: "focusable",
    message: "In `ui`` `, use `focusable` instead of `tabIndex`.",
  },
  maxLength: {
    replacement: "maxlength",
    message: "Prop is lowercase `maxlength` in `ui`` `.",
  },
  enterKey: {
    replacement: "enterkey",
    message: "Prop is lowercase `enterkey` in `ui`` `.",
  },
  enterKeyHint: {
    replacement: "enterkey",
    message: "Use `enterkey` in `ui`` ` (`\"done\" | \"go\" | \"next\" | \"search\" | \"send\"`).",
  },
  autoComplete: {
    replacement: "autocomplete",
    message: "Prop is lowercase `autocomplete` in `ui`` `.",
  },
  spellCheck: {
    replacement: "spellcheck",
    message: "Prop is lowercase `spellcheck` in `ui`` `.",
  },
  readonly: {
    replacement: "readOnly",
    message: "Prop is camelCase `readOnly` in `ui`` `.",
  },
  autocapitalize: {
    replacement: "autoCapitalize",
    message: "Prop is camelCase `autoCapitalize` in `ui`` `.",
  },
  maxlines: {
    replacement: "maxLines",
    message: "Prop is camelCase `maxLines` in `ui`` `.",
  },
  numberOfLines: {
    replacement: "maxLines",
    message: "Use `maxLines` instead of `numberOfLines` in `ui`` `.",
  },
  ellipsizeMode: {
    replacement: "textOverflow",
    message: "Use `textOverflow=\"ellipsis\"` instead of `ellipsizeMode` in `ui`` `.",
  },
};

// ── Portable Style Vocabulary (77 keys, STRICT_FLEXBOX_KEYS) ────────────────

export type StyleValueKind =
  | "dim-auto"
  | "dim"
  | "number"
  | "string"
  | "enum"
  | "fontWeight";

export interface UiStyleKeySpec {
  name: string;
  group: string;
  route: string;
  valueKind: StyleValueKind;
  enumValues?: readonly string[];
  inStateStyle: boolean;
  description: string;
}

export const STATE_STYLE_NAMES = [
  "pressed",
  "hovered",
  "focused",
  "selected",
  "disabled",
] as const;

export const STATE_STYLE_NAME_SET: ReadonlySet<string> = new Set(STATE_STYLE_NAMES);

const STATE_STYLE_KEY_SET: ReadonlySet<string> = new Set([
  "color", "backgroundColor", "backgroundGradient", "opacity", "cursor",
  "borderColor", "borderWidth", "borderRadius",
  "borderTopLeftRadius", "borderTopRightRadius",
  "borderBottomRightRadius", "borderBottomLeftRadius",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "borderInlineStartWidth", "borderInlineEndWidth",
  "borderBlockStartWidth", "borderBlockEndWidth",
  "textDecoration", "fontWeight", "fontStyle", "letterSpacing",
  "translateX", "translateY", "scaleX", "scaleY", "rotate",
]);

const STYLE_ENUMS: Readonly<Record<string, readonly string[]>> = {
  flexDirection: ["row", "column", "row-reverse", "column-reverse"],
  flexWrap: ["wrap", "nowrap"],
  justifyContent: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
  alignItems: ["flex-start", "center", "flex-end", "stretch", "baseline"],
  alignSelf: ["flex-start", "center", "flex-end", "stretch", "baseline"],
  alignContent: ["flex-start", "center", "flex-end", "stretch", "space-between", "space-around", "space-evenly", "baseline"],
  position: ["relative", "absolute", "static"],
  display: ["flex", "none", "contents"],
  boxSizing: ["border-box", "content-box"],
  direction: ["ltr", "rtl"],
  overflow: ["visible", "hidden", "scroll", "auto"],
  fontStyle: ["normal", "italic"],
  textAlign: ["auto", "left", "right", "center", "justify", "start", "end"],
  textTransform: ["none", "uppercase", "lowercase", "capitalize"],
  textDecoration: ["none", "underline", "line-through"],
  borderStyle: ["solid", "dashed", "dotted", "none"],
  objectFit: ["cover", "contain", "fill", "scale-down", "none"],
};

const DIM_AUTO_KEYS = new Set([
  "width", "height", "flexBasis",
  "margin", "marginTop", "marginRight", "marginBottom", "marginLeft",
  "marginInline", "marginInlineStart", "marginInlineEnd",
  "marginBlock", "marginBlockStart", "marginBlockEnd",
]);

const DIM_NO_AUTO_KEYS = new Set([
  "minWidth", "maxWidth", "minHeight", "maxHeight",
  "padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "paddingInline", "paddingInlineStart", "paddingInlineEnd",
  "paddingBlock", "paddingBlockStart", "paddingBlockEnd",
  "top", "right", "bottom", "left",
  "inset", "insetInlineStart", "insetInlineEnd",
  "insetBlockStart", "insetBlockEnd",
]);

const NUM_ONLY_KEYS = new Set([
  "gap", "rowGap", "columnGap", "flex", "flexGrow", "flexShrink", "zIndex",
  "aspectRatio", "fontSize", "lineHeight", "letterSpacing",
  "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
  "borderBottomRightRadius", "borderBottomLeftRadius",
  "borderWidth", "borderTopWidth", "borderRightWidth",
  "borderBottomWidth", "borderLeftWidth", "borderInlineStartWidth",
  "borderInlineEndWidth", "borderBlockStartWidth", "borderBlockEndWidth",
  "opacity", "translateX", "translateY", "scaleX", "scaleY", "rotate",
]);

const RAW_STYLE_GROUPS: ReadonlyArray<{
  group: string;
  route: string;
  keys: readonly string[];
  note: string;
}> = [
  {
    group: "Dimensions",
    route: "Yoga / CSS",
    keys: ["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "boxSizing", "direction"],
    note: "Logical units (number = px/dp) or percentage `\"<n>%\"`.",
  },
  {
    group: "Flexbox",
    route: "Yoga / CSS",
    keys: [
      "flexDirection", "flexWrap", "alignItems", "alignSelf", "justifyContent",
      "alignContent", "flexGrow", "flexShrink", "flexBasis", "gap", "rowGap",
      "columnGap", "flex",
    ],
    note: "Strict Flexbox layout resolved identically by Yoga C++ and CSS.",
  },
  {
    group: "Aspect Ratio",
    route: "Yoga / CSS",
    keys: ["aspectRatio"],
    note: "Width / height numeric ratio (ADR-0118).",
  },
  {
    group: "Spacing",
    route: "Yoga / CSS",
    keys: [
      "padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "paddingInline", "paddingInlineStart", "paddingInlineEnd",
      "paddingBlock", "paddingBlockStart", "paddingBlockEnd",
      "margin", "marginTop", "marginRight", "marginBottom", "marginLeft",
      "marginInline", "marginInlineStart", "marginInlineEnd",
      "marginBlock", "marginBlockStart", "marginBlockEnd",
    ],
    note: "Physical and logical (`Inline*`/`Block*`) spacing in logical units or `\"<n>%\"`.",
  },
  {
    group: "Positioning",
    route: "Yoga + Applier",
    keys: [
      "position", "top", "right", "bottom", "left", "zIndex",
      "inset", "insetInlineStart", "insetInlineEnd", "insetBlockStart", "insetBlockEnd",
      "display", "overflow",
    ],
    note: "`position: \"relative\"` is the default containing block across hosts.",
  },
  {
    group: "Layout Delegate",
    route: "Backend",
    keys: ["layout"],
    note: "Subtree layout delegate name (e.g. `\"masonry\"`), configured via `layoutParams` (ADR-0122).",
  },
  {
    group: "Typography & Color",
    route: "Applier",
    keys: [
      "color", "backgroundColor", "fontSize", "fontWeight", "lineHeight",
      "fontFamily", "fontStyle", "textTransform", "textAlign",
      "textDecoration", "letterSpacing",
    ],
    note: "`lineHeight` is a unitless multiplier (ADR-0140); `fontSize` is logical px/sp.",
  },
  {
    group: "Visual",
    route: "Applier",
    keys: ["opacity", "boxShadow", "objectFit", "backgroundGradient", "cursor", "accentColor"],
    note: "Visual surface properties applied without triggering layout. `accentColor` tints the native interactive control (slider/checkbox/switch) — CSS accent-color on web, tintList on Android, per-node CSS on Linux (ADR-0225).",
  },
  {
    group: "Borders",
    route: "Yoga + Applier",
    keys: [
      "borderRadius", "borderTopLeftRadius", "borderTopRightRadius",
      "borderBottomRightRadius", "borderBottomLeftRadius",
      "borderWidth", "borderColor", "borderStyle",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
      "borderInlineStartWidth", "borderInlineEndWidth",
      "borderBlockStartWidth", "borderBlockEndWidth",
    ],
    note: "Yoga reserves per-edge border widths; hosts render radii and strokes (ADR-0131).",
  },
  {
    group: "Transforms",
    route: "Compositor",
    keys: ["translateX", "translateY", "scaleX", "scaleY", "rotate"],
    note: "Post-layout compositor transforms (`translateX/Y` logical units, `rotate` degrees, ADR-0038).",
  },
];

function classifyStyleValue(key: string): StyleValueKind {
  if (key in STYLE_ENUMS) return "enum";
  if (key === "fontWeight") return "fontWeight";
  if (DIM_AUTO_KEYS.has(key)) return "dim-auto";
  if (DIM_NO_AUTO_KEYS.has(key)) return "dim";
  if (NUM_ONLY_KEYS.has(key)) return "number";
  return "string";
}

function buildStyleMap(): Record<string, UiStyleKeySpec> {
  const out: Record<string, UiStyleKeySpec> = {};
  for (const g of RAW_STYLE_GROUPS) {
    for (const key of g.keys) {
      const valueKind = classifyStyleValue(key);
      out[key] = {
        name: key,
        group: g.group,
        route: g.route,
        valueKind,
        enumValues: STYLE_ENUMS[key],
        inStateStyle: STATE_STYLE_KEY_SET.has(key),
        description: g.note,
      };
    }
  }
  return out;
}

export const UI_STYLE_KEYS: Readonly<Record<string, UiStyleKeySpec>> = buildStyleMap();
export const UI_STYLE_KEY_NAMES = Object.keys(UI_STYLE_KEYS);
export const UI_STYLE_KEY_SET: ReadonlySet<string> = new Set(UI_STYLE_KEY_NAMES);

export const UI_STYLE_KEY_ALIASES: Readonly<Record<string, string>> = {
  paddingHorizontal: "paddingInline",
  paddingVertical: "paddingBlock",
  paddingStart: "paddingInlineStart",
  paddingEnd: "paddingInlineEnd",
  marginHorizontal: "marginInline",
  marginVertical: "marginBlock",
  marginStart: "marginInlineStart",
  marginEnd: "marginInlineEnd",
  background: "backgroundColor",
  bgColor: "backgroundColor",
  fontColor: "color",
  textColor: "color",
  shadow: "boxShadow",
  z: "zIndex",
};

const PCT_RE = /^-?\d+(\.\d+)?%$/;

export function describeExpectedStyleValue(spec: UiStyleKeySpec): string {
  switch (spec.valueKind) {
    case "enum":
      return (spec.enumValues || []).map((v) => `"${v}"`).join(" | ");
    case "fontWeight":
      return `number | "normal" | "bold"`;
    case "dim-auto":
      return `number | "<n>%" | "auto"`;
    case "dim":
      return `number | "<n>%"`;
    case "number":
      return "number (unitless / logical units — do not append \"px\")";
    case "string":
      return "string";
  }
}

/**
 * Validates a static JS primitive literal (`string | number | boolean`) against
 * `@elurjs/universal`'s `validateStyleValue` contract (V14).
 */
export function validateUiStyleLiteral(
  key: string,
  value: string | number | boolean,
): { valid: boolean; hint?: string } {
  const spec = UI_STYLE_KEYS[key];
  if (!spec) return { valid: true };

  if (spec.valueKind === "enum") {
    if (typeof value === "string" && spec.enumValues?.includes(value)) {
      return { valid: true };
    }
    return {
      valid: false,
      hint: `Expected ${describeExpectedStyleValue(spec)}.`,
    };
  }

  if (spec.valueKind === "fontWeight") {
    if (typeof value === "number" || value === "normal" || value === "bold") {
      return { valid: true };
    }
    return {
      valid: false,
      hint: `Expected number (e.g. 600) or "normal" | "bold".`,
    };
  }

  if (spec.valueKind === "dim-auto" || spec.valueKind === "dim") {
    const allowAuto = spec.valueKind === "dim-auto";
    if (typeof value === "number") return { valid: true };
    if (typeof value === "string") {
      if (PCT_RE.test(value) || (allowAuto && value === "auto")) {
        return { valid: true };
      }
      const pxMatch = value.match(/^(-?\d+(?:\.\d+)?)px$/i);
      if (pxMatch) {
        return {
          valid: false,
          hint: `Use numeric logical units (${pxMatch[1]}) instead of CSS "${value}" — native Yoga hosts reject "px" strings.`,
        };
      }
    }
    return {
      valid: false,
      hint: `Expected ${describeExpectedStyleValue(spec)}.`,
    };
  }

  if (spec.valueKind === "number") {
    if (typeof value === "number") return { valid: true };
    if (typeof value === "string") {
      const numMatch = value.match(/^(-?\d+(?:\.\d+)?)(?:px|deg|sp|dp)?$/i);
      if (numMatch) {
        return {
          valid: false,
          hint: `Use numeric value ${numMatch[1]} instead of "${value}".`,
        };
      }
    }
    return {
      valid: false,
      hint: `Expected ${describeExpectedStyleValue(spec)}.`,
    };
  }

  if (spec.valueKind === "string") {
    if (typeof value === "string") return { valid: true };
    return { valid: false, hint: "Expected string value." };
  }

  return { valid: true };
}

export function formatCapabilityMarkdown(cap: CapabilityMatrix): string {
  return [
    `| Web | Android | Linux | Windows |`,
    `| --- | --- | --- | --- |`,
    `| \`${cap.web}\` | \`${cap.android}\` | \`${cap.linux}\` | \`${cap.windows}\` |`,
  ].join("\n");
}
