// A measurement's line can stand off from what it measures, as a dimension
// does on a plan: the line, its arrows and its value are drawn clear of the
// thing, and two extension lines run back to the measured points.
//
// Dragging the value along its line slides it, as ever. Dragging it ACROSS
// the line takes the line with it; the measured points stay where they
// are. `geometry.a`/`b` are always the ends of the drawn line, and
// `metadata.standoff` says how far that line stands from the measured
// points (image px, positive to the right of a -> b). Brought back near
// them, the line drops onto them again.
//
//   node test/js/measure_standoff_test.js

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

const DIM_MAGNET_PX = 10;
const DIM_STANDOFF_SNAP_PX = 14, DIM_EXT_OVERSHOOT_PX = 6, LINE_WEIGHT_PX = 2;
const lerp = (g, t) => ({ x: g.a[0] + (g.b[0] - g.a[0]) * t, y: g.a[1] + (g.b[1] - g.a[1]) * t });

function layer(extra) {
  return Object.assign({
    _dimStandoff: extract("_dimStandoff"),
    _dimMeasured: extract("_dimMeasured"),
    _dimOffs: extract("_dimOffs"),
    _dimStoodOff: extract("_dimStoodOff"),
    _dimIsRow: extract("_dimIsRow"),
    _dimLinked: extract("_dimLinked"),
    _dimRowOf: extract("_dimRowOf"),
    _dimRowBegin: extract("_dimRowBegin"),
    _dimRowApply: extract("_dimRowApply"),
    _dimEndBegin: extract("_dimEndBegin"),
    _dimEndApply: extract("_dimEndApply"),
    _dimFollowEnd: extract("_dimFollowEnd"),
    _dimExtAt: extract("_dimExtAt"),
    _snapshotShape: (s) => JSON.parse(JSON.stringify({ geometry: s.geometry, metadata: s.metadata || null })),
    _renderShape() {},
    _dragShaftLabel: extract("_dragShaftLabel"),
    _dimEndDrag: extract("_dimEndDrag"),
    _dimClampT: extract("_dimClampT"),
    _dimNeighbours: extract("_dimNeighbours"),
    _dimLineMagnet: extract("_dimLineMagnet"),
    _dimPointMagnet: extract("_dimPointMagnet"),
    _dimChainStandoff: extract("_dimChainStandoff"),
    _dimDraftChain: extract("_dimDraftChain"),
    _dimRowMagnet: extract("_dimRowMagnet"),
    _labelFollowsLine: (s) => !!(s.style && s.style.title_follow === "line"),
    _markerScale: () => 1,
    _shaftPointAt: (g, t) => lerp(g, Math.max(0, Math.min(1, t))),
    // A straight shaft: the fraction of a -> b nearest the point.
    _shaftOffsetFor: (g, pt) => {
      const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], l2 = dx * dx + dy * dy;
      if (!l2) return null;
      return Math.max(0, Math.min(1, ((pt.x - g.a[0]) * dx + (pt.y - g.a[1]) * dy) / l2));
    },
    _imageToContainer: (p) => ({ x: p.x, y: p.y }),
  }, extra || {});
}
// A 40 x 10 value sitting on the middle of its line unless told otherwise.
const shape = (kind, a, b, meta, box) => ({
  kind, geometry: { a, b }, style: {}, metadata: meta || {},
  _renderedTitleImage: box || { x: (a[0] + b[0]) / 2 - 20, y: (a[1] + b[1]) / 2 - 5, w: 40, h: 10 },
});
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);
const nearPt = (p, x, y, msg) => { near(p[0] !== undefined ? p[0] : p.x, x, msg + " (x)"); near(p[1] !== undefined ? p[1] : p.y, y, msg + " (y)"); };

// ── reading it ────────────────────────────────────────────────────────────
{
  const L = layer();
  assert.strictEqual(L._dimStandoff(shape("dimension", [0, 0], [100, 0])), 0, "on its points by default");
  assert.strictEqual(L._dimStandoff(shape("dimension", [0, 0], [100, 0], { standoff: -40 })), -40);
  assert.strictEqual(L._dimStandoff(shape("arrow", [0, 0], [100, 0], { standoff: -40 })), 0, "measurements only");
  assert.strictEqual(L._dimStandoff(shape("dimension", [0, 0], [100, 0], { standoff: "40" })), 0, "a malformed one is none");
  assert.strictEqual(L._dimStandoff(shape("dimension", [0, 0], [100, 0], { standoff: NaN })), 0);
  assert.strictEqual(L._dimMeasured(shape("dimension", [0, 0], [100, 0])), null, "nothing to step back to");

  // Drawn at y = -40, standing 40 to the left of a -> b (up): it measures
  // the span at y = 0.
  let m = L._dimMeasured(shape("dimension", [0, -40], [100, -40], { standoff: -40 }));
  nearPt(m.a, 0, 0, "the first measured point"); nearPt(m.b, 100, 0, "the second");
  // A line running down the board: its right is the board's left.
  m = L._dimMeasured(shape("dimension", [-30, 0], [-30, 100], { standoff: 30 }));
  nearPt(m.a, 0, 0, "down the board"); nearPt(m.b, 0, 100, "down the board");
  assert.strictEqual(L._dimMeasured(shape("dimension", [5, 5], [5, 5], { standoff: 30 })), null, "no length, no direction");
}

// ── the drag ──────────────────────────────────────────────────────────────
{
  const L = layer();
  const s = shape("dimension", [0, 0], [100, 0]);

  // Along the line, wobbling a little: it only slides.
  assert.strictEqual(L._dragShaftLabel(s, { x: 30, y: 9 }), true);
  assert.deepStrictEqual(s.metadata, { title_offset: 0.3 }, "within the snap it only slides");
  assert.deepStrictEqual(s.geometry, { a: [0, 0], b: [100, 0] }, "the line has not moved");

  // Across it: the line comes along, the measured points stay.
  L._dragShaftLabel(s, { x: 30, y: -60 });
  nearPt(s.geometry.a, 0, -60, "the line is under the pointer"); nearPt(s.geometry.b, 100, -60, "…both ends, parallel");
  near(s.metadata.standoff, -60, "60 to the left of a -> b");
  near(s.metadata.title_offset, 0.3, "and the value is where the pointer is along it");
  let m = L._dimMeasured(s);
  nearPt(m.a, 0, 0, "what it measures has not moved"); nearPt(m.b, 100, 0, "what it measures has not moved");

  // Further, and to the other side: always measured from the same points.
  s._renderedTitleImage = { x: 10, y: -65, w: 40, h: 10 };
  L._dragShaftLabel(s, { x: 80, y: 45 });
  nearPt(s.geometry.a, 0, 45, "across to the other side");
  near(s.metadata.standoff, 45, "now to the right");
  m = L._dimMeasured(s);
  nearPt(m.a, 0, 0, "still the same points"); nearPt(m.b, 100, 0, "still the same points");

  // Back near the measured points: it drops onto them, and the key goes.
  s._renderedTitleImage = { x: 60, y: 40, w: 40, h: 10 };
  L._dragShaftLabel(s, { x: 50, y: 6 });
  assert.deepStrictEqual(s.geometry, { a: [0, 0], b: [100, 0] }, "back on its points");
  assert.deepStrictEqual(s.metadata, { title_offset: 0.5 }, "and nothing left behind");

  // A value set above its line sits off it; it is the VALUE that follows
  // the pointer, so the line stops short by that much.
  const above = shape("dimension", [0, 0], [100, 0], {}, { x: 30, y: -17, w: 40, h: 10 });
  L._dragShaftLabel(above, { x: 50, y: -72 });
  nearPt(above.geometry.a, 0, -60, "the line stays 12 under the pointer, as the value sat 12 over it");

  // Zoomed out, the snap is the same on screen, so wider on the board.
  const far = layer({ _markerScale: () => 0.25 });
  const z = shape("dimension", [0, 0], [1000, 0]);
  far._dragShaftLabel(z, { x: 500, y: 50 });
  assert.strictEqual(z.metadata.standoff, undefined, "50 board px is 12.5 on screen: stays");
  far._dragShaftLabel(z, { x: 500, y: 60 });
  near(z.metadata.standoff, 60, "60 is 15: goes");

  // A slanted line stands off square to itself.
  const d = shape("dimension", [0, 0], [100, 100]);
  L._dragShaftLabel(d, { x: 100, y: 0 });
  nearPt(d.geometry.a, 50, -50, "square off the line"); nearPt(d.geometry.b, 150, 50, "square off the line");
  near(d.metadata.title_offset, 0.5, "abreast of the pointer");

  // Other geometry keys survive.
  const k = shape("dimension", [0, 0], [100, 0]);
  k.geometry.extra = 1;
  L._dragShaftLabel(k, { x: 50, y: -60 });
  assert.strictEqual(k.geometry.extra, 1);

  // An arrow's label only ever slides.
  const a = shape("arrow", [0, 0], [100, 0]);
  L._dragShaftLabel(a, { x: 40, y: -300 });
  assert.deepStrictEqual(a.metadata, { title_offset: 0.4 });
  assert.deepStrictEqual(a.geometry, { a: [0, 0], b: [100, 0] }, "an arrow stays put");

  // No length: nothing is guessed.
  const dot = shape("dimension", [5, 5], [5, 5], { title_offset: 0.5 });
  assert.strictEqual(L._dragShaftLabel(dot, { x: 50, y: 50 }), false);
  assert.deepStrictEqual(dot.metadata, { title_offset: 0.5 });
}

