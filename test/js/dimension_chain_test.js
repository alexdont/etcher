// The chain-of-dimensions tool (`:dimension_chain`): several measurements in
// one gesture, as a row of dimensions is put on a plan.
//
// Click the points; a second click on the last one (a double-click), Enter
// or a right click ends the picking; the row then follows the pointer out
// to the side and a click places it. What is placed is one straight row:
// an ordinary `dimension` per pair of neighbouring points, end to end, with
// an extension line of its own length down to each point. Their values are
// then typed one after another.
//
//   node test/js/dimension_chain_test.js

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
const body = (name) => { const a = src.indexOf(`    ${name}: function`); return src.slice(a, src.indexOf("\n    },", a)); };

const DIM_STANDOFF_SNAP_PX = 14, DIM_EXT_OVERSHOOT_PX = 6, LINE_WEIGHT_PX = 2, CHAIN_AXIS_DEG = 15;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);
const nearPt = (p, x, y, msg) => { near(p[0], x, msg + " (x)"); near(p[1], y, msg + " (y)"); };

function tool(extra) {
  const made = [];
  const T = Object.assign({
    draftChain: null,
    activeColor: "#f00",
    svg: { appendChild() {} },
    made,
    _chainClick: extract("_chainClick"),
    _chainAdvance: extract("_chainAdvance"),
    _chainHover: extract("_chainHover"),
    _chainRow: extract("_chainRow"),
    _chainSegments: extract("_chainSegments"),
    _chainPlace: extract("_chainPlace"),
    _chainLabelNext: extract("_chainLabelNext"),
    _renderChain() {}, _clearDimHover() {}, _dimToolHover() {}, _applyShapeColor() {},
    _styleForNewShape: () => ({ width: 2 }),
    _markerScale: () => 1,
    _dimPointMagnet: (s, pt) => pt,
    _dimLineMagnet: () => null,
    _constrainShaftPoint: (a, pt) => ({ x: pt.x, y: a.y }),
    _isClickGesture: (a, b) => Math.hypot(b.x - a.x, b.y - a.y) < 5,
    _isTooCloseToPlace: () => false,
    _newDimensionEl: () => ({ classList: { remove() {} } }),
    _finalizeShape(kind, geom, el, after) {
      const shape = { kind, geometry: geom, metadata: Object.assign({}, this.draftState.metadata) };
      this.shapes.push(shape); made.push(shape); after(shape);
    },
    shapes: [],
    edits: [],
    _enterEditMode() {}, _startTextEdit(s) { this.edits.push(s); },
  }, extra || {});
  return T;
}
global.svgEl = () => ({ classList: { add() {} }, setAttribute() {}, parentNode: null });

// ── picking points ────────────────────────────────────────────────────────
{
  const T = tool();
  T._chainClick({ x: 0, y: 0 });
  assert.strictEqual(T.draftChain.phase, "points");
  T._chainClick({ x: 100, y: 0 });
  T._chainClick({ x: 200, y: 0 });
  assert.strictEqual(T.draftChain.points.length, 3, "each click is one more point");

  // The point just set, clicked again (the second click of a double-click):
  // done picking, and no fourth point.
  T._chainClick({ x: 201, y: 1 });
  assert.strictEqual(T.draftChain.phase, "pull");
  assert.strictEqual(T.draftChain.points.length, 3);

  // A third click of that double-click, still on the points, places nothing.
  T._chainClick({ x: 201, y: 1 });
  assert.ok(T.draftChain && !T.draftChain.placeOnUp, "a stray click on the last point places nothing");
}

// One point measures nothing: neither Enter nor a second click ends it.
{
  const T = tool();
  T._chainClick({ x: 0, y: 0 });
  T._chainAdvance();
  assert.strictEqual(T.draftChain.phase, "points");
  T._chainClick({ x: 1, y: 1 });
  assert.strictEqual(T.draftChain.phase, "points");
  assert.strictEqual(T.draftChain.points.length, 1);
}

