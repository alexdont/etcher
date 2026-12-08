// A measurement's value can be set clear of its line and turned with it.
//
// `style.title_place` ("on" | "above" | "below") says where the value sits:
// on the line, in a break of it (the default), or off to one side with the
// line left whole. `style.title_follow` ("viewer" | "line") says whether it
// stays upright or runs along the line. Both are set from the style panel,
// which offers them for measurements only; and under the cursor with
// nothing selected the panel is not shown at all.
//
//   node test/js/measure_label_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const SOURCE = path.join(__dirname, "..", "..", "priv", "static", "etcher.js");
const src = fs.readFileSync(SOURCE, "utf8");

function extract(name) {
  const needle = `    ${name}: function`;
  const start = src.indexOf(needle);
  assert.notStrictEqual(start, -1, `could not find ${name}`);
  const end = src.indexOf("\n    },", start);
  assert.notStrictEqual(end, -1, `could not find the end of ${name}`);
  return eval("(" + src.slice(start, end + "\n    }".length)
    .replace(`${name}: function`, "function") + ")");
}

function layer(extra) {
  return Object.assign({
    _labelRidesShaft: (k) => k === "dimension" || k === "arrow",
    _labelPlace: extract("_labelPlace"),
    _dimClampT: (s, g, t) => t,
    _labelFollowsLine: extract("_labelFollowsLine"),
    _shaftLabelDeg: extract("_shaftLabelDeg"),
    _labelFlippedToLine: extract("_labelFlippedToLine"),
    _labelRot: extract("_labelRot"),
    _isTextKind: (k) => k === "text" || k === "callout",
    _isBoxRotatable: () => false,
    _canvasRotation: () => 0,
    _markerScale: () => 1,
    _renderedStrokePx: () => 2,
    _textDefaultBoxInkPx: () => 10,
    // A straight shaft: the point a fraction along a -> b.
    _shaftPointAt: (g, t) => ({ x: g.a[0] + (g.b[0] - g.a[0]) * t, y: g.a[1] + (g.b[1] - g.a[1]) * t }),
  }, extra || {});
}
const dim = (a, b, style, meta) => ({ kind: "dimension", geometry: { a, b }, style: style || {}, metadata: meta || {} });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);

// ── what a shape's style says ─────────────────────────────────────────────
{
  const L = layer();
  assert.strictEqual(L._labelPlace(dim([0, 0], [10, 0])), "on", "on the line unless told otherwise");
  assert.strictEqual(L._labelPlace(dim([0, 0], [10, 0], { title_place: "above" })), "above");
  assert.strictEqual(L._labelPlace(dim([0, 0], [10, 0], { title_place: "sideways" })), "on", "an unknown value is the default");
  assert.strictEqual(L._labelPlace({ kind: "rectangle", style: { title_place: "above" } }), "on", "only a label that rides a line");
  assert.strictEqual(L._labelFollowsLine(dim([0, 0], [10, 0])), false, "upright unless told otherwise");
  assert.strictEqual(L._labelFollowsLine(dim([0, 0], [10, 0], { title_follow: "line" })), true);
}

