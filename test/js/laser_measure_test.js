// The laser measure tool on the layer side: where a reading goes, what label
// each kind gets, the rectangle's two readings, the held reading, and that
// it is one undo step like a typed label.
//
//   node test/js/laser_measure_test.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../../priv/static/etcher.js"), "utf8");

function block(startMark, endMark) {
  const start = src.indexOf(startMark);
  assert.ok(start !== -1, startMark);
  const end = src.indexOf(endMark, start);
  return src.slice(start, end + endMark.length);
}
// The constants the methods read, taken from the source itself.
// eslint-disable-next-line no-unused-vars
const MEASURE_UNITS = eval("(" + block("var MEASURE_UNITS = {", "\n  };").replace("var MEASURE_UNITS = ", "").replace(/;$/, "") + ")");
// eslint-disable-next-line no-unused-vars
const MEASURE_SKIP_KINDS = eval(block("var MEASURE_SKIP_KINDS = [", "];").replace("var MEASURE_SKIP_KINDS = ", ""));
// eslint-disable-next-line no-unused-vars
let laserOwner = null;
// eslint-disable-next-line no-unused-vars
const normalizeTitleAlign = (v) => v || null;
let laserState = "on";
// eslint-disable-next-line no-unused-vars
const Laser = { state: () => laserState, supported: () => true, measure: () => Promise.resolve() };
// eslint-disable-next-line no-unused-vars
const READINGS_KEPT = Number(block("var READINGS_KEPT = ", ";").replace("var READINGS_KEPT = ", "").replace(";", ""));
// The readings strip keeps its list in localStorage.
const store = {};
global.window = global.window || {};
window.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); }
};

function lift(name) {
  const head = "    " + name + ": function(";
  const start = src.indexOf(head);
  assert.ok(start !== -1, name);
  const end = src.indexOf("\n    },\n", start);
  return eval("(function(" + src.slice(start + head.length, end + 6) + ")");
}

function classList() {
  const set = new Set();
  return { set, toggle: (c, on) => (on ? set.add(c) : set.delete(c)), contains: (c) => set.has(c) };
}

function layer(fmt = { unit: "mm" }) {
  const prefs = {};
  const self = {
    tools: ["dimension", "measure"],
    shapes: [], selectedShapes: [], editingShape: null, editingTitleShape: null,
    undo: [], emitted: 0, events: [], toasts: [], annotationMode: true, activeTool: "measure",
    _measureFormat: null,
    _isTextKind: (k) => k === "text" || k === "callout",
    _labelRidesShaft: (k) => k === "dimension" || k === "arrow",
    _snapshotShape: (s) => ({ metadata: s.metadata ? JSON.parse(JSON.stringify(s.metadata)) : null }),
    _renderShape: () => {},
    _renderHandles: () => {},
    _syncLabelSection: () => {},
    _emitChanged: () => { self.emitted++; },
    _pushUndo: (uuid, before, after) => self.undo.push({ uuid, before, after }),
    _syncMeasureChip: () => {},
    _showToast: (t) => self.toasts.push(t),
    _dispatch: (name, detail) => self.events.push(detail),
    _commitTextEdit: () => { throw new Error("no editor in these tests"); },
    _getPref: (k) => prefs[k],
    _setPref: (k, v) => { prefs[k] = v; },
    _refreshUndoButtons: () => {},
    _undoStackLimit: 100,
    prefs
  };
  ["_measureOffered", "_readMeasureFormat", "_formatMeasure", "_measureTargetable",
   "_setMeasureTarget", "_clearMeasureTarget", "_syncMeasureMark", "_applyMeasureTo",
   "_onLaserReading", "_setShapeLabel", "_activeMeasureFormat", "_measureLabel",
   "_setMeasureUnit", "_measureUnitChoices",
   "_readingsOn", "_readingsKey", "_loadReadings", "_saveReadings", "_addReading", "_removeReading",
   "_clearReadings", "_usedReadingIds", "_readingTargetNow", "_useReading", "_dropHeldReadingOn",
   "_notePressTarget"
  ].forEach((n) => { self[n] = lift(n); });
  self._syncReadingsStrip = () => { self.stripSyncs = (self.stripSyncs || 0) + 1; };
  // The strip is off in the checks before its own section, so labels carry
  // no reading ids there.
  if (fmt && !("history" in fmt)) fmt = Object.assign({ history: false }, fmt);
  self._measureFormat = self._readMeasureFormat(fmt ? JSON.stringify(fmt) : JSON.stringify({ history: false }));
  return self;
}