// A point snaps onto a neighbouring measurement's measured point; with Shift
// it is squared to the last one instead.
{
  const T = tool({ _dimPointMagnet: (s, pt, tips) => { assert.strictEqual(tips, false, "feet, not arrow tips"); return pt.x > 95 ? Object.assign({}, pt, { x: 100, y: 0 }) : pt; } });
  T._chainClick({ x: 0, y: 0 });
  T._chainClick({ x: 97, y: 4 });
  assert.deepStrictEqual([T.draftChain.points[1].x, T.draftChain.points[1].y], [100, 0]);
  const S = tool();
  S._chainClick({ x: 0, y: 0 });
  S._chainClick({ x: 80, y: 9 }, { shiftKey: true });
  assert.deepStrictEqual([S.draftChain.points[1].x, S.draftChain.points[1].y], [80, 0], "Shift squares it");
}

// ── the row for a pointer ─────────────────────────────────────────────────
{
  const T = tool();
  // Level points, pointer above: a level row through the pointer.
  let d = { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 250, y: 0 }] };
  let row = T._chainRow(d, { x: 50, y: -60 });
  assert.deepStrictEqual([row.ux, row.uy], [1, 0], "level");
  nearPt(row.tips[0], 0, -60, "over the first point"); nearPt(row.tips[2], 250, -60, "over the last");
  assert.ok(row.offs.every((o) => Math.abs(o + 60) < 1e-9), "above a left-to-right run: to its left");
  assert.ok(T._chainRow(d, { x: 50, y: 10 }).offs.every((o) => o === 0), "within the snap, points in a line: on them");
  // Zoomed out, the snap is the same on screen.
  const far = tool({ _markerScale: () => 0.25 });
  assert.ok(far._chainRow(d, { x: 50, y: 50 }).offs.every((o) => o === 0));
  near(far._chainRow(d, { x: 50, y: 60 }).offs[0], 60, "60 board px is 15 on screen");

  // Points that wander: ONE straight row all the same, upright here, with
  // an extension line of its own length from each point.
  d = { points: [{ x: 10, y: 0 }, { x: 30, y: 100 }, { x: 0, y: 220 }, { x: 20, y: 300 }] };
  row = T._chainRow(d, { x: 150, y: 120 });
  assert.deepStrictEqual([row.ux, row.uy], [0, 1], "upright");
  row.tips.forEach((t, k) => nearPt(t, 150, d.points[k].y, "each point straight across to the row"));
  // Upright, running down: its right is the viewer's left, so a row out
  // to the right of the points stands off negatively.
  assert.deepStrictEqual(row.offs.map(Math.round), [-140, -120, -150, -130], "as far as each point is from the row");
  // Never a level row for these: there is next to nothing to measure that way.
  assert.deepStrictEqual([T._chainRow(d, { x: 150, y: -200 }).ux, T._chainRow(d, { x: 150, y: -200 }).uy], [0, 1]);

  // Points with both a width and a height (a corner): the pointer chooses.
  d = { points: [{ x: 0, y: 0 }, { x: 100, y: 90 }, { x: 300, y: 120 }] };
  assert.deepStrictEqual([T._chainRow(d, { x: 150, y: -80 }).ux, T._chainRow(d, { x: 150, y: -80 }).uy], [1, 0], "above: level");
  row = T._chainRow(d, { x: 400, y: 30 });
  assert.deepStrictEqual([row.ux, row.uy], [0, 1], "out to the side: upright");
  row.tips.forEach((t, k) => nearPt(t, 400, d.points[k].y, "measuring the heights"));

  // Lying along a slant: along the slant.
  d = { points: [{ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 200, y: 200 }] };
  row = T._chainRow(d, { x: 150, y: 50 });
  near(row.ux, Math.SQRT1_2, "along the slant"); near(row.uy, Math.SQRT1_2, "along the slant");
  // Clicked right to left: the row runs that way too.
  assert.deepStrictEqual([T._chainRow({ points: [{ x: 200, y: 0 }, { x: 0, y: 0 }] }, { x: 50, y: -60 }).ux], [-1]);
}

// Within reach of a row that is already there, it falls into line with it.
{
  const T = tool({ _dimLineMagnet: (shape, ma, mb, nx, ny, standoff) => (Math.abs(standoff + 60) < 8 ? { standoff: -60 } : null) });
  const d = { points: [{ x: 0, y: 0, imageIdx: 3 }, { x: 100, y: 0 }] };
  nearPt(T._chainRow(d, { x: 50, y: -56 }).tips[0], 0, -60, "pulled into line with the neighbouring row");
  nearPt(T._chainRow(d, { x: 50, y: -30 }).tips[0], 0, -30, "out of its reach: where the pointer is");
}

