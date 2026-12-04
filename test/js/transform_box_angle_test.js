// The selection frame keeps the angle it was turned to. It used to spring
// back upright on release: a new, bigger box around shapes that had not
// changed shape.
//
//   node test/js/transform_box_angle_test.js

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

const layer = {
  _rotatePoint: lift("_rotatePoint", "pt, cx, cy, deg"),
  _xfUnion: lift("_xfUnion", "targets, angle"),
  _xfHull: lift("_xfHull", "s"),
  _xfShapeAngle: lift("_xfShapeAngle", "s"),
  _xfAngleSig: lift("_xfAngleSig", "targets"),
  _xfAngle: lift("_xfAngle", "targets"),
  _isBoxRotatable: (s) => s.kind === "rectangle",
  _shapeRot: (s) => (s.kind === "rectangle" && s.style && s.style.rotation) || 0,
  _shapeTurn: (s) => (s.style && s.style.turn) || 0,
  _rotBox: (s) => s.geometry,
  _turnablePoints: (s) => s.kind === "line" ? [s.geometry.a, s.geometry.b]
    : s.kind === "polygon" ? s.geometry.points : null,
  _shapeBBoxImagePx(s) {
    if (s.kind === "rectangle") return s.geometry;
    const pts = this._turnablePoints(s);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  },
  _arrowRoute: () => []
};
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} vs ${b}`);
const rot = (p, c, deg) => { const q = layer._rotatePoint({ x: p[0], y: p[1] }, c.x, c.y, deg); return [q.x, q.y]; };

// A 100×40 rectangle turned 30° about its middle: at 30° the frame is the
// rectangle itself, not the 107×85 upright box around it.
{
  const rect = { uuid: "r", kind: "rectangle", geometry: { x: 10, y: 20, w: 100, h: 40 }, style: { rotation: 30 } };
  const box = layer._xfUnion([rect], 30);
  near(box.w, 100, "width"); near(box.h, 40, "height");
  near(box.x, 10, "x"); near(box.y, 20, "y");
}

// A group turned together: the frame around it, turned the same way, is the
// size it was before the turn and sits on the turned middle.
{
  const c = { x: 60, y: 50 };
  const line = { uuid: "l", kind: "line", geometry: { a: [10, 20], b: [110, 20] }, style: {} };
  const poly = { uuid: "p", kind: "polygon", geometry: { points: [[10, 80], [110, 80], [60, 60]] }, style: {} };
  const before = layer._xfUnion([line, poly], 0);
  assert.deepStrictEqual(before, { x: 10, y: 20, w: 100, h: 60 });
  line.geometry = { a: rot([10, 20], c, 40), b: rot([110, 20], c, 40) };
  poly.geometry = { points: poly.geometry.points.map((p) => rot(p, c, 40)) };
  const after = layer._xfUnion([line, poly], 40);
  near(after.w, 100, "width kept"); near(after.h, 60, "height kept");
  near(after.x + after.w / 2, 60, "middle x"); near(after.y + after.h / 2, 50, "middle y");
  const upright = layer._xfUnion([line, poly], 0);
  assert.ok(upright.w > 110 && upright.h > 100, "which the upright box around them is not");
}

// The angle: what the selection was last turned to, for as long as its
// shapes stay turned as they were then.
{
  const a = { uuid: "a", kind: "line", geometry: { a: [0, 0], b: [1, 1] }, style: { turn: 25 } };
  const b = { uuid: "b", kind: "rectangle", geometry: { x: 0, y: 0, w: 1, h: 1 }, style: { rotation: 70 } };
  const l = Object.assign({}, layer);
  assert.strictEqual(l._xfAngle([a, b]), 0, "shapes turned differently, nothing remembered: upright");
  l._xfMemo = { sig: l._xfAngleSig([a, b]), angle: 25 };
  assert.strictEqual(l._xfAngle([a, b]), 25, "remembered");
  assert.strictEqual(l._xfAngle([a]), 25, "one shape: its own turn");
  assert.strictEqual(l._xfAngle([b]), 70);
  a.style = { turn: 0 };
  assert.strictEqual(l._xfAngle([a, b]), 0, "an undo of the turn drops what was remembered");
  b.style = { rotation: 0 };
  assert.strictEqual(l._xfAngle([a, b]), 0);
  a.style = { turn: 15 }; b.style = { rotation: 15 };
  assert.strictEqual(l._xfAngle([a, b]), 15, "all turned alike: the frame stands with them");
  const circle = { uuid: "c", kind: "circle", geometry: { cx: 0, cy: 0, r: 5 }, style: {} };
  assert.strictEqual(l._xfAngle([a, circle]), 0, "a shape with no turn of its own: upright unless remembered");
}

// The wiring.
assert.ok(src.includes("var angle = xf.drag ? xf.drag.angle : this._xfAngle(xf.targets);"));
assert.ok(src.includes("var turn = angle + (xf.turn || 0);"));
assert.ok(/if \(changed && xf\.turn\) \{\s+self\._xfMemo = \{/.test(src), "a turn is remembered on release");
assert.ok(src.includes("if (ev.shiftKey && !th && !thinX && !thinY) {"), "a turned frame scales evenly");

console.log("transform box angle: all checks passed");