let n = 0;
function shape(kind, extra) {
  const s = Object.assign({ uuid: "s" + (++n), kind, el: { classList: classList() }, metadata: null }, extra || {});
  return s;
}
const reading = (metres) => ({ type: "measurement", metres, source: "device" });

// --- Format --------------------------------------------------------------
{
  const l = layer();
  assert.strictEqual(l._formatMeasure(2.28695), "2287 mm", "mm, no decimals, by default");
  assert.strictEqual(layer({ unit: "cm" })._formatMeasure(2.28695), "228.7 cm");
  assert.strictEqual(layer({ unit: "m" })._formatMeasure(2.28695), "2.287 m");
  assert.strictEqual(layer({ unit: "in" })._formatMeasure(0.0254), "1.00 in");
  assert.strictEqual(layer({ unit: "mm", precision: 1, suffix: false })._formatMeasure(2.28695), "2287.0", "half rounds up");
  assert.strictEqual(l._formatMeasure(0.00005 * 45739), "2287 mm");
  assert.strictEqual(l._formatMeasure(1.0005), "1001 mm", "x.5 mm rounds up");
  assert.strictEqual(layer({ unit: "furlong" })._formatMeasure(1), "1.000 m", "unknown unit falls back to metres");
  assert.strictEqual(layer(null)._formatMeasure(1.677), "1.677 m", "metres by default, as the meter shows it");
}

// --- A pulsing dimension takes the reading: label, measured_m, one undo ----
{
  const l = layer();
  const d = shape("dimension");
  l.shapes.push(d);
  l._setMeasureTarget(d);
  assert.ok(d.el.classList.contains("etcher-measure-target"), "pulses while waiting");
  l._onLaserReading(reading(2.28695));
  assert.deepStrictEqual(d.metadata, { title: "2287 mm", measured_m: 2.28695 });
  assert.ok(!d.el.classList.contains("etcher-measure-target"), "stops pulsing");
  assert.strictEqual(l._measureTarget, null);
  assert.strictEqual(l.undo.length, 1, "one undo step");
  assert.strictEqual(l.undo[0].before.metadata, null, "undo goes back to no label");
  assert.strictEqual(l.emitted, 1, "saved once");
  assert.deepStrictEqual(l.events[0], { frescoId: null, metres: 2.28695, text: "2287 mm", source: "device", uuid: d.uuid, held: false });
}

// --- Rectangle: width, then height, in one label ------------------------
{
  const l = layer();
  const r = shape("rectangle");
  l.shapes.push(r);
  l._setMeasureTarget(r);
  l._onLaserReading(reading(0.6));
  assert.strictEqual(r.metadata, null, "nothing written after the width");
  assert.ok(r.el.classList.contains("etcher-measure-target"), "still waiting for the height");
  assert.deepStrictEqual(l._measurePartial, { uuid: r.uuid, width: 0.6 });
  l._onLaserReading(reading(0.9));
  assert.strictEqual(r.metadata.title, "600 × 900 mm", "one unit, at the end");
  assert.deepStrictEqual(r.metadata.measured_m, [0.6, 0.9]);
  assert.deepStrictEqual(r.metadata.title_align, { h: "center", v: "middle" }, "centred like a typed label");
  assert.strictEqual(l.undo.length, 1, "the pair is one undo step");
  assert.ok(!r.el.classList.contains("etcher-measure-target"));
}

// --- Circle gets a diameter mark; text becomes the reading ----------------
{
  const l = layer({ unit: "mm", suffix: false });
  const c = shape("circle");
  const t = shape("text", { metadata: { title: "x" } });
  l.shapes.push(c, t);
  l._setMeasureTarget(c);
  l._onLaserReading(reading(0.6));
  assert.strictEqual(c.metadata.title, "Ø 600");
  l._setMeasureTarget(t);
  l._onLaserReading(reading(1.2));
  assert.strictEqual(t.metadata.title, "1200");
  assert.strictEqual(t.metadata.title_align, undefined, "text kinds keep their own alignment");
}

