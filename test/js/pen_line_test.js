// The line tool is a pen: every click after the first sets a corner and the
// line carries on; a right click, Enter, Escape or a click on the corner just
// set ends it. Two corners commit as a plain `line`, three or more as a
// `freehand` of corner nodes, unfilled.
//
//   node test/js/pen_line_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "priv", "static", "etcher.js"), "utf8");

function method(name, args) {
  const start = src.indexOf("    " + name + ": function(" + args + ") {");
  assert.ok(start > 0, name + " is there");
  const end = src.indexOf("\n    },\n", start);
  return new Function("svgEl", "return function(" + args + ") {" + src.slice(src.indexOf("{", start) + 1, end) + "\n}")(svgEl);
}
function el() {
  return {
    removed: false, children: [], classList: { add() {} },
    parentNode: { removeChild(c) { c.removed = true; } },
    querySelector() { return null; }
  };
}
function svgEl() { return el(); }

function layer() {
  const l = {
    committed: null, cancelled: 0, rendered: 0, activeColor: "#f00",
    svg: { appendChild() {} },
    _penPlace: method("_penPlace", "d, pt"),
    _penActive: method("_penActive", ""),
    _penFinish: method("_penFinish", ""),
    _constrainShaftPoint(a, pt) { return { x: pt.x, y: a.y }; },
    _isTooCloseToPlace(a, b) { return Math.hypot(b.x - a.x, b.y - a.y) < 4; },
    _renderShape() { this.rendered++; },
    _applyShapeColor() {},
    _styleForNewShape(kind) { return { color: "#f00", width: 3, from: kind }; },
    _cancelDraft() { this.cancelled++; this.draftState = null; },
    _commitShaftDraft(geom) { this.committed = { kind: "line", geometry: geom }; this.draftState = null; },
    _finalizeShape(kind, geometry, _el, _after, style) { this.committed = { kind, geometry, style }; this.draftState = null; }
  };
  // As the first click leaves it: armed, following the pointer.
  l.draftState = { kind: "line", armed: true, anchor: { x: 10, y: 10 }, geometry: { a: [10, 10], b: [10, 10] }, el: el() };
  return l;
}

{ // clicks add corners and keep the draft armed
  const l = layer();
  assert.strictEqual(l._penPlace(l.draftState, { x: 50, y: 10 }), true);
  assert.strictEqual(l._penPlace(l.draftState, { x: 50, y: 60 }), true);
  assert.deepStrictEqual(l.draftState.pen, [[10, 10], [50, 10], [50, 60]]);
  assert.deepStrictEqual(l.draftState.anchor, { x: 50, y: 60 }, "the line carries on from the last corner");
  assert.strictEqual(l.draftState.armed, true);
  assert.strictEqual(l.committed, null, "nothing is committed by a click");

  // ending it: a freehand of corner nodes, in the line's style, unfilled
  assert.strictEqual(l._penFinish(), true);
  assert.strictEqual(l.committed.kind, "freehand");
  assert.deepStrictEqual(l.committed.geometry.nodes, [
    { p: [10, 10], hIn: null, hOut: null, type: "corner" },
    { p: [50, 10], hIn: null, hOut: null, type: "corner" },
    { p: [50, 60], hIn: null, hOut: null, type: "corner" }
  ]);
  assert.strictEqual(l.committed.style.from, "line");
  assert.strictEqual(l.committed.style.fill, "none");
}

{ // two corners: the plain line it always was
  const l = layer();
  l._penPlace(l.draftState, { x: 80, y: 40 });
  l._penFinish();
  assert.deepStrictEqual(l.committed, { kind: "line", geometry: { a: [10, 10], b: [80, 40] } });
}

{ // ended with only the first click: nothing drawn
  const l = layer();
  assert.strictEqual(l._penFinish(), true);
  assert.strictEqual(l.cancelled, 1);
  assert.strictEqual(l.committed, null);
}

{ // a click on the corner just set ends the line there
  const l = layer();
  l._penPlace(l.draftState, { x: 50, y: 10 });
  l._penPlace(l.draftState, { x: 50, y: 60 });
  l._penPlace(l.draftState, { x: 51, y: 61 });
  assert.strictEqual(l.committed.kind, "freehand");
  assert.strictEqual(l.committed.geometry.nodes.length, 3, "the repeated click adds no corner");
}

{ // a double-click that never left the first point draws nothing
  const l = layer();
  l._penPlace(l.draftState, { x: 11, y: 10 });
  assert.strictEqual(l.cancelled, 1);
  assert.strictEqual(l.committed, null);
}

{ // Shift squares the segment off the last corner
  const l = layer();
  l.draftState.shift = true;
  l._penPlace(l.draftState, { x: 70, y: 13 });
  assert.deepStrictEqual(l.draftState.pen[1], [70, 10]);
}

{ // not a pen: a line still being dragged, another kind, no draft
  const l = layer();
  l.draftState.armed = false;
  assert.strictEqual(l._penFinish(), false);
  l.draftState = { kind: "rectangle", armed: true };
  assert.strictEqual(l._penFinish(), false);
  l.draftState = null;
  assert.strictEqual(l._penFinish(), false);
}

// The wiring: an armed line draft goes to the pen, a release never commits an
// armed draft, and right click / Enter / Escape end the line.
assert.ok(/draft === this\.draftState && draft\.kind === "line"\) return this\._penPlace\(draft, pt\)/.test(src));
assert.ok(/if \(this\.draftState\.armed\) return;\s+var pt = this\._toImage\(e\);/.test(src));
assert.ok(/addEventListener\("contextmenu", function\(e\) \{\s+if \(!self\.annotationMode\) return;[\s\S]{0,200}if \(self\._penActive\(\)\) \{/.test(src));
assert.ok(/e\.key === "Enter" && self\._penActive\(\)/.test(src));
assert.ok(/_escapeLadder: function\(\) \{[\s\S]{0,120}this\._penActive\(\) && this\.draftState\.pen/.test(src));

console.log("pen line: all checks passed");