// ── turning with the line, never upside down ──────────────────────────────
{
  const L = layer();
  near(L._shaftLabelDeg(dim([0, 0], [10, 10])), 45, "down to the right");
  near(L._shaftLabelDeg(dim([10, 10], [0, 0])), 45, "the same line drawn the other way reads the same");
  near(L._shaftLabelDeg(dim([0, 0], [10, -10])), -45, "up to the right");
  near(L._shaftLabelDeg(dim([0, 0], [0, 10])), -90, "a vertical line reads bottom to top");
  near(L._shaftLabelDeg(dim([0, 10], [0, 0])), -90, "…whichever way it was drawn");
  near(L._shaftLabelDeg(dim([0, 0], [-10, 0])), 0, "a line drawn right to left is not upside down");
  // On a board turned a quarter, what counts is the angle seen.
  const turned = layer({ _canvasRotation: () => 90 });
  near(turned._shaftLabelDeg(dim([0, 0], [10, 0])) + 90, -90, "a level line on a quarter-turned board is seen vertical");

  assert.strictEqual(L._labelRot(dim([0, 0], [10, 10])), 0, "an upright value is not turned");
  near(L._labelRot(dim([0, 0], [10, 10], { title_follow: "line" })), 45, "one set to follow turns as far as its line");
  // Vertical line: above sits left at -90 (baseline toward the line);
  // below sits right and flips to +90 so its baseline also faces the line.
  near(L._labelRot(dim([0, 0], [0, 10], { title_place: "above", title_follow: "line" })), -90, "vertical above faces right toward the line");
  near(L._labelRot(dim([0, 0], [0, 10], { title_place: "below", title_follow: "line" })), 90, "vertical below flips to face left toward the line");
  near(L._labelRot(dim([0, 10], [0, 0], { title_place: "below", title_follow: "line" })), 90, "…whichever way it was drawn");
  near(L._labelRot(dim([0, 0], [0, 10], { title_place: "on", title_follow: "line" })), -90, "on a vertical line stays bottom to top");
  near(L._labelRot(dim([0, 0], [10, 0], { title_place: "below", title_follow: "line" })), 0, "horizontal below never flips upside down");
  near(L._labelRot(dim([0, 0], [10, 10], { title_place: "below", title_follow: "line" })), 45, "diagonal below never flips upside down");
  // Near-vertical (within 5° of vertical) also faces the line when set below.
  assert.strictEqual(L._labelFlippedToLine(dim([0, 0], [1, 30], { title_place: "below", title_follow: "line" })), true, "near-vertical below flips toward the line");
  assert.ok(L._labelRot(dim([0, 0], [1, 30], { title_place: "below", title_follow: "line" })) < -90, "slightly tilted right-leaning vertical flips to bottom-to-top");
  // On a quarter-turned board, a level image line is seen vertical and flips too.
  near(turned._labelRot(dim([0, 0], [10, 0], { title_place: "below", title_follow: "line" })) + 90, 90, "turned-board vertical below faces the line on screen");
}

// ── stepping off the line ─────────────────────────────────────────────────
{
  const L = layer();
  const box = extract("_shapeTitleBoxImage");
  const size = { w: 40, h: 10 };
  const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const at = (s) => mid(box.call(L, s, { x: 0, y: 0 }, size));

  let m = at(dim([0, 0], [100, 0]));
  near(m.x, 50, "on the line: centred on it"); near(m.y, 0, "on the line: centred on it");
  m = at(dim([0, 0], [100, 0], { title_place: "above" }));
  near(m.x, 50, "above a level line: straight up");
  near(m.y, -(5 + 1 + 0.4), "…by half its height, half the line's weight and a sliver");
  m = at(dim([0, 0], [100, 0], { title_place: "below" }));
  near(m.y, 5 + 1 + 0.4, "below is the mirror of above");

  // Upright beside a vertical line it has to clear half its WIDTH; running
  // along the line, half its height is enough.
  m = at(dim([0, 0], [0, 100], { title_place: "above" }));
  near(m.x, -(20 + 1 + 0.4), "upright, above a vertical line: left, by half its width"); near(m.y, 50, "…level with the middle");
  m = at(dim([0, 0], [0, 100], { title_place: "above", title_follow: "line" }));
  near(m.x, -(5 + 1 + 0.4), "along the line: by half its height");
  m = at(dim([0, 0], [0, 100], { title_place: "below", title_follow: "line" }));
  near(m.x, 5 + 1 + 0.4, "vertical below still steps to the right side of the line");

  // The spot along the line is still `title_offset`.
  m = at(dim([0, 0], [100, 0], { title_place: "above" }, { title_offset: 0.25 }));
  near(m.x, 25, "it steps off from where it was slid to");
}

// ── clear of the line, the line is whole ──────────────────────────────────
{
  const sync = extract("_syncShaftLabelGap");
  let cleared = 0;
  const L = layer({ _clearShaftLabelGap() { cleared += 1; }, svg: null });
  sync.call(L, dim([0, 0], [10, 0], { title_place: "above" }), {});
  assert.strictEqual(cleared, 1, "a value above its line breaks nothing");
  sync.call(L, dim([0, 0], [10, 0]), {});
  assert.strictEqual(cleared, 1, "one on the line goes on to cut (and stops here only for want of an svg)");
}