// --- Nothing waiting: the reading is held, then goes to the next shape -----
{
  const l = layer();
  l._onLaserReading(reading(1.5));
  assert.strictEqual(l._heldReading, 1.5, "held");
  assert.strictEqual(l.events[0].held, true);
  assert.strictEqual(l.undo.length, 0, "nothing guessed");
  const d = shape("dimension");
  l.shapes.push(d);
  l._setMeasureTarget(d);
  assert.strictEqual(d.metadata.title, "1500 mm", "the next shape takes it");
  assert.strictEqual(l._heldReading, null);
  assert.ok(!d.el.classList.contains("etcher-measure-target"), "done, no pulse");
}

// --- One shape selected (no pulse) takes it, as the brief asked -----------
{
  const l = layer();
  const d = shape("dimension", { metadata: { title: "old" } });
  l.shapes.push(d);
  l.selectedShapes = [d];
  l._onLaserReading(reading(0.5));
  assert.strictEqual(d.metadata.title, "500 mm", "replaces the selected label");
  assert.strictEqual(l.undo[0].before.metadata.title, "old");
}

// --- Locked shapes, pictures and ink are never written --------------------
{
  const l = layer();
  const locked = shape("dimension", { readonly: true });
  const img = shape("image");
  const ink = shape("marker");
  assert.strictEqual(l._measureTargetable(locked), false);
  assert.strictEqual(l._measureTargetable(img), false);
  assert.strictEqual(l._measureTargetable(ink), false);
  assert.strictEqual(l._measureTargetable(shape("polygon")), true);
  l.shapes.push(locked);
  l.selectedShapes = [locked];
  l._onLaserReading(reading(0.5));
  assert.strictEqual(locked.metadata, null, "locked shape untouched");
  assert.strictEqual(l._heldReading, 0.5, "held instead");
}

// --- A device error writes nothing and says so ----------------------------
{
  const l = layer();
  const d = shape("dimension");
  l.shapes.push(d);
  l._setMeasureTarget(d);
  l._onLaserReading({ type: "error", status: 3 });
  assert.strictEqual(d.metadata, null);
  assert.ok(/error 3/.test(l.toasts[0]));
  assert.ok(d.el.classList.contains("etcher-measure-target"), "still waiting, try again");
  assert.strictEqual(l.events.length, 0);
}

// --- A target deleted while waiting is not written to ---------------------
{
  const l = layer();
  const d = shape("dimension");
  l.shapes.push(d);
  l._setMeasureTarget(d);
  l.shapes = [];
  l._onLaserReading(reading(0.5));
  assert.strictEqual(d.metadata, null);
  assert.strictEqual(l._heldReading, 0.5);
}

// --- setLabel (the public API's path) -------------------------------------
{
  const l = layer();
  const d = shape("dimension", { metadata: { title: "2287 mm", measured_m: 2.287, color: "red" } });
  assert.strictEqual(l._setShapeLabel(d, "about 2.3 m"), true);
  assert.deepStrictEqual(d.metadata, { title: "about 2.3 m", color: "red" }, "a hand-set label drops the stale reading");
  assert.strictEqual(l.undo.length, 1);
  assert.strictEqual(l._setShapeLabel(d, "about 2.3 m"), true, "same label");
  assert.strictEqual(l.undo.length, 1, "no-op adds no undo step");
  assert.strictEqual(l._setShapeLabel(shape("dimension", { readonly: true }), "x"), false, "locked");
  assert.strictEqual(l._setShapeLabel(shape("text", { metadata: { title: "a" } }), ""), false, "text can't be emptied");
  assert.strictEqual(l._setShapeLabel(null, "x"), false);
}

