// A hovered or selected shape is marked by a thin blue line along its own
// lines: a separate element after the shape, never a filter on it. And a
// many-cornered line from the line tool gets no frame when selected alone.
//
//   node test/js/outline_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "priv", "static", "etcher.js"), "utf8");

function lift(name, signature) {
  const needle = `    ${name}: function(${signature}) {`;
  const start = src.indexOf(needle);
  assert.notStrictEqual(start, -1, `could not find ${name} in etcher.js`);
  const end = src.indexOf("\n    },", start);
  return eval("(" + src.slice(start, end + "\n    }".length).replace(`${name}: function`, "function") + ")");
}

// ── which shapes get one ────────────────────────────────────────────────
{
  const wanted = lift("_outlineWanted", "shape");
  const shape = (kind, ...classes) => ({ kind, el: { parentNode: {}, classList: { contains: (c) => classes.includes(c) } } });
  const on = { annotationMode: true }, off = { annotationMode: false };
  assert.strictEqual(wanted.call(on, shape("line")), false, "neither hovered nor selected");
  assert.strictEqual(wanted.call(on, shape("line", "is-hovered")), true);
  assert.strictEqual(wanted.call(on, shape("rectangle", "is-selected")), true);
  assert.strictEqual(wanted.call(on, shape("arrow", "is-multi-selected")), true);
  assert.strictEqual(wanted.call(on, shape("freehand", "is-editing")), true);
  assert.strictEqual(wanted.call(on, shape("line", "is-hovered", "is-draft")), false, "not a shape still being drawn");
  assert.strictEqual(wanted.call(on, shape("line", "is-hovered", "is-erasing")), false, "not one under the eraser");
  assert.strictEqual(wanted.call(on, shape("text", "is-selected")), false, "text frames itself");
  assert.strictEqual(wanted.call(off, shape("line", "is-hovered")), false, "only while annotating");
  assert.strictEqual(wanted.call(on, { kind: "line", el: { parentNode: null, classList: { contains: () => true } } }), false);
}

// ── one per shape, straight after it, rebuilt only when it changed ───────
{
  const sync = lift("_syncOutlines", "");
  let built = 0;
  const parent = {
    kids: [],
    insertBefore(n, before) { n.parentNode = this; const i = before ? this.kids.indexOf(before) : -1; if (i === -1) this.kids.push(n); else this.kids.splice(i, 0, n); },
    removeChild(n) { this.kids.splice(this.kids.indexOf(n), 1); n.parentNode = null; }
  };
  const mk = (html) => { const el = { outerHTML: html, parentNode: parent, get nextSibling() { return parent.kids[parent.kids.indexOf(el) + 1] || null; } }; parent.kids.push(el); return el; };
  const a = { kind: "line", el: mk("<a1>"), want: true }, b = { kind: "line", el: mk("<b1>"), want: false };
  const layer = {
    shapes: [a, b], handle: null,
    _outlineWanted: (s) => s.want,
    _buildOutline: () => { built++; return { outline: built }; }
  };
  sync.call(layer);
  assert.strictEqual(built, 1);
  assert.deepStrictEqual(parent.kids, [a.el, a._outline, b.el], "straight after its shape: over its ink, under the dots");
  sync.call(layer);
  assert.strictEqual(built, 1, "nothing changed: nothing rebuilt");
  a.el.outerHTML = "<a2>";
  sync.call(layer);
  assert.strictEqual(built, 2, "the shape moved: redrawn");
  assert.strictEqual(parent.kids.length, 3, "and the old one is gone");
  // re-stacked: the shape goes to the end, its outline follows
  parent.removeChild(a.el); a.el.parentNode = parent; parent.kids.push(a.el);
  sync.call(layer);
  assert.deepStrictEqual(parent.kids.slice(-2), [a.el, a._outline]);
  a.want = false; b.want = true;
  sync.call(layer);
  assert.strictEqual(a._outline, null);
  assert.deepStrictEqual(parent.kids, [b.el, b._outline, a.el]);
}

// ── a frame around one shape: hand-drawn strokes only ────────────────────
{
  const owns = lift("_xfOwnsSingle", "shape");
  const corner = (x, y) => ({ p: [x, y], hIn: null, hOut: null, type: "corner" });
  assert.strictEqual(owns({ kind: "marker", geometry: { points: [] } }), true);
  assert.strictEqual(owns({ kind: "freehand", geometry: { nodes: [corner(0, 0), { p: [5, 5], hIn: [1, 1], hOut: null, type: "smooth" }] } }), true, "a drawn curve");
  assert.strictEqual(owns({ kind: "freehand", geometry: { points: [[0, 0], [1, 1]] } }), true, "a legacy stroke");
  assert.strictEqual(owns({ kind: "freehand", geometry: { nodes: [corner(0, 0), corner(5, 5), corner(9, 0)] } }), false,
    "the line tool's many-cornered line is moved by its dots");
  assert.strictEqual(owns({ kind: "line", geometry: {} }), false);
  assert.strictEqual(owns({ kind: "marker", readonly: true }), false);
  assert.strictEqual(owns(null), false);
}

// ── wiring ───────────────────────────────────────────────────────────────
assert.ok(src.includes("self._wireOutlines(container);"), "watched from the overlay");
assert.ok(src.includes("if (shape._outline) self._scheduleOutlines();"), "follows every render of its shape");
assert.ok(src.includes('".etcher-outline, .etcher-outline * { pointer-events: none !important; }"'), "never takes a press");
assert.ok(/copy\.setAttribute\("class", "etcher-outline"\)/.test(src) && /a\.name\.indexOf\("data-"\) === 0/.test(src),
  "the copy carries no shape class and no uuid");
assert.ok(!/\.etcher-shape\.is-(hovered|selected)[^{]*\{[^}]*drop-shadow/.test(src), "and still no glow on the shape itself");

console.log("outline: all checks passed");