// ── the extension lines ───────────────────────────────────────────────────
{
  // Styled by the routine the line itself is styled with (stubbed here to
  // record what it was asked for).
  const styled = [];
  const L = layer({ _applyShaftStroke(el, shape, w, withDash) { styled.push([el, shape, w, withDash]); el.attrs["stroke-width"] = w; } });
  const sync = extract("_syncDimExtensions");
  const made = [];
  global.svgEl = (tag, attrs) => {
    const n = {
      tag, attrs: Object.assign({}, attrs), cls: new Set(), parentNode: null,
      setAttribute(k, v) { this.attrs[k] = v; },
      classList: { add: (c) => n.cls.add(c) },
    };
    made.push(n);
    return n;
  };
  const group = () => {
    const g = {
      kids: [{ tag: "shaft" }],
      get firstChild() { return g.kids[0]; },
      insertBefore(n, ref) { g.kids.splice(g.kids.indexOf(ref), 0, n); n.parentNode = g; },
      removeChild(n) { g.kids.splice(g.kids.indexOf(n), 1); n.parentNode = null; },
      querySelectorAll: (sel) => g.kids.filter((k) => k.cls && k.cls.has(sel.slice(1))),
    };
    return g;
  };

  // On its points: none.
  let g = group();
  sync.call(L, shape("dimension", [0, 0], [100, 0]), g, { x: 0, y: 0 }, { x: 100, y: 0 }, 2);
  assert.strictEqual(g.kids.length, 1, "no extension lines for a line on its points");

  // Stood off 60 up: one from each measured point, straight to the line
  // and a little past it, drawn under the line, at its weight.
  const s = shape("dimension", [0, -60], [100, -60], { standoff: -60 });
  sync.call(L, s, g, { x: 0, y: -60 }, { x: 100, y: -60 }, 2);
  const ext = g.querySelectorAll(".etcher-dim-ext");
  assert.strictEqual(ext.length, 2);
  assert.strictEqual(g.kids[g.kids.length - 1].tag, "shaft", "the line stays on top");
  const by = (x) => ext.filter((e) => e.attrs.x1 === x)[0];
  near(by(0).attrs.y1, 0, "from the measured point"); near(by(0).attrs.x2, 0, "straight across");
  near(by(0).attrs.y2, -66, "6 past the line");
  near(by(100).attrs.y1, 0, "and from the other"); near(by(100).attrs.y2, -66, "likewise");
  assert.strictEqual(by(0).attrs["stroke-width"], 2, "the line's own weight");
  assert.strictEqual(styled.length, 2, "each styled once");
  assert.ok(styled.every((c) => c[1] === s && c[2] === 2 && c[3] === true),
    "as the line is: this shape's weight, opacity and dash");

  // A heavier line: extensions as heavy, a longer overshoot.
  sync.call(L, s, g, { x: 0, y: -60 }, { x: 100, y: -60 }, 6);
  assert.strictEqual(g.querySelectorAll(".etcher-dim-ext").length, 2, "the same two, not two more");
  near(by(0).attrs.y2, -78, "the overshoot grows with the line"); assert.strictEqual(by(0).attrs["stroke-width"], 6, "and they thicken with it");

  // Back on its points: they go.
  s.metadata = {}; s.geometry = { a: [0, 0], b: [100, 0] };
  sync.call(L, s, g, { x: 0, y: 0 }, { x: 100, y: 0 }, 2);
  assert.strictEqual(g.kids.length, 1, "removed with the standoff");
}

// ── its handles are the measured points ───────────────────────────────────
{
  const L = layer({ _shapeRot: () => 0 });
  const handles = extract("_handlePositions");
  // On its points, the ends of the line ARE the measured points.
  let h = handles.call(L, shape("dimension", [0, 0], [100, 0]));
  nearPt(h[0], 0, 0, "a"); nearPt(h[1], 100, 0, "b");
  // Stood off, the handles stay at the feet of the extension lines.
  const s = shape("dimension", [0, -60], [100, -60], { standoff: -60 });
  h = handles.call(L, s);
  assert.strictEqual(h.length, 2);
  nearPt(h[0], 0, 0, "the first measured point, not the line's end"); nearPt(h[1], 100, 0, "the second");
  // A plain line with the key is still a plain line.
  h = handles.call(L, { kind: "line", geometry: { a: [0, -60], b: [100, -60] }, metadata: { standoff: -60 } });
  nearPt(h[0], 0, -60, "a line has no standoff");

  // Dragging one moves that measured point; the other stays, and the line
  // keeps its distance from the new span, on the same side.
  const start = { a: [0, -60], b: [100, -60] };
  assert.strictEqual(L._dimEndDrag(shape("dimension", [0, 0], [100, 0]), { a: [0, 0], b: [100, 0] }, 1, { x: 5, y: 5 }), null,
    "not stood off: the plain end drag applies");
  let g = L._dimEndDrag(s, start, 1, { x: 200, y: 0 });
  nearPt(g.a, 0, -60, "stretched along: the far end of the line stays"); nearPt(g.b, 200, -60, "…and the near one follows");
  g = L._dimEndDrag(s, start, 1, { x: 0, y: 100 });
  // The span now runs straight down from (0,0); the left of a -> b is the
  // board's right.
  nearPt(g.a, 60, 0, "swung a quarter: the line swings with it"); nearPt(g.b, 60, 100, "…still 60 off, same side");
  g = L._dimEndDrag(s, start, 0, { x: 50, y: 0 });
  nearPt(g.a, 50, -60, "the other handle moves the other point"); nearPt(g.b, 100, -60, "…and leaves this one");
  const fed = Object.assign({}, s, { geometry: g });
  const m = L._dimMeasured(fed);
  nearPt(m.a, 50, 0, "the handle is where the pointer put it"); nearPt(m.b, 100, 0, "the handle is where the pointer put it");
  // Both points together: the line holds its last direction rather than
  // jumping.
  g = L._dimEndDrag(s, start, 1, { x: 0, y: 0 });
  nearPt(g.a, 0, -60, "no span, no new direction"); nearPt(g.b, 0, -60, "no span, no new direction");
}

// ── between extension lines, the arrows stop on them ──────────────────────
{
  const L = layer();
  const ends = extract("_dimInkEnds");
  const A = { x: 0, y: 0 }, B = { x: 100, y: 0 };
  // On its points: drawn to its ends, as ever.
  let e = ends.call(L, shape("dimension", [0, 0], [100, 0]), A, B, 4);
  assert.strictEqual(e.a, A); assert.strictEqual(e.b, B); assert.strictEqual(e.inset, 0);
  // Stood off: half the stroke short at each end, so the round tip (which
  // reaches half the stroke past its point) ends exactly on the line.
  const out = shape("dimension", [0, 0], [100, 0], { standoff: -60 });
  e = ends.call(L, out, A, B, 4);
  nearPt(e.a, 2, 0, "a comes in"); nearPt(e.b, 98, 0, "b comes in");
  near(e.a.x - 4 / 2, 0, "the ink ends on the extension line");
  // Slanted: along the line.
  e = ends.call(L, out, A, { x: 60, y: 80 }, 10);
  nearPt(e.a, 3, 4, "along a slanted line"); nearPt(e.b, 57, 76, "along a slanted line");
  // A tiny one never turns inside out.
  e = ends.call(L, out, A, { x: 4, y: 0 }, 10);
  assert.ok(e.a.x < e.b.x, "the ends do not cross");
  e = ends.call(L, out, A, A, 4);
  assert.strictEqual(e.inset, 0, "no length, nothing to do");
}

// ── the value stays between the extension lines ───────────────────────────
{
  const L = layer();
  const size = { w: 40, h: 10 };
  const out = (a, b, style) => Object.assign(shape("dimension", a, b, { standoff: -60 }), { style: style || {} });
  const g = { a: [0, 0], b: [200, 0] };
  // On its points there are no extension lines to stay between.
  assert.strictEqual(L._dimClampT(shape("dimension", [0, 0], [200, 0]), g, 0, size), 0);
  // Level, 200 long, a 40-wide value: its middle keeps 20 + 1 from each end.
  near(L._dimClampT(out([0, 0], [200, 0]), g, 0, size), 21 / 200, "held off the first end");
  near(L._dimClampT(out([0, 0], [200, 0]), g, 1, size), 1 - 21 / 200, "and the last");
  near(L._dimClampT(out([0, 0], [200, 0]), g, 0.4, size), 0.4, "free in between");
  // Upright on a line running down, only its height is along the line.
  const down = { a: [0, 0], b: [0, 200] };
  near(L._dimClampT(out([0, 0], [0, 200]), down, 0, size), 6 / 200, "upright on a vertical line: half its height");
  near(L._dimClampT(out([0, 0], [0, 200], { title_follow: "line" }), down, 0, size), 21 / 200, "turned along it: half its width again");
  // Too short to hold it: the middle.
  assert.strictEqual(L._dimClampT(out([0, 0], [30, 0]), { a: [0, 0], b: [30, 0] }, 0.9, size), 0.5);
  assert.strictEqual(L._dimClampT(out([0, 0], [200, 0]), g, 0.9, null), 0.9, "no size to go by");

  // The drag stores it clamped, so there is no dead stretch to drag back
  // through; on its points it still slides to the very end.
  const s = shape("dimension", [0, 0], [200, 0], {}, { x: 80, y: -5, w: 40, h: 10 });
  L._dragShaftLabel(s, { x: 500, y: -60 });
  near(s.metadata.title_offset, 1 - 21 / 200, "stood off: stopped short of the extension line");
  const flat = shape("dimension", [0, 0], [200, 0], {}, { x: 80, y: -5, w: 40, h: 10 });
  L._dragShaftLabel(flat, { x: 500, y: 0 });
  near(flat.metadata.title_offset, 1, "on its points: to the end, as before");

  // And wherever it is drawn: a stored offset past the limit (a line
  // shortened since) is held in.
  const box = extract("_shapeTitleBoxImage");
  const BL = layer({ _labelRidesShaft: (k) => k === "dimension" || k === "arrow", _labelPlace: () => "on", _textDefaultBoxInkPx: () => 10 });
  const r = box.call(BL, Object.assign(out([0, 0], [200, 0]), { metadata: { standoff: -60, title_offset: 1 } }), { x: 0, y: 0 }, size);
  near(r.x + r.w / 2, 179, "drawn 21 short of the end");
}