// ── off the line, the words move to the line's side of their box ──────────
{
  const shift = extract("_labelInkShift");
  const M = { pad: 4, fontPx: 20, family: "x", empty: false, lines: ["2.50 m"], met: { asc: 0.75, desc: 0.25 } };
  // What the words paint: digits reach 14px up and nothing below the line
  // they stand on; "gy" hangs the full 5px.
  const measuring = (asc, desc) => layer({
    _measureCanvas: { getContext: () => ({ measureText: () => ({ actualBoundingBoxAscent: asc * 100 / 20, actualBoundingBoxDescent: desc * 100 / 20 }) }) },
  });
  const TEXT_MEASURE_FONT_PX = 100;
  const run = (L, style) => eval("(" + shift.toString() + ")").call(L, dim([0, 0], [10, 0], style), M);
  assert.strictEqual(run(measuring(14, 0), {}), 0, "on the line the words stay centred");
  near(run(measuring(14, 0), { title_place: "above" }), 4 + 5 - 1.4, "above: down by the pad and the unused tail room, less a sliver");
  near(run(measuring(14, 5), { title_place: "above" }), 4 - 1.4, "words with tails keep the room their tails need");
  near(run(measuring(14, 0), { title_place: "below" }), -(4 + 1 - 1.4), "below: up, by the pad and what the letters leave above");
  near(run(measuring(15, 0), { title_place: "below" }), -(4 - 1.4), "tall letters keep theirs");
  // Vertical below flipped 180° has its baseline (bottom) facing the line,
  // so it closes the descender room like "above" does.
  near(eval("(" + shift.toString() + ")").call(measuring(14, 0), dim([0, 0], [0, 10], { title_place: "below", title_follow: "line" }), M), 4 + 5 - 1.4, "flipped vertical below closes its baseline gap toward the line");
  // With nothing to measure with, only the pad closes.
  near(run(layer({ _measureCanvas: { getContext: () => { throw new Error("no canvas"); } } }), { title_place: "above" }), 4 - 1.4, "no canvas: the pad alone");
  assert.strictEqual(eval("(" + shift.toString() + ")").call(layer(), dim([0, 0], [10, 0], { title_place: "above" }), Object.assign({}, M, { empty: true })), 0, "nothing typed, nothing moved");
  assert.ok(src.includes('ttext.setAttribute("y", ty + pad + M.met.asc * fontPx + (M.dy || 0));'), "the draw applies it");
  assert.ok(src.includes("(L.pad - iy + (L.dy || 0)) / k"), "and the editor types where the words will be");
}