// ── what a chain comes to ─────────────────────────────────────────────────
{
  const T = tool();
  const d = { points: [{ x: 10, y: 0 }, { x: 30, y: 100 }, { x: 0, y: 220 }] };
  d.row = T._chainRow(d, { x: 150, y: 120 });
  let segs = T._chainSegments(d);
  assert.strictEqual(segs.length, 2);
  nearPt(segs[0].a, 150, 0, "first starts across from the first point"); nearPt(segs[0].b, 150, 100, "…ends across from the second");
  nearPt(segs[1].a, 150, 100, "the second starts exactly where the first ended"); nearPt(segs[1].b, 150, 220, "…on the same line");
  assert.deepStrictEqual(segs[0].feet, [[10, 0], [30, 100]], "the measured points are the ones clicked");
  // Each end's own standoff, and what the measurement then measures from.
  near(segs[0].standoff, -140, "at a"); near(segs[0].standoff_b, -120, "at b");
  const measured = extract("_dimMeasured").call(
    { _dimOffs: extract("_dimOffs"), _dimStandoff: extract("_dimStandoff") },
    { kind: "dimension", geometry: { a: segs[0].a, b: segs[0].b }, metadata: { standoff: segs[0].standoff, standoff_b: segs[0].standoff_b } });
  nearPt([measured.a.x, measured.a.y], 10, 0, "back at the first point"); nearPt([measured.b.x, measured.b.y], 30, 100, "back at the second");

  // Points that double back along the row: that stretch runs the other
  // way, its standoffs by its own direction, and still ends on its points.
  const back = { points: [{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 20, y: 120 }] };
  back.row = T._chainRow(back, { x: 100, y: 50 });
  segs = T._chainSegments(back);
  nearPt(segs[1].a, 100, 200, "from the far point"); nearPt(segs[1].b, 100, 120, "back up the row");
  near(segs[1].standoff, 100, "the row is now to its right"); near(segs[1].standoff_b, 80, "the row is now to its right");

  // Two points across from the same spot have nothing between them.
  const twin = { points: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 90 }] };
  twin.row = { ux: 0, uy: 1, tips: [[100, 0], [100, 0], [100, 90]], offs: [-100, -60, -60] };
  assert.strictEqual(T._chainSegments(twin).length, 1);
}

// ── placing, and then the values one after another ────────────────────────
{
  const T = tool();
  T._chainClick({ x: 0, y: 0 });
  T._chainClick({ x: 100, y: 10 });
  T._chainClick({ x: 200, y: 0 });
  T._chainAdvance();
  T._chainHover({ x: 120, y: -70 });
  nearPt(T.draftChain.row.tips[1], 100, -70, "the row follows the pointer out");
  // The click is taken on its release (so the editor it opens keeps focus).
  T._chainClick({ x: 120, y: -70 });
  assert.strictEqual(T.draftChain.placeOnUp, true);
  assert.strictEqual(T.made.length, 0, "nothing placed on the press");
  T._chainPlace();

  assert.strictEqual(T.draftChain, null);
  assert.strictEqual(T.made.length, 2, "one dimension per pair of points");
  assert.ok(T.made.every((s) => s.kind === "dimension"), "ordinary dimensions");
  assert.deepStrictEqual(T.made[0].metadata, { standoff: -70, standoff_b: -80 }, "each end its own way down to its point");
  assert.deepStrictEqual(T.made[1].metadata, { standoff: -80, standoff_b: -70 });
  nearPt(T.made[0].geometry.a, 0, -70, "drawn where the row was shown");
  assert.deepStrictEqual(T.made[0].geometry.b, T.made[1].geometry.a, "joined end to end");
  assert.deepStrictEqual(T.edits, [T.made[0]], "the first value opens for typing");

  // Enter in the editor: on to the next; after the last, nothing more.
  T._chainLabelNext();
  assert.deepStrictEqual(T.edits, [T.made[0], T.made[1]]);
  T._chainLabelNext();
  assert.strictEqual(T.edits.length, 2);
  assert.strictEqual(T._chainLabels, null);
}

