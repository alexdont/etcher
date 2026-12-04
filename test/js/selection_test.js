// Pins what selecting a shape looks like, and that a fresh shape is born
// selected.
//
// User feedback, verbatim in spirit: selecting a solid line appeared to
// CHANGE the line to a dashed one, and finishing a stroke required a second
// click on it before the thickness / dash / color controls would target it.
// The first was `.is-selected` / `.is-editing` forcing `stroke-dasharray`
// (the orange stroke/fill overrides in the same rules were already dead —
// inline styles from `_applyShapeColor` beat them — so the dash was the
// entire visible effect). The second was `_finalizeShape` dropping back to
// the cursor tool and stopping there.
//
// Now: selection never touches the shape's own stroke (and, since the blue
// outline went too, puts nothing around it either — handles and the name tag
// say it), and `_finalizeShape` enters edit mode on the shape it just
// created.
//
//   node test/js/selection_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const SOURCE = path.join(__dirname, "..", "..", "priv", "static", "etcher.js");
const src = fs.readFileSync(SOURCE, "utf8");

// ── the injected stylesheet, as the browser would receive it ────────────────

const cssStart = src.indexOf("var css = [");
assert.notStrictEqual(cssStart, -1, "could not find the style array");
const cssEnd = src.indexOf('].join("\\n");', cssStart);
assert.notStrictEqual(cssEnd, -1, "could not find the end of the style array");
// The array interpolates a few top-level constants (connector-dot colors);
// pull their declarations in rather than hardcoding stand-in values.
for (const name of ["CONNECTOR_DOT_CORE", "CONNECTOR_DOT_RING", "TOOLTIP_FADE_MS"]) {
  const m = src.match(new RegExp(`var ${name} = [^;]+;`));
  assert.ok(m, `could not find the ${name} constant the style array uses`);
  eval("global." + m[0].slice(4));
}
const css = eval(src.slice(cssStart + "var css = ".length, cssEnd + 1)).join("\n");

// One rule body per selector, tolerant of shared selector lists.
function ruleFor(selector) {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const selectors = m[1].split(",").map((s) => s.trim());
    if (selectors.indexOf(selector) !== -1) rules.push(m[2]);
  }
  return rules.join(";");
}

// ── selection must not restyle the line itself ──────────────────────────────

for (const state of [".etcher-shape.is-selected", ".etcher-shape.is-editing",
                     ".etcher-shape.is-multi-selected", ".etcher-shape.is-hovered"]) {
  // Some of these have no rule left at all, which restyles nothing.
  const body = ruleFor(state);
  assert.ok(!/stroke-dasharray/.test(body),
    `${state} forces a dash pattern — selecting a solid line will appear to change it to a dashed one`);
  // The orange recolor was dead code (inline styles win), but dead code that
  // LOOKS like the selection style is how the next edit resurrects it.
  assert.ok(!/stroke\s*:/.test(body) && !/fill\s*:/.test(body),
    `${state} overrides the shape's own paint (stroke/fill)`);
}

// ── ...and it puts no outline or glow on it either ──────────────────────────

// Selection used to be a blue outline built from filters on the shape's own
// pixels (stacked drop-shadows, and a silhouette ring for the fillable
// kinds), with a softer one on hover. On a translucent shape it did not stay
// outside it: a line at 25% opacity went blue when clicked. A selected shape
// is told by its handles and name tag, a group by its frame.
const SHAPE_STATES = ["is-selected", "is-editing", "is-multi-selected", "is-hovered"];
for (const tag of ["", "rect", "circle", "polygon", "image"]) {
  for (const state of SHAPE_STATES) {
    const body = ruleFor(`${tag}.etcher-shape.${state}`);
    assert.ok(!/filter\s*:\s*(?!none)/.test(body),
      `${tag}.etcher-shape.${state} is filtered again — the glow is back`);
  }
}
for (const sel of ["path.etcher-shape.is-selected:not(.etcher-marker)",
                   "polyline.etcher-shape.is-hovered:not(.etcher-marker)"]) {
  assert.strictEqual(ruleFor(sel), "", `${sel} has a rule of its own again`);
}
for (const child of ["line", "circle"]) {
  for (const state of SHAPE_STATES) {
    assert.strictEqual(ruleFor(`.etcher-shape.etcher-callout.${state} ${child}`), "",
      `a ${state} callout's ${child} is outlined again`);
  }
}
assert.ok(!/etcher-selection-outline|etcher-hover-outline/.test(src),
  "the outline filters are referenced again");