// ── the panel's controls ──────────────────────────────────────────────────
{
  const targets = extract("_measureTargetShapes");
  const d = dim([0, 0], [10, 0]);
  const line = { kind: "line" }, arrow = { kind: "arrow" };
  assert.deepStrictEqual(targets.call({ selectedShapes: [line, d, arrow] }), [d], "measurements only, out of a mixed selection");
  assert.deepStrictEqual(targets.call({ selectedShapes: [], editingShape: d }), [d], "the one in edit mode");
  assert.deepStrictEqual(targets.call({ selectedShapes: [], editingTitleShape: d }), [d], "the one whose value is focused");
  assert.deepStrictEqual(targets.call({ _textEditor: { shape: d }, selectedShapes: [line] }), [d], "the one being typed into wins");
  assert.deepStrictEqual(targets.call({ selectedShapes: [arrow] }), [], "an arrow is not a measurement");

  const shown = extract("_measureDefaultsShown");
  assert.strictEqual(shown.call({ activeTool: "dimension", selectedShapes: [] }), true, "the dimension tool sets the next one");
  assert.strictEqual(shown.call({ activeTool: "dimension_chain", selectedShapes: [] }), true, "so does the multi-measurement tool");
  assert.strictEqual(shown.call({ activeTool: "measure", selectedShapes: [] }), true, "so does the laser measure");
  assert.strictEqual(shown.call({ activeTool: "line", selectedShapes: [] }), false, "no other tool offers it");
  assert.strictEqual(shown.call({ activeTool: null, selectedShapes: [] }), false, "nor the cursor");

  // Setting a value: on the shapes, one undo step each, and announced.
  const set = extract("_setMeasureLabel");
  const prefs = {}, undo = [], rendered = [];
  let emitted = 0, titleHandlesPositioned = 0, draftsRestyled = 0;
  const P = {
    selectedShapes: [d],
    _measureTargetShapes: targets,
    _freshTargets: () => false,
    _setPref: (k, v) => { prefs[k] = v; },
    _snapshotShape: (s) => JSON.parse(JSON.stringify(s.style)),
    _renderShape: (s) => rendered.push(s),
    _positionAllTitleHandles: () => { titleHandlesPositioned += 1; },
    _restyleDrafts: () => { draftsRestyled += 1; },
    _pushUndo: (id, before, after) => undo.push([id, before, after]),
    _emitChanged: () => { emitted += 1; },
    _syncMeasureRow() {}, _syncStyleChips() {},
  };
  d.uuid = "d1";
  set.call(P, "place", "above");
  assert.strictEqual(d.style.title_place, "above", "written to the shape's style");
  assert.deepStrictEqual(undo, [["d1", {}, { title_place: "above" }]], "one undo step");
  assert.strictEqual(emitted, 1, "the host hears of it");
  assert.strictEqual(rendered.length, 1, "and it is redrawn");
  assert.deepStrictEqual(prefs, {}, "an old measurement does not change what the next one gets");

  // A freshly drawn one does, and so does setting it with none in focus.
  P._freshTargets = () => true;
  set.call(P, "follow", "line");
  assert.strictEqual(d.style.title_follow, "line");
  assert.deepStrictEqual(prefs, { measure_follow: "line" }, "tuning a fresh one sets the default");
  P.selectedShapes = [];
  P._freshTargets = () => false;
  set.call(P, "place", "below");
  assert.deepStrictEqual(prefs, { measure_follow: "line", measure_place: "below" }, "with none in focus it is the default being set");
  assert.strictEqual(emitted, 2, "…and nothing on the board changed");
  assert.strictEqual(draftsRestyled, 1, "an in-progress draft picks up the new default");

  // With a label focused (title-edit mode), changing Pos moves its handles too.
  P.editingTitleShape = d;
  set.call(P, "place", "above");
  assert.strictEqual(titleHandlesPositioned, 1, "title handles follow the moved/rotated label");
  P.editingTitleShape = null;

  // Freshly placed chain: while typing into segment 1, Pos/params/font target the whole chain.
  const d2 = dim([10, 0], [20, 0]);
  const chainCtx = {
    _textEditor: { shape: d },
    _chainRing: [d, d2],
    _freshShape: d,
    editingShape: d,
    selectedShapes: [],
    _isStrokeShape: () => false,
    _isShaftKind: (k) => k === "dimension"
  };
  assert.deepStrictEqual(targets.call(chainCtx), [d, d2], "Pos targets every segment of a freshly placed chain");
  assert.deepStrictEqual(extract("_paramsTargetShapes").call(chainCtx), [d, d2], "stroke params target every segment of a freshly placed chain");
  assert.deepStrictEqual(extract("_fontTargetShapes").call(chainCtx), [d, d2], "font/label controls target every segment of a freshly placed chain");
  assert.strictEqual(extract("_freshTargets").call(chainCtx, [d, d2]), true, "tuning a freshly placed chain also updates the defaults");

  // The next measurement starts that way; nothing else does.
  const fresh = extract("_styleForNewShape");
  const N = {
    activeTool: "dimension",
    _isStrokeShape: () => false,
    _isShaftKind: (k) => k === "dimension" || k === "line" || k === "arrow",
    _lineParamsForNewShape: () => ({ color: "#f00" }),
    _getPref: (k) => prefs[k],
  };
  assert.deepStrictEqual(fresh.call(N, "dimension"), { color: "#f00", title_place: "below", title_follow: "line" });
  assert.deepStrictEqual(fresh.call(N, "arrow"), { color: "#f00" }, "an arrow is left alone");
  N._getPref = () => undefined;
  assert.deepStrictEqual(fresh.call(N, "dimension"), { color: "#f00" }, "the defaults are not written out");
}