// Enter while pulling places it too, even flat on the points.
{
  const T = tool();
  T._chainClick({ x: 0, y: 0 });
  T._chainClick({ x: 100, y: 0 });
  T._chainAdvance();
  T._chainAdvance();
  assert.strictEqual(T.made.length, 1);
  assert.deepStrictEqual(T.made[0].metadata, { standoff_b: 0 }, "on its points, and still one of a row");
}

// A measurement deleted before its turn is skipped, and ends the walk.
{
  const T = tool();
  const gone = { kind: "dimension" };
  T._chainLabels = [gone];
  T._chainLabelNext();
  assert.strictEqual(T.edits.length, 0);
  assert.strictEqual(T._chainLabels, null);
}

// ── wired in ──────────────────────────────────────────────────────────────
{
  assert.ok(/dimension_chain: \{\s+icon: ICONS\.dimension_chain,/.test(src), "a tool of its own, offered when a host lists it");
  assert.ok(src.includes('case "dimension_chain": this._chainClick(pt, e); break;'), "its clicks reach it");
  assert.ok(body("_onPointerMove").includes('this.activeTool === "dimension_chain"'), "and its moves");
  assert.ok(body("_onPointerUp").includes("this.draftChain.placeOnUp"), "placed on the release");
  assert.ok(body("_escapeLadder").includes("this.draftChain"), "Escape cancels it");
  assert.ok(body("_cancelDraft").includes("this.draftChain = null;"), "cancelling takes its preview away");
  assert.ok(/e\.key === "Enter" && self\.draftChain/.test(src), "Enter ends the picking, then places");
  assert.ok(/self\.draftChain && self\.draftChain\.phase === "points"\) \{\s+e\.preventDefault\(\);\s+e\.stopPropagation\(\);\s+self\._chainAdvance\(\);/.test(src), "so does a right click");
  assert.ok(/self\._commitTextEdit\(\);\s+\/\/ A chain just placed: on to the next measurement's value\.\s+self\._chainLabelNext\(\);/.test(src), "Enter in a value moves on");
  assert.ok(src.includes('e.key === "Tab" && self._chainLabels && self._chainLabels.length'), "so does Tab");
  // No grab of an existing shape, and no deselect-first, in the middle of one.
  const down = body("_onPointerDown");
  assert.strictEqual((down.match(/!this\.draftChain/g) || []).length, 3, "its clicks are its own while it is being made");
  const shaft = extract("_armedShaftTool");
  assert.strictEqual(shaft.call({ annotationMode: true, activeTool: "dimension_chain" }), true, "no fill button for it");
}

// ── no dots where clicked, cloned styles, and lab ideas ──────────────────
{
  const kids = [];
  const el = {
    get firstChild() { return kids[0] || null; },
    removeChild(n) { kids.splice(kids.indexOf(n), 1); },
    appendChild(n) { kids.push(n); }
  };
  global.svgEl = (tag, attrs) => ({
    tag, attrs: Object.assign({}, attrs), style: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    classList: { add() {} }
  });
  const R = tool({
    _renderChain: extract("_renderChain"),
    _imageToContainer: (p) => ({ x: p.x, y: p.y }),
    _shaftStrokePx: () => 2,
    _boardLineScale: () => 1,
    _vArrowPoints: () => "0,0 1,1 2,0",
    _dimInkEnds: (s, a, b) => ({ a, b, inset: 0 })
  });
  R.draftChain = {
    phase: "points",
    points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 20 }],
    hover: { x: 300, y: 0 },
    el,
    style: { width: 2 }
  };
  R._renderChain();
  assert.strictEqual(kids.filter((k) => k.tag === "circle").length, 0, "no dots while picking points");
  assert.strictEqual(kids.filter((k) => k.attrs["stroke-dasharray"] === "4 4").length, 0, "no dotted rubber-band line while picking points");
  assert.strictEqual(kids.filter((k) => k.tag === "polyline").length, 6, "live V-arrowheads on all 3 preview segments while picking");
  assert.ok(kids.filter((k) => k.tag === "line").length >= 4, "3 shafts plus extension line for stepped point while picking");

  R.draftChain.phase = "pull";
  R.draftChain.row = R._chainRow(R.draftChain, { x: 50, y: -60 });
  R._renderChain();
  assert.strictEqual(kids.filter((k) => k.tag === "circle").length, 0, "no dots while pulling out the row");
  assert.strictEqual(kids.filter((k) => k.tag === "polyline").length, 4, "live V-arrowheads on both committed segments while pulling");
  assert.strictEqual(kids.filter((k) => k.tag === "line").length, 5, "2 shafts + 3 extension lines while pulling");

  // Cloned style per segment so editing one never mutates its siblings.
  const S = tool({
    _finalizeShape(kind, geom, elNode, after, styleOverride) {
      const shape = { kind, geometry: geom, style: styleOverride, metadata: Object.assign({}, this.draftState.metadata) };
      this.shapes.push(shape); this.made.push(shape); after(shape);
    }
  });
  S._chainClick({ x: 0, y: 0 });
  S._chainClick({ x: 100, y: 0 });
  S._chainClick({ x: 200, y: 0 });
  S._chainAdvance();
  S._chainHover({ x: 50, y: -60 });
  S._chainPlace();
  assert.strictEqual(S.made.length, 2);
  assert.notStrictEqual(S.made[0].style, S.made[1].style, "each segment owns its own style object");

  // 2-point diagonal chains pull horizontal/vertical projections when pulled outside bbox.
  const L2 = tool();
  const diag = { points: [{ x: 0, y: 0 }, { x: 100, y: 100 }] };
  const up = L2._chainRow(diag, { x: 50, y: -50 });
  assert.deepStrictEqual([up.ux, up.uy], [1, 0], "pulled above 2 diagonal points: horizontal projection");
  const right = L2._chainRow(diag, { x: 180, y: 50 });
  assert.deepStrictEqual([right.ux, right.uy], [0, 1], "pulled right of 2 diagonal points: vertical projection");
  const inside = L2._chainRow(diag, { x: 80, y: 20 });
  near(inside.ux, Math.SQRT1_2, "inside bbox stays slanted");

  // Shift+Tab steps back through placed chain values.
  const B = tool({ _chainLabelPrev: extract("_chainLabelPrev") });
  B._chainClick({ x: 0, y: 0 });
  B._chainClick({ x: 100, y: 0 });
  B._chainClick({ x: 200, y: 0 });
  B._chainAdvance();
  B._chainHover({ x: 50, y: -60 });
  B._chainPlace();
  B._chainLabelNext();
  assert.strictEqual(B._chainIndex, 1);
  assert.strictEqual(B._chainLabelPrev(), true);
  assert.strictEqual(B._chainIndex, 0);
  assert.strictEqual(B.edits[B.edits.length - 1], B.made[0], "stepped back to the first segment");

  // Batch save pushes one bulk_create undo entry and emits once.
  let batchUndo = 0, batchEmit = 0;
  const BS = tool({
    _pushUndoBulkCreate(list) { batchUndo += list.length; },
    _emitChanged() { batchEmit += 1; }
  });
  BS._chainClick({ x: 0, y: 0 });
  BS._chainClick({ x: 100, y: 0 });
  BS._chainClick({ x: 200, y: 0 });
  BS._chainAdvance();
  BS._chainHover({ x: 50, y: -60 });
  BS._chainPlace();
  assert.strictEqual(batchUndo, 2, "one bulk create covering both segments");
  assert.strictEqual(batchEmit, 1, "one emitChanged for the whole chain");

  // Cohesive chain handle dots repaint when the chain is recoloured.
  const h1 = { style: { color: "#111111" } }, h2 = { style: { color: "#111111" } };
  const repaint = extract("_repaintHandles");
  repaint.call({
    editingShape: null,
    editingTitleShape: null,
    _dimGroupHandlesActive: true,
    selectedShapes: [{ kind: "dimension", style: { color: "#ef4444" } }],
    handles: [h1, h2],
    _handleColor: (s) => s.style.color
  });
  assert.strictEqual(h1.style.color, "#ef4444", "cohesive group handle dots take the new colour");
  assert.strictEqual(h2.style.color, "#ef4444", "every dot in the cohesive group repaints");
}

console.log("dimension_chain_test: ok");