// Nothing in the stylesheet may point a shape state at a filter.
assert.ok(!/\.etcher-shape[^{]*\.is-(selected|editing|multi-selected|hovered)[^{]*\{[^}]*drop-shadow/.test(css),
  "a shape state carries a drop-shadow again");

// The rings that stood in for the outline (images, hatched shapes) are not
// shown either.
for (const ring of [".etcher-image-ring", ".etcher-hatch-outline"]) {
  assert.ok(/display\s*:\s*none/.test(ruleFor(ring)), `${ring} is showing again`);
}

// The reveal pulse (`handle.revealShape(uuid, { pulse: true })`) is a
// different thing — a brief flash a host asks for — and stays.
assert.ok(/etcher-shape-pulse/.test(css), "the reveal pulse went with the glow");

// The text bbox shows selection in blue, not the old dash — and explicitly
// kills the hover dash, which shares specificity and otherwise leaves a
// just-clicked box rendering blue-dashed while the cursor is still over it.
{
  const body = ruleFor(".etcher-text.is-selected .etcher-text-rect");
  assert.ok(/#3b82f6/.test(body) && !/stroke-dasharray:\s*5/.test(body),
    "a selected text box should carry a solid blue border, not a dash");
  assert.ok(/stroke-dasharray:\s*none/.test(body),
    "the selected text box no longer suppresses the hover dash — a just-clicked box renders blue-dashed");
}

// ── what selection must NOT have broken ─────────────────────────────────────

// Drafts USED to keep a dashed in-progress look. They don't any more: a
// draft is drawn with the style it is about to commit with, so a forced
// dash here overrode the user's chosen line type for the whole drag (a
// class rule outranks the presentation attribute `_applyLineParams`
// writes) and the shape only snapped to its real look on release. See
// draft_style_test.js.
assert.ok(!/stroke-dasharray/.test(ruleFor(".etcher-shape.is-draft")),
  "the draft rule is forcing a dash again — it overrides the chosen line type");
// The edit-mode interaction plumbing rides the same class as the visuals.
assert.ok(/visiblePainted/.test(ruleFor(".etcher-shape.is-editing")),
  "edit mode lost pointer-events: visiblePainted — the shape body can no longer be dragged");
assert.ok(/cursor:\s*grab/.test(ruleFor(".etcher-shape.is-editing")),
  "edit mode lost its grab cursor");

// ── a fresh shape is born selected ──────────────────────────────────────────

function extract(name) {
  const needle = `    ${name}: function`;
  const start = src.indexOf(needle);
  assert.notStrictEqual(start, -1, `could not find ${name}`);
  const end = src.indexOf("\n    },", start);
  assert.notStrictEqual(end, -1, `could not find the end of ${name}`);
  return eval("(" + src.slice(start, end + "\n    }".length)
    .replace(`${name}: function`, "function") + ")");
}

global.genUuidV7 = () => "uuid-test";
const finalize = extract("_finalizeShape");
// The real one: `_finalizeShape` asks it what a new shape of this kind looks
// like, and so does every draft creator — that shared answer is what keeps
// the preview and the committed shape identical.
const styleForNewShape = extract("_styleForNewShape");
// Also the real one: a dot is floored to a visible size at render, and
// `_finalizeShape` asks which strokes are dots on its way through.
const strokeIsDot = extract("_strokeIsDot");

function run(kind, afterCreate) {
  const calls = [];
  const ctx = {
    shapes: [],
    activeColor: "#ff0000",
    handleKind: "canvas",
    handle: {},
    _currentMarkerStyle: () => ({}),
    _styleForNewShape: styleForNewShape,
    // A text shape now consults the global params for a pinned font size.
    _currentLineParams: () => ({ color: "#ff0000" }),
    _getPref: () => undefined,
    _isStrokeShape: (k) => ["rectangle", "circle", "polygon", "freehand"].indexOf(k) !== -1,
    _lineParamsForNewShape: () => ({ color: "#ff0000" }),
    _isShaftKind: (k) => ["line", "arrow", "dimension"].indexOf(k) !== -1,
    _markerScale: () => 1,
    _resolveCanvasImageId: () => null,
    _renderShape: () => {},
    _applyLineParams: () => {},
    // A dot is floored to a visible size at render; `_finalizeShape` asks
    // which strokes are dots on its way through. The real one, so the stub
    // cannot drift from what the layer actually does.
    _strokeIsDot: strokeIsDot,
    _attachShapeInteractions: () => {},
    _pushUndoCreate: () => {},
    _emitChanged: () => {},
    _syncDraftHandles: () => {},
    _selectTool: (k) => calls.push(["selectTool", k]),
    _enterEditMode: (s) => calls.push(["enterEditMode", s && s.uuid]),
    _syncDockedTooltip() {},
    draftState: {}
  };
  const el = { setAttribute: () => {}, classList: { remove: () => {} } };
  finalize.call(ctx, kind, {}, el, afterCreate);
  return { calls, ctx };
}

// A drawn rectangle: edit mode on the new shape, and NO tool flip —
// the tool stays armed so the next drag draws another (head dev's call;
// dropping to the cursor meant re-picking the tool for every shape in a
// row). The selection is what lets a panel edit tune both the shape just
// drawn and the tool's defaults.
{
  const { calls, ctx } = run("rectangle");
  assert.deepStrictEqual(calls, [["enterEditMode", "uuid-test"]],
    `rectangle create should keep the tool and select the shape, got ${JSON.stringify(calls)}`);
  assert.ok(!calls.some((c) => c[0] === "selectTool"),
    "nothing may drop the user back to the cursor after a create");
  assert.ok(ctx._suppressEditDismissUntil > Date.now(),
    "the dismiss guard was not armed — the gesture's own synthesized click can tear the selection down");
}

// The marker stays armed AND selects nothing: a sketch tool's strokes
// come in flurries, and handles under the next one would fight it.
{
  const { calls } = run("marker");
  assert.deepStrictEqual(calls, [],
    `marker create must leave the tool armed and select nothing, got ${JSON.stringify(calls)}`);
}

// An afterCreate hook owns what happens next (text → inline typing,
// media insert → its dialog); edit mode must not fight it.
{
  let after = 0;
  const { calls } = run("text", () => { after++; });
  assert.strictEqual(after, 1, "afterCreate did not run");
  assert.deepStrictEqual(calls, [],
    `with an afterCreate hook the shape must not also enter edit mode, got ${JSON.stringify(calls)}`);
  assert.ok(!calls.some((c) => c[0] === "selectTool"),
    "…and the tool stays armed here too — the hook's own flow decides " +
    "what happens next, not a flip back to the cursor");
}

// ── the guard actually guards ───────────────────────────────────────────────

// `_enterEditMode` registers an outside-click dismisser; the click the
// browser synthesizes from the draw gesture's own pointerup arrives right
// after and can land outside the shape. Drive the registered handler
// directly: inside the guard window it must NOT dismiss; after it, it must.
{
  const noop = () => {};
  // Globals the outside-click handler closes over.
  global.CHROME_SELECTOR = ".etcher-nothing-matches";
  global.isInputOwner = () => false;
  const enterEdit = extract("_enterEditMode");
  let captured = null;
  global.document = {
    addEventListener: (type, fn, capture) => {
      if (type === "click") captured = fn;
    },
    removeEventListener: noop
  };
  const exits = [];
  const ctx = {
    editingShape: null,
    svg: { querySelectorAll: () => [] },
    _exitEditMode: () => exits.push(1),
    _exitTitleEditMode: noop, _refreshImageRing: noop, _removeConnectorDots: noop, _ensurePointText: noop,
    _syncArrangeButtons: noop, _showLinkMenuFor: noop, _hideTooltip: noop,
    // Anchored host: _enterEditMode still dismisses the floating bubble.
    // (Docked, the section IS the selection's UI — tooltip_hover_intent_test.)
    _tooltipDocked: () => false,
    _syncDockedTooltip: noop,
    _syncToolbarColorToShape: noop, _renderHandles: noop,
    _hasMidpointHandles: () => false, _wireMidpointTracker: noop, _syncTransformBox: noop,
    _toImage: () => { throw new Error("no viewer"); },
    overlayWrapper: null,
    _connectorDotShape: null
  };
  const shape = { uuid: "u1", el: { classList: { add: noop, remove: noop } } };
  ctx._suppressEditDismissUntil = Date.now() + 60000;
  enterEdit.call(ctx, shape);
  assert.ok(captured, "the outside-click dismisser was never registered");
  // `_enterEditMode` clears any previous edit on entry; only clicks from
  // here on are the dismissals under test.
  exits.length = 0;

  const outsideClick = { target: { closest: () => null } };
  captured(outsideClick);
  assert.strictEqual(exits.length, 0,
    "an outside click inside the guard window dismissed the fresh selection");

  ctx._suppressEditDismissUntil = Date.now() - 1;
  captured(outsideClick);
  assert.strictEqual(exits.length, 1,
    "an outside click after the guard window should dismiss edit mode");
}

console.log("selection: all checks passed");

// ── the tooltip fades rather than appearing and vanishing ─────────────────

{
  // Subtlety, not speed: a box that pops in and out at full contrast reads
  // as an interruption however short its life is.
  const base = ruleFor(".etcher-tooltip");
  assert.ok(/opacity:\s*0/.test(base), "it starts transparent");
  assert.ok(/transform:\s*translateY\(3px\)/.test(base), "…and a hair low");
  assert.ok(/transition:[^;]*opacity/.test(base) && /transition:[^;]*transform/.test(base),
    "both are transitioned, or the class swap is just a pop with extra steps");
  assert.ok(/display:\s*none/.test(base),
    "display still carries 'is it up' — every other read in the file asks that");

  const shown = ruleFor(".etcher-tooltip.is-visible");
  assert.ok(/opacity:\s*1/.test(shown) && /translateY\(0\)/.test(shown),
    "the visible state is what it transitions to");

  assert.ok(/@media \(prefers-reduced-motion: reduce\)/.test(css) &&
            /\.etcher-tooltip \{ transition: none/.test(css),
    "motion is decoration here; the information is the point");
}