// ── the extension lines can be clicked ────────────────────────────────────
{
  const L = layer();
  const near2 = extract("_nearDimExtension");
  // Drawn at y = -60 over a span from (0,0) to (100,0): extension lines
  // run up x = 0 and x = 100.
  const s = shape("dimension", [0, -60], [100, -60], { standoff: -60 });
  assert.strictEqual(near2.call(L, s, { x: 3, y: -30 }, 5), true, "beside the first extension line");
  assert.strictEqual(near2.call(L, s, { x: 97, y: -10 }, 5), true, "beside the second");
  assert.strictEqual(near2.call(L, s, { x: 0, y: 4 }, 5), true, "just under a measured point");
  assert.strictEqual(near2.call(L, s, { x: 50, y: -30 }, 5), false, "the open middle is not the measurement");
  assert.strictEqual(near2.call(L, s, { x: 0, y: 20 }, 5), false, "nor well beyond the foot");
  assert.strictEqual(near2.call(L, shape("dimension", [0, 0], [100, 0]), { x: 0, y: 0 }, 5), false, "on its points: none to hit");

  // And the whole hit test answers there.
  const contains = extract("_shapeContainsPoint");
  const HL = layer({
    _nearDimExtension: near2,
    _textDefaultBoxImagePx: () => 10, _shaftHalfWidthImagePx: () => 1, _dimHeadExtentImagePx: () => null,
    _isTextKind: () => false, _shapeRot: () => 0, _labelRidesShaft: () => true,
  });
  let hit;
  try { hit = contains.call(HL, s, { x: 2, y: -30 }); } catch (e) { hit = "threw: " + e.message; }
  assert.strictEqual(hit, true, "clicking an extension line finds the measurement");
  try { hit = contains.call(HL, s, { x: 50, y: -30 }); } catch (e) { hit = "threw: " + e.message; }
  assert.strictEqual(hit, false, "clicking between them does not");
}

// ── lining up with other measurements ─────────────────────────────────────
{
  const saved = (s, id) => Object.assign(s, { uuid: id });
  // A neighbour measuring (100,0)-(200,0), its line stood 60 up, at y = -60.
  const nb = saved(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), "nb");
  const me = saved(shape("dimension", [0, 0], [100, 0]), "me");
  const L = layer({ shapes: [nb, me, saved(shape("arrow", [0, -40], [100, -40]), "ar"), shape("dimension", [0, -40], [100, -40])] });

  assert.deepStrictEqual(L._dimNeighbours(me), [nb], "other saved measurements only: not itself, an arrow, or a draft");
  const paged = layer({ shapes: [Object.assign({}, nb, { image_idx: 2 }), nb] });
  assert.deepStrictEqual(paged._dimNeighbours(Object.assign({}, me, { image_idx: 2 })).map((s) => s.image_idx), [2], "the same page only");

  // Dragged to within reach of the neighbour's line: exactly into line.
  L._dragShaftLabel(me, { x: 50, y: -55 });
  nearPt(me.geometry.a, 0, -60, "pulled into line with its neighbour"); nearPt(me.geometry.b, 100, -60, "pulled into line with its neighbour");
  near(me.metadata.standoff, -60, "at the neighbour's distance");
  // The guide runs the length of both.
  nearPt(L._dimGuide.a, 0, -60, "the guide starts at the first end"); nearPt(L._dimGuide.b, 200, -60, "and ends at the last");
  // Out of reach: free, and no guide.
  me._renderedTitleImage = { x: 30, y: -65, w: 40, h: 10 };
  L._dragShaftLabel(me, { x: 50, y: -45 });
  near(me.metadata.standoff, -45, "beyond reach it goes where it is put");
  assert.strictEqual(L._dimGuide, null);

  // A neighbour drawn the other way round lines up just the same.
  const rev = saved(shape("dimension", [200, -60], [100, -60], { standoff: 60 }), "rev");
  const L2 = layer({ shapes: [rev] });
  const me2 = saved(shape("dimension", [0, 0], [100, 0]), "me2");
  L2._dragShaftLabel(me2, { x: 50, y: -64 });
  near(me2.metadata.standoff, -60, "direction does not matter");

  // One running across it does not.
  const cross = saved(shape("dimension", [50, -200], [50, 200]), "x");
  const L3 = layer({ shapes: [cross] });
  const me3 = saved(shape("dimension", [0, 0], [100, 0]), "me3");
  L3._dragShaftLabel(me3, { x: 50, y: -30 });
  near(me3.metadata.standoff, -30, "a line across it is nothing to line up with");

  // The nearer of two wins.
  const n1 = saved(shape("dimension", [100, -60], [200, -60]), "n1"), n2 = saved(shape("dimension", [100, -66], [200, -66]), "n2");
  const L4 = layer({ shapes: [n1, n2] });
  const me4 = saved(shape("dimension", [0, 0], [100, 0]), "me4");
  L4._dragShaftLabel(me4, { x: 50, y: -64.5 });
  near(me4.metadata.standoff, -66, "the nearer line");

  // Into line with one lying on the dragged one's own span: back on its
  // points, no standoff left behind.
  const flat = saved(shape("dimension", [100, 0], [200, 0]), "flat");
  const L5 = layer({ shapes: [flat] });
  const me5 = saved(shape("dimension", [0, -30], [100, -30], { standoff: -30 }, { x: 30, y: -35, w: 40, h: 10 }), "me5");
  L5._dragShaftLabel(me5, { x: 50, y: -3 });
  assert.strictEqual(me5.metadata.standoff, undefined);
  nearPt(me5.geometry.a, 0, 0, "on its points");

  // Zoomed out the reach is wider on the board.
  const far = layer({ shapes: [nb], _markerScale: () => 0.25 });
  const me6 = saved(shape("dimension", [0, 0], [100, 0]), "me6");
  far._dragShaftLabel(me6, { x: 50, y: -90 });
  near(me6.metadata.standoff, -60, "30 board px is 7.5 on screen");
}

// ── joining end to end ────────────────────────────────────────────────────
{
  const saved = (s, id) => Object.assign(s, { uuid: id });
  const nb = saved(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), "nb");   // measures (100,0)-(200,0)
  const plain = saved(shape("dimension", [300, 50], [400, 50]), "plain");
  const L = layer({ shapes: [nb, plain] });
  const me = saved(shape("dimension", [0, 0], [90, 0]), "me");
  nearPt(L._dimPointMagnet(me, { x: 96, y: 3 }), 100, 0, "onto the neighbour's measured point, not its line's end");
  nearPt(L._dimPointMagnet(me, { x: 102, y: -57 }), 102, -57, "the end of its stood-off line is not a measured point");
  nearPt(L._dimPointMagnet(me, { x: 304, y: 46 }), 300, 50, "one on its points: its ends are the measured points");
  nearPt(L._dimPointMagnet(me, { x: 80, y: 20 }), 80, 20, "out of reach: where it was put");
  assert.strictEqual(L._dimPointMagnet(me, { x: 96, y: 3, imageIdx: 4 }).imageIdx, 4, "the rest of the point is kept");
  nearPt(layer()._dimPointMagnet(me, { x: 96, y: 3 }), 96, 3, "nothing to join");
}