// --- The unit switch ------------------------------------------------------
{
  const l = layer(null);
  assert.deepStrictEqual(l._measureUnitChoices(), ["m", "cm", "mm"]);
  assert.deepStrictEqual(layer({ unit: "in" })._measureUnitChoices(), ["m", "cm", "mm", "in"], "an imperial host keeps its unit");

  const d = shape("dimension");
  const r = shape("rectangle");
  const typed = shape("dimension");
  const locked = shape("dimension", { readonly: true, metadata: { title: "1.000 m", measured_m: 1 } });
  l.shapes.push(d, r, typed, locked);
  l._setMeasureTarget(d); l._onLaserReading(reading(1.677));
  l._setMeasureTarget(r); l._onLaserReading(reading(0.6)); l._onLaserReading(reading(0.9));
  l._setMeasureTarget(typed); l._onLaserReading(reading(2));
  l._setShapeLabel(typed, "about 2 m");
  typed.metadata.measured_m = 2; // as if typed over a reading
  assert.strictEqual(d.metadata.title, "1.677 m");
  assert.strictEqual(r.metadata.title, "0.600 × 0.900 m");
  const steps = l.undo.length;

  assert.strictEqual(l._setMeasureUnit("mm"), 2, "rewrites the two the meter wrote");
  assert.strictEqual(l.prefs.measure_unit, "mm", "remembered");
  assert.strictEqual(d.metadata.title, "1677 mm");
  assert.strictEqual(r.metadata.title, "600 × 900 mm");
  assert.strictEqual(typed.metadata.title, "about 2 m", "a label typed over is left alone");
  assert.strictEqual(locked.metadata.title, "1.000 m", "a locked one too");
  assert.strictEqual(d.metadata.measured_m, 1.677, "the exact value is kept");
  assert.strictEqual(l.undo.length, steps, "not one step per shape on the update stack");
  assert.strictEqual(l._undoStack.length, 1);
  assert.strictEqual(l._undoStack[0].type, "updates");
  assert.strictEqual(l._undoStack[0].items.length, 2, "one undo step for the lot");
  assert.strictEqual(l._undoStack[0].items[0].before.metadata.title, "1.677 m");

  l._setMeasureUnit("cm");
  assert.strictEqual(d.metadata.title, "167.7 cm");
  l._onLaserReading(reading(0.5));
  assert.strictEqual(l._heldReading, 0.5);
  l._setMeasureTarget(shape("line")); // takes the held reading in the new unit
  assert.strictEqual(l.events[l.events.length - 1].text, "50.0 cm");
  assert.strictEqual(l._setMeasureUnit("cm"), 0, "same unit, nothing to do");
}

// --- The readings strip --------------------------------------------------
// Every reading goes into the strip's list, newest first, kept per drawing;
// a label keeps the ids of the readings it came from, which is what puts a
// check mark on them; a reading clicked in the strip goes onto the selected
// (or pulsing) shape, else waits for a click on one.
{
  const l = layer({ unit: "m", history: true });
  l._offlineKey = "demo:strip";
  const a = shape("dimension"), b = shape("dimension");
  l.shapes.push(a, b);

  // Nothing waiting: held, and listed.
  l._onLaserReading(reading(1.25));
  l._onLaserReading(reading(2.5));
  const list = l._loadReadings();
  assert.deepStrictEqual(list.map((r) => r.m), [2.5, 1.25], "newest first");
  assert.ok(JSON.parse(store["etcher:readings:demo:strip"]).length === 2, "kept in localStorage per drawing");
  assert.strictEqual(l._heldReadingId, list[0].id, "the held reading knows its entry");

  // A selected line takes a clicked reading; its label remembers which.
  l._heldReading = null; l._heldReadingId = null;
  l.editingShape = a;
  l._useReading(list[1].id);
  assert.strictEqual(a.metadata.title, "1.250 m");
  assert.deepStrictEqual(a.metadata.readings, [list[1].id]);
  assert.deepStrictEqual(Object.keys(l._usedReadingIds()), [list[1].id], "checked");

  // Nothing selected: the click picks it, a second click puts it back, and
  // the next shape selected takes it. The same reading can go on two lines.
  l.editingShape = null;
  l._useReading(list[1].id);
  assert.strictEqual(l._heldReadingPicked, true);
  l._useReading(list[1].id);
  assert.strictEqual(l._heldReading, null, "clicked again: put back");
  l._useReading(list[1].id);
  l._dropHeldReadingOn(b);
  assert.strictEqual(b.metadata.title, "1.250 m", "a reading can go on a second line");
  assert.strictEqual(l._heldReading, null);
  assert.strictEqual(l._heldReadingPicked, false);

  // A line just drawn, its label editor open: the press on the reading
  // closes the editor (and with it what was being typed on) before the
  // click arrives. The editor said which line, and that line takes it.
  {
    const fresh = shape("dimension");
    l.shapes.push(fresh);
    l.editingShape = null;
    l._heldReading = null; l._heldReadingId = null; l._heldReadingPicked = false;
    l._readingPressTarget = fresh; l._readingPressAt = Date.now(); // the editor's outside-press handler
    l._notePressTarget();                                           // the chip's own pointerdown
    l._useReading(list[0].id);
    assert.strictEqual(fresh.metadata.title, "2.500 m", "the line just drawn takes the reading");
    assert.strictEqual(l._heldReadingPicked, false, "not picked instead");
    // A press long gone (it became a drag, or never let go) is not used.
    const other = shape("dimension");
    l.shapes.push(other);
    l._readingPressTarget = other; l._readingPressAt = Date.now() - 5000;
    l._useReading(list[0].id);
    assert.strictEqual(other.metadata, null, "a stale press puts nothing anywhere");
    assert.strictEqual(l._heldReadingPicked, true);
    l._useReading(list[0].id);
    l.shapes.splice(l.shapes.indexOf(fresh), 1);
    l.shapes.splice(l.shapes.indexOf(other), 1);
  }

  // A label typed over by other means drops the ids: the check goes with it.
  l._setShapeLabel(a, "1.3 m");
  assert.strictEqual(a.metadata.readings, undefined);
  l._setShapeLabel(b, "x");
  assert.deepStrictEqual(l._usedReadingIds(), {}, "no label uses it now");

  // A reading the meter sends while a line is pulsing goes there, listed
  // and checked at once.
  l._setMeasureTarget(a);
  l._onLaserReading(reading(0.84));
  assert.strictEqual(a.metadata.title, "0.840 m");
  assert.deepStrictEqual(a.metadata.readings, [l._loadReadings()[0].id]);

  // A rectangle's label keeps both readings' ids.
  const r = shape("rectangle");
  l.shapes.push(r);
  l._setMeasureTarget(r);
  l._onLaserReading(reading(0.6));
  l._onLaserReading(reading(0.9));
  const [h, w] = l._loadReadings();
  assert.deepStrictEqual(r.metadata.readings, [w.id, h.id]);

  // Removing an entry: gone from the list; a picked one stops waiting.
  l._useReading(w.id);
  assert.strictEqual(l._heldReadingPicked, true, "nothing selected: picked");
  l._removeReading(w.id);
  assert.ok(!l._loadReadings().some((x) => x.id === w.id), "removed from the list");
  assert.strictEqual(l._heldReading, null, "and no longer waiting");
  l._clearReadings();
  assert.deepStrictEqual(JSON.parse(store["etcher:readings:demo:strip"]), []);
  // Labels stay when the list is cleared.
  assert.strictEqual(r.metadata.title, "0.600 × 0.900 m");
}

