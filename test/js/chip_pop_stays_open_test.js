// A style pop-up stays open while its own controls are used.
//
// Every saved preference is re-applied through `_applyPanelPref`
// (`_setPref` → `_applyPrefs`), and it closed any open pop-up each time. A
// slider remembers the tool's style on every step, so with a drawing tool
// armed the opacity pop-up closed at the first move of its slider. It closes
// when the panel's SIZE changes, which is what its layout depends on.
//
//   node test/js/chip_pop_stays_open_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "priv", "static", "etcher.js"), "utf8");

const start = src.indexOf("_applyPanelPref: function(mode) {");
assert.ok(start > 0, "_applyPanelPref is there");
// Up to the point where the panel takes its new size: the part under test.
const head = src.slice(src.indexOf("{", start) + 1, src.indexOf("// What the ⋯ menu carries", start));
const run = new Function("mode", head);

function layer(size) {
  return {
    closed: 0,
    _openChip: {},
    _closeChipPop() { this.closed++; },
    stylePanel: {
      size,
      getAttribute() { return this.size; },
      setAttribute(_name, value) { this.size = value; }
    }
  };
}

{ const l = layer("full"); run.call(l, "full");
  assert.strictEqual(l.closed, 0, "the same size re-applied: the pop-up stays"); }
{ const l = layer(null); run.call(l, undefined);
  assert.strictEqual(l.closed, 0, "no size set yet and none saved: both mean full"); }
{ const l = layer("compact"); run.call(l, "compact");
  assert.strictEqual(l.closed, 0, "the strip re-applied: the pop-up stays"); }
{ const l = layer("full"); run.call(l, "compact");
  assert.strictEqual(l.closed, 1, "the panel narrowed: the pop-up closes");
  assert.strictEqual(l.stylePanel.size, "compact"); }
{ const l = layer("compact"); run.call(l, "hidden");
  assert.strictEqual(l.closed, 1, "the panel hidden: the pop-up closes"); }

console.log("chip pop stays open: all checks passed");