// ── no panel under the cursor with nothing to change ──────────────────────
{
  const wanted = extract("_panelWanted");
  const none = { annotationMode: true, activeTool: null, selectedShapes: [] };
  assert.strictEqual(wanted.call(none), false, "the cursor has no colour or setting of its own");
  assert.strictEqual(wanted.call(Object.assign({}, none, { selectedShapes: [{}] })), true, "a clicked shape brings it");
  assert.strictEqual(wanted.call(Object.assign({}, none, { editingShape: {} })), true, "so does one in edit mode");
  assert.strictEqual(wanted.call(Object.assign({}, none, { editingTitleShape: {} })), true, "or a focused label");
  assert.strictEqual(wanted.call(Object.assign({}, none, { _textEditor: { shape: {} } })), true, "or one being typed into");
  assert.strictEqual(wanted.call(Object.assign({}, none, { activeTool: "line" })), true, "a drawing tool always has it");
  assert.strictEqual(wanted.call(Object.assign({}, none, { activeTool: "grabber" })), true,
    "the grabber keeps it: a board opens with it armed, and must not open with no panel");
  assert.strictEqual(wanted.call({ annotationMode: false, activeTool: "line" }), false, "never outside annotation mode");
  // A selection made or dropped re-decides it.
  assert.ok(/_syncStyleInspector: function\(\) \{[\s\S]{0,260}this\.stylePanel\.classList\.contains\("is-active"\) !== this\._panelWanted\(\)/.test(src),
    "the inspector sync re-checks whether the panel is wanted");
}

// ── the number in focus keeps the line's settings ─────────────────────────
{
  const targets = extract("_paramsTargetShapes");
  const base = { selectedShapes: [], editingShape: null, editingTitleShape: null, _textEditor: null,
    _isStrokeShape: () => false, _isShaftKind: (k) => k === "dimension" || k === "arrow" || k === "line" };
  const d = dim([0, 0], [10, 0]);
  assert.deepStrictEqual(targets.call(Object.assign({}, base, { editingTitleShape: d })), [d],
    "a measurement's number clicked: thickness, opacity and dash still act on the measurement");
  assert.deepStrictEqual(targets.call(Object.assign({}, base, { _textEditor: { shape: d } })), [d], "and while its number is typed");
  const rect = { kind: "rectangle", style: {} };
  assert.deepStrictEqual(targets.call(Object.assign({}, base, { editingTitleShape: rect })), [],
    "a box's label in focus still offers no stroke settings");
  const arrow = { kind: "arrow", style: {} };
  assert.deepStrictEqual(targets.call(Object.assign({}, base, { editingTitleShape: arrow })), [], "nor an arrow's");
}

// ── no fill button for the tools that draw bare lines ──────────────────────────────
{
  const armed = extract("_armedShaftTool");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "dimension" }), true);
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "measure" }), true, "the laser measure too");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "line" }), true, "the line tool");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "arrow" }), true, "the arrow tool");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "polygon" }), false, "a polygon can be filled");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: "rectangle" }), false, "a box tool keeps its fill");
  assert.strictEqual(armed.call({ annotationMode: true, activeTool: null }), false);
  assert.strictEqual(armed.call({ annotationMode: false, activeTool: "dimension" }), false);
  const a = src.indexOf("    _syncParamsPopup: function");
  const body = src.slice(a, src.indexOf("\n    },", a));
  assert.ok(/var fillable = \(!targets\.length && !strokeless && !this\._armedShaftTool\(\) &&/.test(body),
    "the fill row is not offered as a default while a line-drawing tool is in hand");
}

console.log("measure_label_test: ok");