// --- measure: %{history: false} turns the strip off ------------------------
{
  const l = layer({ unit: "m", history: false });
  l._onLaserReading(reading(1));
  assert.deepStrictEqual(l._loadReadings(), []);
  assert.strictEqual(l._heldReadingId, null);
}
// --- the meter's state, told by the layer in use ---------------------------
// A layer started while the meter is reconnecting (the viewer moved to the
// next picture) still says "reconnected" when it is back, though the layer
// the meter last worked for is gone. Another layer's meter is not ours to
// announce. And a layer offering :measure asks for a remembered meter.
{
  const subs = [];
  let restores = 0;
  Laser.subscribe = (fn) => { subs.push(fn); return () => {}; };
  Laser.restore = () => { restores++; return Promise.resolve(false); };
  const wire = lift("_wireLaser");
  const make = (annotationMode) => {
    const l = layer({ unit: "m" });
    l.annotationMode = annotationMode;
    l._syncMeasureButtons = () => {};
    l._wireLaser = wire;
    return l;
  };
  const tell = (state) => { laserState = state; subs.slice().forEach((fn) => fn({ type: "state", state })); };

  laserOwner = null;
  laserState = "reconnecting";
  const l = make(true);
  l._wireLaser();
  assert.strictEqual(restores, 1, "asks for a remembered meter");
  tell("on");
  assert.deepStrictEqual(l.toasts, ["Laser meter reconnected"], "the new layer says it");

  tell("reconnecting");
  tell("off");
  assert.deepStrictEqual(l.toasts.slice(1), ["Laser meter disconnected"], "and that it gave up");

  // Not in use (view mode): quiet.
  subs.length = 0;
  laserState = "reconnecting";
  const v = make(false);
  v._wireLaser();
  tell("on");
  assert.deepStrictEqual(v.toasts, [], "a layer not in use says nothing");

  // Another layer owns the meter: quiet here.
  subs.length = 0;
  laserState = "reconnecting";
  const other = make(true);
  other._wireLaser();
  laserOwner = {};
  tell("on");
  assert.deepStrictEqual(other.toasts, [], "another layer's meter");
  laserOwner = null;
  laserState = "on";
}
console.log("laser_measure_test: ok");
