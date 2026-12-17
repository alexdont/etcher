// `mode_memory`: layers sharing a name open in the mode the last one was
// left in, for the tab. A viewer's next/previous picture stays in Annotate;
// a layer going away does not count as leaving Annotate.
//
//   node test/js/mode_memory_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "..", "priv", "static", "etcher.js"), "utf8");

// The two helpers, run against a fake sessionStorage.
const start = src.indexOf('  var MODE_MEMORY_PREFIX = "etcher:mode:";');
const end = src.indexOf("\n  }", src.indexOf("function rememberMode(")) + 4;
assert.ok(start > 0 && end > start, "helpers found");
const store = {};
const window = { sessionStorage: {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
} };
const api = eval(src.slice(start, end) + "\n; ({ modeRemembered, rememberMode })");

assert.strictEqual(api.modeRemembered("viewer"), false, "nothing remembered: View");
api.rememberMode("viewer", true);
assert.strictEqual(store["etcher:mode:viewer"], "annotate", "the documented key and value");
assert.strictEqual(api.modeRemembered("viewer"), true);
assert.strictEqual(api.modeRemembered("other"), false, "per name");
api.rememberMode("viewer", false);
assert.strictEqual(api.modeRemembered("viewer"), false, "left in View: forgotten");

// No storage (private mode, blocked): View, no throw.
const brokenWindow = { sessionStorage: { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } } };
const broken = (function(window) { return eval(src.slice(start, end) + "\n; ({ modeRemembered, rememberMode })"); })(brokenWindow);
assert.strictEqual(broken.modeRemembered("viewer"), false);
assert.doesNotThrow(() => broken.rememberMode("viewer", true));

// Wiring.
assert.ok(src.includes("self._modeMemory = self.el.dataset.modeMemory || null;"), "read from data-mode-memory");
assert.ok(/self\._ready = true;\s*if \(self\._modeMemory && modeRemembered\(self\._modeMemory\) && !self\.annotationMode\) \{\s*self\._setAnnotationMode\(true\);/.test(src),
  "a new layer of the group opens in Annotate once ready");
assert.ok(/if \(self\._modeMemory\) rememberMode\(self\._modeMemory, on\);\s*self\._dispatch\("etcher:mode-changed"/.test(src),
  "every mode change is remembered");
assert.ok(/this\._modeMemory = null;\s*this\._setAnnotationMode\(false\);\s*\},/.test(src),
  "going away does not forget Annotate");

console.log("mode memory: all checks passed");