// ── carrying on a row from a neighbour's arrow tip ────────────────────────
{
  const saved = (s, id) => Object.assign(s, { uuid: id });
  // Measures (100,0)-(200,0); its line stands 60 up, tips at (100,-60) and
  // (200,-60).
  const nb = saved(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), "nb");
  const L = layer({ shapes: [nb] });
  const me = { kind: "dimension" };

  // Only when asked for (drawing), not when dragging a measured point.
  nearPt(L._dimPointMagnet(me, { x: 203, y: -57 }), 203, -57, "a dragged point ignores tips");
  const tip = L._dimPointMagnet(me, { x: 203, y: -57 }, true);
  nearPt(tip, 200, -60, "drawing takes hold of the tip");
  nearPt(tip.dimFoot, 200, 0, "and knows the measured point under it");
  const foot = L._dimPointMagnet(me, { x: 203, y: 3 }, true);
  nearPt(foot, 200, 0, "the foot still takes hold");
  assert.strictEqual(foot.dimFoot, undefined, "and is itself the measured point");

  // Anywhere along an extension line takes hold as well, at the spot
  // nearest the pointer, and knows its foot.
  const mid = L._dimPointMagnet(me, { x: 204, y: -30 }, true);
  nearPt(mid, 200, -30, "onto the extension line"); nearPt(mid.dimFoot, 200, 0, "whose foot is the measured point");
  const mid2 = L._dimPointMagnet(me, { x: 97, y: -45 }, true);
  nearPt(mid2, 100, -45, "the other extension line"); nearPt(mid2.dimFoot, 100, 0, "and its foot");
  nearPt(L._dimPointMagnet(me, { x: 204, y: -30 }), 204, -30, "not when dragging a measured point");
  nearPt(L._dimPointMagnet(me, { x: 215, y: -30 }, true), 215, -30, "out of reach of it");
  // Near its foot or its tip, the point itself wins over the line.
  assert.strictEqual(L._dimPointMagnet(me, { x: 202, y: -6 }, true).dimFoot, undefined, "by the foot: the foot");
  nearPt(L._dimPointMagnet(me, { x: 202, y: -54 }, true), 200, -60, "by the tip: the tip");
  // Begun part-way up it and drawn along: a second row inside the first,
  // 30 off, on the same extension line.
  let inner = L._dimChainStandoff({ x: 200, y: -30 }, { x: 320, y: -30 }, { x: 0, y: 30 });
  near(inner, -30, "stood off as far as the spot is from the foot");
  nearPt(L._dimMeasured(shape("dimension", [200, -30], [320, -30], { standoff: inner })).a, 200, 0, "down the same extension line");

  // Begun on that tip and drawn on along the row: stood off the same 60,
  // on the same side, so its first extension line is the neighbour's.
  const v = { x: 0, y: 60 };
  let off = L._dimChainStandoff({ x: 200, y: -60 }, { x: 320, y: -60 }, v);
  near(off, -60, "carried on to the right");
  let m = L._dimMeasured(shape("dimension", [200, -60], [320, -60], { standoff: off }));
  nearPt(m.a, 200, 0, "its measured point is the neighbour's"); nearPt(m.b, 320, 0, "and the far one is on the same baseline");
  // Drawn back the other way from the first tip: same side of the board,
  // so the opposite sign.
  off = L._dimChainStandoff({ x: 100, y: -60 }, { x: 20, y: -60 }, v);
  near(off, 60, "carried on to the left");
  m = L._dimMeasured(shape("dimension", [100, -60], [20, -60], { standoff: off }));
  nearPt(m.a, 100, 0, "still down to the baseline");
  // A little off the row still counts; well off it does not.
  near(L._dimChainStandoff({ x: 200, y: -60 }, { x: 320, y: -40 }, v), -60, "within about 20 degrees");
  assert.strictEqual(L._dimChainStandoff({ x: 200, y: -60 }, { x: 260, y: -160 }, v), 0, "drawn away from the row: a plain measurement from the tip");
  assert.strictEqual(L._dimChainStandoff({ x: 200, y: -60 }, { x: 200, y: -60 }, v), 0, "no length yet");
  assert.strictEqual(L._dimChainStandoff({ x: 0, y: 0 }, { x: 10, y: 0 }, null), 0, "not begun on a tip");

  // Drawn on within reach of the row, the far end is held exactly on it.
  const row = { chain: v };
  nearPt(L._dimRowMagnet(row, { x: 200, y: -60 }, { x: 320, y: -54 }), 320, -60, "held to the row");
  nearPt(L._dimRowMagnet(row, { x: 200, y: -60 }, { x: 320, y: -40 }), 320, -40, "beyond reach: free");
  nearPt(L._dimRowMagnet({ chain: null }, { x: 200, y: -60 }, { x: 320, y: -54 }), 320, -54, "not begun on a tip");
  const held = { x: 320, y: -54, dimFoot: { x: 320, y: 0 } };
  assert.strictEqual(L._dimRowMagnet(row, { x: 200, y: -60 }, held), held, "an end that has hold of a point keeps it");
  // A slanted row: held along the row's own direction.
  const sl = L._dimRowMagnet({ chain: { x: 30, y: 40 } }, { x: 0, y: 0 }, { x: 80 + 3, y: -60 + 4 });
  nearPt(sl, 80, -60, "a slanted row holds too");

  // The draft keeps it in step as it is drawn.
  const ds = { kind: "dimension", chain: v, metadata: { title: "x" } };
  L._dimDraftChain(ds, { x: 200, y: -60 }, { x: 320, y: -60 });
  assert.deepStrictEqual(ds.metadata, { title: "x", standoff: -60 });
  L._dimDraftChain(ds, { x: 200, y: -60 }, { x: 260, y: -160 });
  assert.deepStrictEqual(ds.metadata, { title: "x" }, "swung away: dropped again");
  // Not begun on a tip, but ENDED on one.
  const ds2 = { kind: "dimension", chain: null };
  L._dimDraftChain(ds2, { x: 320, y: -60 }, { x: 200, y: -60, dimFoot: { x: 200, y: 0 } });
  near(ds2.metadata.standoff, 60, "ended on a tip: stood off to match");
}

// ── wired in ──────────────────────────────────────────────────────────────
{
  const body = (name) => { const a = src.indexOf(`    ${name}: function`); return src.slice(a, src.indexOf("\n    },", a)); };
  assert.ok(body("_applyHandleDrag").includes("this._dimPointMagnet(shape, pt)"), "dragging a measured point joins");
  assert.ok(body("_updateDimension").includes("_dimPointMagnet("), "drawing one up to another joins");
  assert.ok(body("_startDimension").includes("_dimPointMagnet("), "starting one beside another joins");
  assert.ok(body("_renderSnapGuides").includes("if (g.a && g.b)"), "a slanted guide can be drawn");
  // Released beside a neighbour's point, the measurement ENDS on it: the
  // commit takes the raw release point, so it has to join too, or the
  // draft shows a join that the placed measurement does not have.
  assert.ok(body("_commitDimension").includes("_dimPointMagnet("), "the release joins, not just the draft");
  assert.ok(body("_commitDimension").includes("_dimDraftChain("), "and settles the row it carries on");
  assert.ok(body("_updateDimension").includes("_dimDraftChain("), "the draft shows the row as it is drawn");
  assert.ok(body("_updateDimension").includes("_dimRowMagnet(") && body("_commitDimension").includes("_dimRowMagnet("), "held to the row, drawing and placed");
  assert.ok(body("_startDimension").includes("chain: pt.dimFoot"), "begun on a tip, it remembers the foot");
  assert.ok(body("_finalizeShape").includes("shape.metadata = { standoff: born.standoff }"), "and is born stood off");
  assert.ok(body("_sameToolGrabTarget").includes("pt, true) !== pt"), "a press on a tip draws rather than grabs");
  assert.ok(body("_commitShaftDraft").includes("_syncDimMagnetDot(el, null)"), "the ring goes when it is placed");

  // A click that STARTS on a neighbour's point: the anchor is pulled up to
  // a magnet's reach from the press, and the release (at the press) must
  // still read as a click that arms the draft, not as a drag that places a
  // measurement of no length.
  {
    const commit = extract("_commitDimension");
    const placed = [];
    const C = {
      draftState: { kind: "dimension", anchor: { x: 100, y: 0 }, press: { x: 94, y: 4 } },
      _isClickGesture: (a, b) => Math.hypot(b.x - a.x, b.y - a.y) < 5,
      _syncDraftHandles() {}, _constrainShaftPoint: (a, p) => p,
      _dimPointMagnet: (s, p) => (Math.hypot(p.x - 100, p.y) <= 10 ? Object.assign({}, p, { x: 100, y: 0 }) : p),
      _shaftGeometry: (a, p) => ({ a: [a.x, a.y], b: [p.x, p.y] }),
      _commitShaftDraft(g) { placed.push(g); },
      _dimDraftChain() {}, _dimRowMagnet: (ds, a, p) => p,
    };
    commit.call(C, { x: 94, y: 4 });
    assert.strictEqual(C.draftState.armed, true, "released where it was pressed: armed");
    assert.strictEqual(placed.length, 0, "nothing placed yet");
    commit.call(C, { x: 95, y: 5 });
    assert.strictEqual(placed.length, 0, "a second click beside the same point places nothing of no length");
    commit.call(C, { x: 300, y: 50 });
    assert.deepStrictEqual(placed, [{ a: [100, 0], b: [300, 50] }], "the next click, elsewhere, places it from the joined point");
  }

  // The ring: made once, moved, removed.
  const sync = extract("_syncDimMagnetDot");
  const kids = [];
  const el = {
    querySelector: () => kids[0] || null,
    appendChild(n) { kids.push(n); n.parentNode = el; },
    removeChild(n) { kids.splice(kids.indexOf(n), 1); },
  };
  global.svgEl = (tag, attrs) => ({ tag, attrs: Object.assign({}, attrs), setAttribute(k, v) { this.attrs[k] = v; }, classList: { add() {} } });
  const L = layer();
  sync.call(L, el, null);
  assert.strictEqual(kids.length, 0, "nothing held, nothing shown");
  sync.call(L, el, { x: 10, y: 20 });
  sync.call(L, el, { x: 30, y: 40 });
  assert.strictEqual(kids.length, 1, "one ring");
  assert.strictEqual(kids[0].attrs.cx, 30); assert.strictEqual(kids[0].attrs.cy, 40);
  sync.call(L, el, null);
  assert.strictEqual(kids.length, 0, "let go");
}

// ── the dimension tool starts the next one from a selected one's handle ───
{
  const draws = extract("_handlePressDraws");
  const dimS = { kind: "dimension" };
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: "dimension" }, dimS), true, "the dimension tool on a measurement's handle draws");
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: null }, dimS), false, "the cursor drags the end");
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: "line" }, dimS), false, "another tool leaves it be");
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: "dimension" }, { kind: "line" }), false, "only a measurement's handles");
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: "dimension", draftState: {} }, dimS), false, "not in the middle of drawing one");
  assert.strictEqual(draws.call({ annotationMode: false, activeTool: "dimension" }, dimS), false);

  // The press goes to what lies under the handle (skipping other handles),
  // as the same press.
  const pass = extract("_passPressToCanvas");
  const sent = [];
  const handle = { classList: { contains: (c) => c === "etcher-handle" } };
  const other = { classList: { contains: (c) => c === "etcher-handle" } };
  const canvas = { classList: { contains: () => false }, dispatchEvent: (ev) => sent.push(ev) };
  // A touch screen puts an invisible grab disc under each dot, wired to the
  // same handler: the press must skip it or it comes straight back.
  const disc = { classList: { contains: (c) => c === "etcher-grab" }, dispatchEvent() { throw new Error("handed to a grab disc"); } };
  global.document = { elementsFromPoint: () => [disc, handle, other, disc, canvas] };
  global.PointerEvent = function(type, init) { this.type = type; Object.assign(this, init); };
  let stopped = 0;
  const ev = { clientX: 12, clientY: 34, button: 0, buttons: 1, pointerId: 7, pointerType: "mouse", shiftKey: true,
    preventDefault() {}, stopPropagation() { stopped += 1; } };
  assert.strictEqual(pass.call({}, handle, ev), true);
  assert.strictEqual(sent.length, 1, "one press, to the canvas");
  assert.strictEqual(sent[0].type, "pointerdown");
  assert.deepStrictEqual([sent[0].clientX, sent[0].clientY, sent[0].pointerId, sent[0].shiftKey, sent[0].bubbles], [12, 34, 7, true, true]);
  assert.strictEqual(stopped, 1, "and the handle's own press goes no further");
  global.document = { elementsFromPoint: () => [handle] };
  assert.strictEqual(pass.call({}, handle, ev), false, "nothing under it: the handle keeps the press");
  delete global.document; delete global.PointerEvent;

  const a = src.indexOf("    _startHandleDrag: function");
  const head = src.slice(a, a + 1400);
  assert.ok(head.indexOf("_handlePressDraws(shape) && this._passPressToCanvas(handleEl, e)") < head.indexOf("setPointerCapture"),
    "decided before the handle captures the pointer");
}

// ── the ring before the click ─────────────────────────────────────────────
{
  const saved = (s, id) => Object.assign(s, { uuid: id });
  const nb = saved(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), "nb");
  const kids = [];
  const svg = { appendChild(n) { kids.push(n); n.parentNode = svg; }, removeChild(n) { kids.splice(kids.indexOf(n), 1); n.parentNode = null; } };
  global.svgEl = (tag, attrs) => ({ tag, attrs: Object.assign({}, attrs), style: {}, setAttribute(k, v) { this.attrs[k] = v; }, classList: { add() {} } });
  const L = layer({ shapes: [nb], svg, activeColor: "#00f", _dimToolHover: extract("_dimToolHover"), _clearDimHover: extract("_clearDimHover") });

  L._dimToolHover({ x: 50, y: 50 });
  assert.strictEqual(kids.length, 0, "over open board: nothing promised");
  L._dimToolHover({ x: 203, y: 4 });
  assert.strictEqual(kids.length, 1, "by a measured point: a ring");
  assert.deepStrictEqual([kids[0].attrs.cx, kids[0].attrs.cy], [200, 0], "on the point the press would take");
  assert.strictEqual(kids[0].style.color, "#00f", "in the colour it will be drawn in");
  L._dimToolHover({ x: 203, y: -57 });
  assert.strictEqual(kids.length, 1, "the same ring");
  assert.deepStrictEqual([kids[0].attrs.cx, kids[0].attrs.cy], [200, -60], "moved to the arrow tip");
  L._dimToolHover({ x: 203, y: -30 });
  assert.deepStrictEqual([kids[0].attrs.cx, kids[0].attrs.cy], [200, -30], "and along the extension line");
  L._dimToolHover({ x: 50, y: 50 });
  assert.strictEqual(kids.length, 0, "moved away: gone");
  L._dimToolHover({ x: 203, y: 4 }); L._clearDimHover();
  assert.strictEqual(kids.length, 0, "cleared on demand");

  const body = (name) => { const a = src.indexOf(`    ${name}: function`); return src.slice(a, src.indexOf("\n    },", a)); };
  assert.ok(body("_onPointerMove").includes('this.activeTool === "dimension"') && body("_onPointerMove").includes("_dimToolHover("), "shown as the tool moves");
  assert.ok(body("_onPointerLeave").includes("_clearDimHover()"), "gone when the pointer leaves the board");
  assert.ok(body("_selectTool").includes("_clearDimHover()"), "gone with the tool");
  assert.ok(body("_startDimension").includes("_clearDimHover()"), "handed over to the draft's own ring at the press");
}

// ── the extension lines take the measurement's own style ──────────────────
{
  // The real routine: opacity and dash land on whatever element it is
  // given, so the extension lines get exactly what the line gets.
  const apply = extract("_applyShaftStroke");
  const dashes = [];
  const A = { _applyStrokeDash(el, dash, w) { dashes.push([dash, w]); } };
  const el = { style: {}, removeAttribute() {} };
  apply.call(A, el, { style: { opacity: 0.4, dash: "dashed" } }, 3, true);
  assert.strictEqual(el.style.strokeOpacity, "0.4", "the measurement's opacity");
  assert.strictEqual(el.style.strokeWidth, "3px", "its weight");
  assert.deepStrictEqual(dashes, [["dashed", 3]], "its dash pattern");
  const a = src.indexOf("    _syncDimExtensions: function");
  assert.ok(src.slice(a, src.indexOf("\n    },", a)).includes("this._applyShaftStroke(lines[i], shape, strokePx, true)"),
    "which is how the extension lines are styled");
}

// ── the value takes the middle of its line ────────────────────────────────
{
  const L = layer();
  const s = shape("dimension", [0, 0], [200, 0]);
  L._dragShaftLabel(s, { x: 108, y: 2 });
  assert.strictEqual(s.metadata.title_offset, 0.5, "8px from the middle: the middle exactly");
  L._dragShaftLabel(s, { x: 91, y: 0 });
  assert.strictEqual(s.metadata.title_offset, 0.5, "from either side");
  L._dragShaftLabel(s, { x: 112, y: 0 });
  near(s.metadata.title_offset, 0.56, "12px away it is where it was put");
  // The same on screen at any zoom.
  const far = layer({ _markerScale: () => 0.25 });
  const z = shape("dimension", [0, 0], [2000, 0]);
  far._dragShaftLabel(z, { x: 1036, y: 0 });
  assert.strictEqual(z.metadata.title_offset, 0.5, "36 board px is 9 on screen");
  far._dragShaftLabel(z, { x: 1048, y: 0 });
  near(z.metadata.title_offset, 0.524, "48 is 12");
  // Stood off as well, and the line still follows the pointer across.
  const out = shape("dimension", [0, 0], [200, 0]);
  L._dragShaftLabel(out, { x: 105, y: -60 });
  assert.strictEqual(out.metadata.title_offset, 0.5);
  near(out.metadata.standoff, -60, "pulled out all the same");
  // An arrow's label is left where it is slid to.
  const a = shape("arrow", [0, 0], [200, 0]);
  L._dragShaftLabel(a, { x: 104, y: 0 });
  near(a.metadata.title_offset, 0.52, "arrows do not centre");

  // While a measurement's value is dragged there is a tick across the
  // middle of its line, small: half of (half the value's height plus
  // 3px), and never under 3.5px each way (10 tall here, so 8 / 2 = 4).
  const t1 = shape("dimension", [0, 0], [200, 0]);
  L._dimMidTick = null;
  L._dragShaftLabel(t1, { x: 160, y: 0 });
  nearPt(L._dimMidTick.a, 100, -4, "above the middle"); nearPt(L._dimMidTick.b, 100, 4, "and below");
  // It moves out with the line.
  L._dragShaftLabel(t1, { x: 160, y: -60 });
  nearPt(L._dimMidTick.a, 100, -64, "across the stood-off line"); nearPt(L._dimMidTick.b, 100, -56, "across the stood-off line");
  // Square across a slanted line.
  const t2 = shape("dimension", [0, 0], [120, 160]);
  L._dragShaftLabel(t2, { x: 30, y: 40 });
  nearPt(L._dimMidTick.a, 60 + 0.8 * 4, 80 - 0.6 * 4, "square to a slanted line"); nearPt(L._dimMidTick.b, 60 - 0.8 * 4, 80 + 0.6 * 4, "square to a slanted line");

  const drag = src.slice(src.indexOf("if (self._dragShaftLabel(shape, pt)) {"));
  assert.ok(drag.slice(0, 900).includes("[self._dimGuide, self._dimMidTick].filter(Boolean)"), "drawn with the line-up guide while dragging");
  assert.ok(/self\._dimMidTick = null;\s+if \(self\._snapGuideEls\) self\._clearSnapGuides\(\);/.test(src), "and gone on release");
}

// ── clicking away from a focused value only puts it down ──────────────────
{
  // A value just dragged (to pull its line out) is left in focus. With the
  // tool still in hand, the click that lets go of it must not also start
  // the next measurement: it is held like the click that deselects a
  // shape, and draws only if it goes on to be a drag.
  const a = src.indexOf("    _onPointerDown: function");
  const body = src.slice(a, src.indexOf("\n    },", a));
  const at = body.indexOf("(this._hasSelection() || this.editingTitleShape) && this.activeTool !== \"eraser\"");
  assert.ok(at > 0, "a label in focus is something to let go of");
  const rest = body.slice(at);
  assert.ok(rest.indexOf("this._exitTitleEditMode()") > 0 && rest.indexOf("this._exitTitleEditMode()") < rest.indexOf("this._pendingDraw = { pt: pt"),
    "it is let go, and the press held until it proves to be a drag");
  assert.ok(rest.indexOf("this._pendingDraw = { pt: pt") < rest.indexOf("this._dispatchToolDown(pt, e)"), "before any tool sees the press");
}

// ── its box reaches down to the measured points ───────────────────────────
{
  const L = layer({ _shapeRot: () => 0 });
  const bbox = extract("_shapeBBoxImagePx");
  const pts = extract("_turnablePoints");
  // Drawn at y = -60 over a span from (0,0) to (100,0).
  const out = shape("dimension", [0, -60], [100, -60], { standoff: -60 });
  assert.deepStrictEqual(bbox.call(L, out), { x: 0, y: -60, w: 100, h: 60 }, "the line AND its extension lines: what a marquee, the group box and the frame go by");
  assert.deepStrictEqual(bbox.call(L, shape("dimension", [0, 0], [100, 0])), { x: 0, y: 0, w: 100, h: 0 }, "on its points: the line, as before");
  assert.deepStrictEqual(bbox.call(L, { kind: "line", geometry: { a: [0, -60], b: [100, -60] }, metadata: { standoff: -60 } }),
    { x: 0, y: -60, w: 100, h: 0 }, "a plain line has no extension lines");
  // A slanted one: the feet can reach past the line's own corners.
  const sl = shape("dimension", [0, 0], [80, 60], { standoff: 50 });
  const b = bbox.call(L, sl);
  near(b.x, 0, "left"); near(b.y, -40, "the first foot is above the line's start"); near(b.w, 110, "the second is to the right of its end"); near(b.h, 100, "tall enough for both");

  // The turned frame goes by the same four points.
  assert.deepStrictEqual(pts.call(L, out), [[0, -60], [100, -60], [0, 0], [100, 0]]);
  assert.deepStrictEqual(pts.call(L, shape("dimension", [0, 0], [100, 0])), [[0, 0], [100, 0]]);

  // So a marquee over just an extension line picks the measurement up.
  const inBox = extract("_shapesInBox");
  const S = layer({ _shapeRot: () => 0, _shapeBBoxImagePx: bbox, shapes: [Object.assign(out, { uuid: "u" })] });
  assert.deepStrictEqual(inBox.call(S, { x1: -10, y1: -30, x2: 10, y2: -10 }), [out], "a marquee across one extension line");
  assert.deepStrictEqual(inBox.call(S, { x1: -10, y1: 20, x2: 10, y2: 40 }), [], "one below the measured points misses");
}

// ── resized with the selection frame ──────────────────────────────────────
{
  const L = layer();
  const scaled = extract("_dimScaledStandoff");
  const about = (P, sx, sy) => (p) => [P.x + (p[0] - P.x) * sx, P.y + (p[1] - P.y) * sy];
  // Drawn at y = -60 over (0,0)-(100,0).
  const sn = { g: { a: [0, -60], b: [100, -60] }, meta: { standoff: -60 } };
  near(scaled.call(L, sn, about({ x: 0, y: 0 }, 2, 2)), -120, "twice the size: twice the standoff");
  near(scaled.call(L, sn, about({ x: 0, y: 0 }, 1, 0.5)), -30, "squashed across: the extension lines shorten");
  near(scaled.call(L, sn, about({ x: 0, y: 0 }, 3, 1)), -60, "stretched along: they keep their length");
  near(scaled.call(L, sn, about({ x: 0, y: 0 }, 1, -1)), 60, "flipped top to bottom: the line is on the other side of its points");
  // Flipped left to right: a and b swap sides, and so does 'the right of
  // a -> b', but the line is still above its points on the board.
  const M = about({ x: 0, y: 0 }, -1, 1);
  const off = scaled.call(L, sn, M);
  const m = L._dimMeasured(shape("dimension", M([0, -60]), M([100, -60]), { standoff: off }));
  nearPt(m.a, 0, 0, "the measured point is where the flip put it"); nearPt(m.b, -100, 0, "the measured point is where the flip put it");
  assert.strictEqual(scaled.call(L, { g: { a: [0, 0], b: [100, 0] }, meta: {} }, about({ x: 0, y: 0 }, 2, 2)), null, "not stood off: nothing to keep");
  assert.strictEqual(scaled.call(L, { g: { a: [0, 0], b: [100, 0] }, meta: null }, about({ x: 0, y: 0 }, 2, 2)), null);
  const a = src.indexOf("    _xfScaleShape: function");
  assert.ok(src.slice(a, src.indexOf("\n    },", a)).includes("this._dimScaledStandoff(sn, M)"), "used when the frame resizes it");
}

// ── one of a row: an extension line of its own length at each end ─────────
{
  const L = layer({ shapes: [] });
  // A level line at y = -100 over points at (0, 0) and (200, -40).
  const r = shape("dimension", [0, -100], [200, -100], { standoff: -100, standoff_b: -60 });
  assert.deepStrictEqual(L._dimOffs(r), [-100, -60]);
  assert.deepStrictEqual(L._dimOffs(shape("dimension", [0, 0], [9, 0], { standoff: 30 })), [30, 30], "without it, both ends alike");
  assert.strictEqual(L._dimIsRow(r), true);
  assert.strictEqual(L._dimIsRow(shape("dimension", [0, 0], [9, 0], { standoff: 30 })), false);
  const m = L._dimMeasured(r);
  nearPt(m.a, 0, 0, "a's point"); nearPt(m.b, 200, -40, "b's point, nearer the line");
  // Stood off at one end only is still stood off.
  const half = shape("dimension", [0, 0], [200, 0], { standoff_b: 50 });
  assert.strictEqual(L._dimStoodOff(half), true);
  nearPt(L._dimMeasured(half).a, 0, 0, "that end on its point"); nearPt(L._dimMeasured(half).b, 200, -50, "the other off it");
  assert.strictEqual(L._dimMeasured(shape("dimension", [0, 0], [200, 0], { standoff_b: 0 })), null, "flat on both");

  // Its point dragged: the line stays where it is, the end goes across
  // from the point, the extension line is as long as it takes.
  L._dimEndBegin(r, 1, { a: [0, -100], b: [200, -100] });
  L._dimEndApply({ x: 260, y: 30 }, true);
  nearPt(r.geometry.a, 0, -100, "the other end stays"); nearPt(r.geometry.b, 260, -100, "this one slides along the line");
  assert.deepStrictEqual([r.metadata.standoff, r.metadata.standoff_b], [-100, -130]);
  nearPt(L._dimMeasured(r).b, 260, 30, "the point is where it was dragged to");
  // Not through its own other end: it stops a hair short of it.
  L._dimEndApply({ x: -50, y: 0 }, true);
  nearPt(r.geometry.b, 1, -100, "held at the least length");
  L._dimFollowEnd();
  assert.strictEqual(L._dimFollow, null);
}

// Joined end to end: the place they meet moves for both.
{
  const undo = [];
  const mk = () => {
    const a = Object.assign(shape("dimension", [0, -100], [200, -100], { standoff: -100, standoff_b: -60 }), { uuid: "a" });
    const b = Object.assign(shape("dimension", [200, -100], [500, -100], { standoff: -60, standoff_b: -100 }), { uuid: "b" });
    const off = Object.assign(shape("dimension", [200, -100], [200, -400], { standoff: 20 }), { uuid: "c" });
    const L = layer({ shapes: [a, b, off], _pushUndo: (uuid) => undo.push(uuid) });
    return { a, b, off, L };
  };
  let { a, b, off, L } = mk();
  assert.deepStrictEqual(L._dimLinked(a, 1).map((l) => [l.shape.uuid, l.end]), [["b", 0]], "the one running on from its end, not the one turning off");
  assert.deepStrictEqual(L._dimLinked(a, 0), []);
  assert.deepStrictEqual(L._dimRowOf(a).map((o) => o.uuid), ["b"]);

  // The extension line slid sideways: both lines' ends and the point go.
  L._dimEndBegin(a, 1, a.geometry);
  L._dimEndApply(40, false);
  nearPt(a.geometry.b, 240, -100, "its own end"); nearPt(b.geometry.a, 240, -100, "and its neighbour's");
  nearPt(L._dimMeasured(a).b, 240, -40, "the point moved with the line"); nearPt(L._dimMeasured(b).a, 240, -40, "for both");
  nearPt(b.geometry.b, 500, -100, "the neighbour's far end stays");
  assert.deepStrictEqual(off.geometry, { a: [200, -100], b: [200, -400] }, "one that only starts there is left alone");
  // No further than the neighbour is long.
  L._dimEndApply(900, false);
  nearPt(a.geometry.b, 499, -100, "stopped short of the neighbour's far end");
  L._dimFollowEnd();
  assert.deepStrictEqual(undo, ["b"], "the neighbour's move is its own undo step");

  // The shared point dragged: both extension lines go to it.
  ({ a, b, off, L } = mk());
  L._dimEndBegin(a, 1, a.geometry);
  L._dimEndApply({ x: 180, y: 10 }, true);
  nearPt(L._dimMeasured(a).b, 180, 10, "the dragged one"); nearPt(L._dimMeasured(b).a, 180, 10, "and the one sharing the point");
  nearPt(b.geometry.a, 180, -100, "its line still begins where the other's ends");
  L._dimFollowEnd();

  // Pulled out by its value: the whole row goes, each keeping its points.
  ({ a, b, off, L } = mk());
  L._dragShaftLabel(a, { x: 100, y: -180 });
  near(a.geometry.a[1], b.geometry.a[1], "one line still");
  assert.ok(a.geometry.a[1] < -150, "and further out: " + a.geometry.a[1]);
  nearPt(L._dimMeasured(a).a, 0, 0, "points where they were"); nearPt(L._dimMeasured(b).b, 500, 0, "points where they were");
  near(a.metadata.standoff_b - a.metadata.standoff, 40, "the difference between its extension lines kept");
  assert.deepStrictEqual(off.geometry, { a: [200, -100], b: [200, -400] });
  L._dimFollowEnd();
}

// Which extension line a press is on; the line itself wins where they meet.
{
  const L = layer({ _textDefaultBoxImagePx: () => 20, _shaftHalfWidthImagePx: () => 1 });
  const r = shape("dimension", [0, -100], [200, -100], { standoff: -100, standoff_b: -60 });
  assert.strictEqual(L._dimExtAt(r, { x: 3, y: -40 }), 0, "a's");
  assert.strictEqual(L._dimExtAt(r, { x: 196, y: -70 }), 1, "b's");
  assert.strictEqual(L._dimExtAt(r, { x: 100, y: -98 }), null, "on the line");
  assert.strictEqual(L._dimExtAt(r, { x: 4, y: -99 }), null, "at the corner: the measurement, not the extension line");
  assert.strictEqual(L._dimExtAt(r, { x: 100, y: -40 }), null, "nowhere near");
  assert.strictEqual(L._dimExtAt(shape("dimension", [0, 0], [200, 0]), { x: 0, y: 0 }), null, "none to be on");
  const a = src.indexOf("    _startShapeMove: function");
  assert.ok(/var extEnd = this\._dimExtAt\(shape, this\._toImage\(e\)\);\s+if \(extEnd != null\) \{ this\._startDimExtDrag\(shape, extEnd, e\); return; \}/.test(src.slice(a, a + 3000)), "a press there drags that line");
}

// Scaled, each end keeps its own.
{
  const scaled = extract("_dimScaledStandoff");
  const sn = { g: { a: [0, -100], b: [200, -100] }, meta: { standoff: -100, standoff_b: -60 } };
  const M = (p) => [p[0] * 2, p[1] * 2];
  near(scaled(sn, M), -200, "a's"); near(scaled(sn, M, true), -120, "b's");
  assert.strictEqual(scaled({ g: sn.g, meta: { standoff: -100 } }, M, true), null, "nothing of its own to keep at b");
}

// ── zero-standoff end draws no dot, Shift locks H/V from extension lines ──
{
  const L = layer({
    _constrainAxisPoint: extract("_constrainAxisPoint"),
    _constrainShaftPoint: extract("_constrainShaftPoint"),
    _applyShaftStroke(el, s, w) { el.attrs["stroke-width"] = w; }
  });
  const syncExt = extract("_syncDimExtensions");
  const inkEnds = extract("_dimInkEnds");
  global.svgEl = (tag, attrs) => {
    const n = {
      tag, attrs: Object.assign({}, attrs), cls: new Set(), parentNode: null,
      setAttribute(k, v) { this.attrs[k] = v; },
      classList: { add: (c) => n.cls.add(c) }
    };
    return n;
  };
  const g = {
    kids: [{ tag: "shaft" }],
    get firstChild() { return g.kids[0]; },
    insertBefore(n, ref) { g.kids.splice(g.kids.indexOf(ref), 0, n); n.parentNode = g; },
    removeChild(n) { g.kids.splice(g.kids.indexOf(n), 1); n.parentNode = null; },
    querySelectorAll: (sel) => g.kids.filter((k) => k.cls && k.cls.has(sel.slice(1)))
  };
  const half = shape("dimension", [0, 0], [100, 0], { standoff_b: -60 });
  syncExt.call(L, half, g, { x: 0, y: 0 }, { x: 100, y: 0 }, 2);
  assert.strictEqual(g.querySelectorAll(".etcher-dim-ext").length, 1, "only the non-zero end gets an extension line (no dot on the zero end)");
  const ie = inkEnds.call(L, half, { x: 0, y: 0 }, { x: 100, y: 0 }, 4);
  nearPt(ie.a, 0, 0, "zero-standoff end is not inset");
  nearPt(ie.b, 98, 0, "stood-off end is inset");

  // Shift from an extension line locks strictly H or V and keeps the standoff.
  const upd = extract("_updateDimension");
  const ds = {
    kind: "dimension",
    anchor: { x: 200, y: -30 },
    chain: { x: 0, y: 30 },
    shift: true,
    geometry: { a: [200, -30], b: [200, -30] },
    el: null,
    metadata: {}
  };
  const UL = layer({
    draftState: ds,
    _constrainAxisPoint: extract("_constrainAxisPoint"),
    _constrainShaftPoint: extract("_constrainShaftPoint"),
    _syncDimMagnetDot() {},
    _renderShape() {},
    _positionAllHandles() {}
  });
  upd.call(UL, { x: 340, y: -15 });
  nearPt(ds.geometry.b, 340, -30, "Shift locks strictly horizontal from the extension line");
  near(ds.metadata.standoff, -30, "and keeps the extension line's standoff");
  upd.call(UL, { x: 215, y: 90 });
  nearPt(ds.geometry.b, 200, 90, "or strictly vertical");
  assert.strictEqual(ds.metadata.standoff, undefined, "drawn along the extension line: plain vertical measurement");

  // Two-click placement settles snapping, row-chaining and Shift too.
  const placeArmed = extract("_placeArmedDraft");
  const committed = [];
  const nb = Object.assign(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), { uuid: "nb" });
  const PL = layer({
    shapes: [nb],
    draftState: { kind: "dimension", armed: true, anchor: { x: 200, y: -60 }, chain: { x: 0, y: 60 }, metadata: {} },
    _armedShift: false,
    _isTooCloseToPlace: () => false,
    _constrainAxisPoint: extract("_constrainAxisPoint"),
    _constrainShaftPoint: extract("_constrainShaftPoint"),
    _shaftGeometry: (a, p) => ({ a: [a.x, a.y], b: [p.x, p.y] }),
    _commitShaftDraft(geom) { committed.push({ geom, meta: this.draftState.metadata }); }
  });
  placeArmed.call(PL, { x: 320, y: -55 });
  nearPt(committed[0].geom.b, 320, -60, "two-click snaps onto the neighbour's row");
  near(committed[0].meta.standoff, -60, "and keeps the standoff");

  // Handle drag with Shift on a stood-off dimension locks H/V from the starting foot,
  // and hand-made joined rows move together when dragging their shared point.
  const applyDrag = extract("_applyHandleDrag");
  const h1 = Object.assign(shape("dimension", [0, -60], [100, -60], { standoff: -60 }), { uuid: "h1" });
  const h2 = Object.assign(shape("dimension", [100, -60], [200, -60], { standoff: -60 }), { uuid: "h2" });
  const HL = layer({
    shapes: [h1, h2],
    _constrainAxisPoint: extract("_constrainAxisPoint"),
    _constrainShaftPoint: extract("_constrainShaftPoint")
  });
  applyDrag.call(HL, h1, 1, { x: 112, y: 40 }, { a: [0, -60], b: [100, -60] }, { x: 100, y: 0 }, true);
  nearPt(HL._dimMeasured(h1).b, 100, 40, "Shift locks the extension foot strictly vertically");
  nearPt(HL._dimMeasured(h2).a, 100, 40, "and the hand-made joined neighbour moves with it");

  // dimension_chain keeps handles draggable and allows same-tool grabbing
  // of existing dimensions (including their extended legs).
  const draws = extract("_handlePressDraws");
  assert.strictEqual(draws.call({ annotationMode: true, activeTool: "dimension_chain" }, { kind: "dimension" }), false);
  const armedEdits = extract("_armedToolEdits");
  assert.strictEqual(armedEdits.call({ activeTool: "dimension_chain", _armedFocusBars: () => false }, h1), true);
  const grabTarget = extract("_sameToolGrabTarget");
  const GL = layer({
    activeTool: "dimension_chain",
    shapes: [h1, h2],
    selectedShapes: [h1, h2],
    _liveFocus: () => [h1, h2],
    _shapeContainsPoint: () => true,
    _armedToolEdits: armedEdits,
    _armedFocusBars: () => false,
    _isInSelection: (s) => s === h1 || s === h2,
    _screenPerImagePx: () => 1
  });
  assert.strictEqual(grabTarget.call(GL, { x: 100, y: -30 }), h2, "dimension_chain grabs an extended leg directly");
}

// ── multi-measurements select, box-select and hover as one cohesive piece ─
{
  const mkEl = () => {
    const cls = new Set();
    return { classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) } };
  };
  const d1 = Object.assign(shape("dimension", [0, -60], [100, -60], { standoff: -60, standoff_b: -60 }), { uuid: "d1", el: mkEl() });
  const d2 = Object.assign(shape("dimension", [100, -60], [200, -60], { standoff: -60, standoff_b: -60 }), { uuid: "d2", el: mkEl() });
  const d3 = Object.assign(shape("dimension", [200, -60], [300, -60], { standoff: -60, standoff_b: -60 }), { uuid: "d3", el: mkEl() });
  const solo = Object.assign(shape("dimension", [0, 100], [100, 100]), { uuid: "solo", el: mkEl() });

  const C = layer({
    annotationMode: true,
    shapes: [d1, d2, d3, solo],
    selectedShapes: [],
    _shapeRot: () => 0,
    _shapeBBoxImagePx: extract("_shapeBBoxImagePx"),
    _dimGroupOf: extract("_dimGroupOf"),
    _selectDimGroup: extract("_selectDimGroup"),
    _shapesInBox: extract("_shapesInBox"),
    _onShapeTap: extract("_onShapeTap"),
    _setHoveredShape: extract("_setHoveredShape"),
    _tooltipDocked: () => false,
    _hoverAllowed: () => true,
    _armedFocusBars: () => false,
    _refreshImageRing() {},
    _refreshMediaChrome() {},
    _syncConnectorDots() {},
    _hoverTooltip() {},
    _cancelTooltipOpen() {},
    _scheduleHideTooltip() {},
    _exitEditMode() { this.editingShape = null; },
    _exitTitleEditMode() {},
    _clearSelection() { this.selectedShapes = []; },
    _addToSelection(s) { if (this.selectedShapes.indexOf(s) === -1) this.selectedShapes.push(s); },
    _enterEditMode(s) { this.editingShape = s; },
    _syncStyleInspector() {},
    _syncActionBar() {}
  });

  // Clicking one segment selects the entire chain as one cohesive piece.
  C._onShapeTap(d2);
  assert.deepStrictEqual(C.selectedShapes.map((s) => s.uuid).sort(), ["d1", "d2", "d3"], "clicking one segment selects the whole chain");
  assert.strictEqual(C.editingShape, null, "whole chain selected as a group, not single-segment edit");

  // Clicking a standalone dimension still enters single edit mode.
  C._clearSelection();
  C._onShapeTap(solo);
  assert.strictEqual(C.editingShape, solo, "standalone dimension enters edit mode");

  // Box-selecting even just one corner of d1 selects the entire chain [d1, d2, d3].
  const boxed = C._shapesInBox({ x1: -5, y1: -65, x2: 10, y2: -55 });
  assert.deepStrictEqual(boxed.map((s) => s.uuid).sort(), ["d1", "d2", "d3"], "box-select touching one segment selects the whole chain");

  // Hovering one segment highlights the whole chain, and leaving clears all of them.
  C._setHoveredShape(d1, false);
  assert.strictEqual(d1.el.classList.contains("is-hovered"), true);
  assert.strictEqual(d2.el.classList.contains("is-hovered"), true);
  assert.strictEqual(d3.el.classList.contains("is-hovered"), true);
  assert.strictEqual(solo.el.classList.contains("is-hovered"), false);
  C._setHoveredShape(null, false);
  assert.strictEqual(d1.el.classList.contains("is-hovered"), false);
  assert.strictEqual(d2.el.classList.contains("is-hovered"), false);
  assert.strictEqual(d3.el.classList.contains("is-hovered"), false);

  // Selected on its own, a cohesive 3-segment chain gets 4 deduplicated
  // measure-point handle dots (and no transform box); mixed with another
  // shape it gets the group transform box.
  C._isSingleDimGroupSelection = extract("_isSingleDimGroupSelection");
  C._dimGroupHandleSpecs = extract("_dimGroupHandleSpecs");
  C._handlePositions = extract("_handlePositions");
  C._xfTargets = extract("_xfTargets");
  C._xfOwnsSingle = () => false;
  C.activeTool = null;
  C._onShapeTap(d2);
  assert.strictEqual(C._isSingleDimGroupSelection(), true, "recognised as a single cohesive chain");
  assert.deepStrictEqual(C._xfTargets(), [], "no transform frame on a chain alone");
  const specs = C._dimGroupHandleSpecs(C.selectedShapes);
  assert.strictEqual(specs.length, 4, "3 segments share 2 inner joints -> 4 unique measure-point dots");
  assert.deepStrictEqual(specs.map((s) => s.pt.x).sort((a, b) => a - b), [0, 100, 200, 300], "one dot at every measured point");
  C._addToSelection(solo);
  assert.strictEqual(C._isSingleDimGroupSelection(), false, "mixed with another shape: group selection");
  assert.strictEqual(C._xfTargets().length, 4, "mixed selection gets the transform frame");
}

// ── sticky Shift axis lock from the immutable pickup point ───────────────
{
  const lock = extract("_lockAxisFromOrigin");
  const L = layer({ _lockAxisFromOrigin: lock });
  const origin = { x: 100, y: 0 };
  const state = { axis: null };

  // Start moving right with Shift: locks to horizontal ("x").
  nearPt(L._lockAxisFromOrigin(origin, { x: 140, y: 8 }, state), 140, 0, "locks horizontal");
  assert.strictEqual(state.axis, "x");
  // Move way up high or way down low while still to the right: stays horizontal!
  nearPt(L._lockAxisFromOrigin(origin, { x: 160, y: -300 }, state), 160, 0, "high mouse stays locked horizontal");
  assert.strictEqual(state.axis, "x");
  nearPt(L._lockAxisFromOrigin(origin, { x: 150, y: 400 }, state), 150, 0, "low mouse stays locked horizontal");
  assert.strictEqual(state.axis, "x");
  // Return near the vertical centerline of the pickup point while above it: switches to vertical ("y").
  nearPt(L._lockAxisFromOrigin(origin, { x: 108, y: -120 }, state), 100, -120, "near pickup centerline switches to vertical");
  assert.strictEqual(state.axis, "y");
  // Move far right while locked vertical: stays vertical!
  nearPt(L._lockAxisFromOrigin(origin, { x: 350, y: -140 }, state), 100, -140, "far right stays locked vertical");
  assert.strictEqual(state.axis, "y");
  // Return near the horizontal centerline while to the right: switches back to horizontal ("x").
  nearPt(L._lockAxisFromOrigin(origin, { x: 250, y: -6 }, state), 250, 0, "near horizontal centerline switches back to horizontal");
  assert.strictEqual(state.axis, "x");

  // Drag freely first (mutating standoff_b), then press Shift: still locks
  // to the original pickup point (100, 0), NOT the drifted intermediate point!
  const applyDrag = extract("_applyHandleDrag");
  const h1 = Object.assign(shape("dimension", [0, -60], [100, -60], { standoff: -60, standoff_b: -60 }), { uuid: "s1" });
  const h2 = Object.assign(shape("dimension", [100, -60], [200, -60], { standoff: -60, standoff_b: -60 }), { uuid: "s2" });
  const SL = layer({
    shapes: [h1, h2],
    _dimHandleShift: { origin: { x: 100, y: 0 }, axis: null },
    _lockAxisFromOrigin: lock,
    _constrainAxisPoint: extract("_constrainAxisPoint"),
    _constrainShaftPoint: extract("_constrainShaftPoint")
  });
  const sg = { a: [0, -60], b: [100, -60] };
  // Free drag down-right without Shift (mutates standoff_b to -140).
  applyDrag.call(SL, h1, 1, { x: 130, y: 80 }, sg, { x: 100, y: 0 }, false);
  nearPt(SL._dimMeasured(h1).b, 130, 80, "free drag moves smoothly");
  // Now hold Shift and move right (further right than down): snaps to original y = 0!
  applyDrag.call(SL, h1, 1, { x: 170, y: 20 }, sg, { x: 100, y: 0 }, true);
  nearPt(SL._dimMeasured(h1).b, 170, 0, "Shift locks to original pickup y = 0");
  // Move way down to y = 300 while still right: stays at original y = 0!
  applyDrag.call(SL, h1, 1, { x: 165, y: 300 }, sg, { x: 100, y: 0 }, true);
  nearPt(SL._dimMeasured(h1).b, 165, 0, "stays locked at original pickup y = 0 regardless of mouse height");
}

// ── measure-point dots magnetize to sibling dots' heights ────────────────
{
  const mag = extract("_dimFootHeightMagnet");
  const d1 = Object.assign(shape("dimension", [0, -60], [100, -60], { standoff: -60, standoff_b: -100 }), { uuid: "m1" });
  const d2 = Object.assign(shape("dimension", [100, -60], [200, -60], { standoff: -100, standoff_b: -60 }), { uuid: "m2" });
  const d3 = Object.assign(shape("dimension", [200, -60], [300, -60], { standoff: -60, standoff_b: -140 }), { uuid: "m3" });
  // Feet: f0=(0,0), f1=(100,40), f2=(200,0), f3=(300,80).
  const L = layer({
    shapes: [d1, d2, d3],
    _dimGroupOf: extract("_dimGroupOf"),
    _dimFootHeightMagnet: mag
  });

  // Dragging f3 near f1's height (y=40): snaps to y=40, guide spans f1..f3.
  let p = L._dimFootHeightMagnet(d3, 1, d3.geometry, { x: 310, y: 46 }, null);
  nearPt(p, 310, 40, "snaps to sibling dot's height (y=40)");
  nearPt(L._dimFootGuide.a, 100, 40, "guide starts at aligned sibling f1");
  nearPt(L._dimFootGuide.b, 310, 40, "guide reaches dragged dot");

  // Dragging f3 near f0/f2's height (y=0): snaps to y=0, guide spans all aligned dots f0..f3.
  p = L._dimFootHeightMagnet(d3, 1, d3.geometry, { x: 305, y: 7 }, null);
  nearPt(p, 305, 0, "snaps to f0/f2 height (y=0)");
  nearPt(L._dimFootGuide.a, 0, 0, "guide spans from f0");
  nearPt(L._dimFootGuide.b, 305, 0, "to dragged dot");

  // Out of reach: free, no guide.
  p = L._dimFootHeightMagnet(d3, 1, d3.geometry, { x: 305, y: 25 }, null);
  nearPt(p, 305, 25, "outside reach stays free");
  assert.strictEqual(L._dimFootGuide, null, "no guide when not snapped");

  // Vertical Shift lock on horizontal bar still snaps height while keeping x locked;
  // horizontal Shift lock leaves y untouched.
  p = L._dimFootHeightMagnet(d3, 1, d3.geometry, { x: 300, y: 45 }, "y");
  nearPt(p, 300, 40, "vertical Shift lock snaps y to sibling height");
  p = L._dimFootHeightMagnet(d3, 1, d3.geometry, { x: 320, y: 45 }, "x");
  nearPt(p, 320, 45, "horizontal Shift lock does not nudge locked y");

  // Vertical multi-measurement: snaps column (x) to sibling dots.
  const v1 = Object.assign(shape("dimension", [150, 0], [150, 100], { standoff: -140, standoff_b: -120 }), { uuid: "v1" });
  const v2 = Object.assign(shape("dimension", [150, 100], [150, 200], { standoff: -120, standoff_b: -140 }), { uuid: "v2" });
  // Feet: (10,0), (30,100), (10,200).
  const VL = layer({ shapes: [v1, v2], _dimGroupOf: extract("_dimGroupOf"), _dimFootHeightMagnet: mag });
  VL._dimEndBegin(v1, 1, v1.geometry);
  p = VL._dimFootHeightMagnet(v1, 1, v1.geometry, { x: 16, y: 110 }, null);
  nearPt(p, 10, 110, "vertical chain snaps shared dot x to sibling dots' x=10");
  nearPt(VL._dimFootGuide.a, 10, 0, "vertical guide starts at top aligned dot");
  nearPt(VL._dimFootGuide.b, 10, 200, "vertical guide reaches bottom aligned dot");
}

console.log("measure_standoff_test: ok");
