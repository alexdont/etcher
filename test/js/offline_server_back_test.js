// Back online after working offline: the page reloads so the online path
// sends the changes — unless a laser meter is linked (a reload would mean
// pairing it again), where a bar offers the reload instead; and a host that
// cancels `etcher:server-back` handles it itself.
//
//   node test/js/offline_server_back_test.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../../priv/static/etcher.js"), "utf8");

function lift(name) {
  const start = src.indexOf("    function " + name + "(");
  assert.ok(start !== -1, name);
  const end = src.indexOf("\n    }\n", start);
  return src.slice(start, end + 7);
}
const body = ["serverBack", "showBackBar", "watchForServer"].map(lift).join("\n") +
  "\nreturn { watchForServer: watchForServer };";

// Minimal DOM: elements with style/text/children, a body, query by class.
function makeDom() {
  const all = [];
  function el(tag) {
    const e = {
      tag, className: "", style: {}, textContent: "", children: [], listeners: {}, attrs: {}, removed: false,
      setAttribute(k, v) { e.attrs[k] = v; },
      appendChild(c) { e.children.push(c); all.push(c); return c; },
      addEventListener(n, fn) { e.listeners[n] = fn; },
      remove() { e.removed = true; },
      click() { e.listeners.click && e.listeners.click(); }
    };
    return e;
  }
  const docListeners = {};
  const document = {
    body: el("body"),
    createElement: el,
    addEventListener(n, fn) { docListeners[n] = fn; },
    querySelector(sel) {
      const cls = sel.replace(/^\./, "");
      return all.find((e) => !e.removed && e.className === cls) || null;
    }
  };
  return { document, docListeners, all };
}

function setup({ laser = "off", cancel = false, serverUp = true, layers = 1 } = {}) {
  const dom = makeDom();
  const intervals = [];
  const winListeners = {};
  const events = [];
  let reloads = 0;
  const window = {
    location: { href: "http://x/admin/media?file=1", reload() { reloads++; } },
    addEventListener(n, fn) { winListeners[n] = fn; },
    dispatchEvent(ev) {
      events.push(ev);
      if (cancel) ev.defaultPrevented = true;
      return !ev.defaultPrevented;
    }
  };
  class CustomEvent { constructor(type, init) { this.type = type; this.cancelable = !!(init && init.cancelable); this.defaultPrevented = false; } }
  let fetches = 0;
  const fetch = () => { fetches++; return Promise.resolve({ ok: serverUp }); };
  const Laser = { state: () => laser };
  const fns = new Function("window", "document", "fetch", "Laser", "CustomEvent", "setInterval", "clearInterval", "setTimeout", "PROBE_MS", body)(
    window, dom.document, fetch, Laser, CustomEvent,
    (fn) => { intervals.push({ fn, on: true }); return intervals.length - 1; },
    (id) => { if (intervals[id]) intervals[id].on = false; },
    (fn) => fn(), 5000);
  for (let i = 0; i < layers; i++) fns.watchForServer();
  const tick = async () => { intervals.filter((i) => i.on).forEach((i) => i.fn()); await new Promise((r) => setImmediate(r)); };
  return { dom, tick, events, reloads: () => reloads, fetches: () => fetches, intervals, bar: () => dom.document.querySelector(".etcher-back-bar") };
}

(async () => {
  // No meter: reload, as before.
  let t = setup();
  await t.tick();
  assert.strictEqual(t.reloads(), 1, "reloads with no meter");
  assert.strictEqual(t.events.length, 1);
  assert.strictEqual(t.events[0].type, "etcher:server-back");
  assert.ok(t.events[0].cancelable);
  await t.tick();
  assert.strictEqual(t.fetches(), 1, "stops probing once the server answered");

  // Server still down: nothing.
  t = setup({ serverUp: false });
  await t.tick(); await t.tick();
  assert.strictEqual(t.reloads(), 0);
  assert.strictEqual(t.events.length, 0);
  assert.strictEqual(t.fetches(), 2, "keeps probing while down");

  // Meter linked (on, or reconnecting): the page stays, a bar offers the reload.
  for (const laser of ["on", "reconnecting"]) {
    t = setup({ laser, layers: 2 }); // two offline layers on the page, each watching
    await t.tick();
    assert.strictEqual(t.reloads(), 0, "no reload with the meter " + laser);
    const bar = t.bar();
    assert.ok(bar, "bar shown with the meter " + laser);
    assert.match(bar.children[0].textContent, /Connection is back/);
    await t.tick();
    assert.strictEqual(t.dom.all.filter((e) => e.className === "etcher-back-bar").length, 1, "one bar");
    bar.children[1].click();
    assert.strictEqual(t.reloads(), 1, "Reload now reloads");
  }
  t = setup({ laser: "on" });
  await t.tick();
  t.bar().children[2].click();
  assert.strictEqual(t.bar(), null, "Later closes the bar");
  assert.strictEqual(t.reloads(), 0);

  // A host that handles it: no reload, no bar.
  t = setup({ cancel: true });
  await t.tick();
  assert.strictEqual(t.reloads(), 0, "cancelled: no reload");
  assert.strictEqual(t.bar(), null, "cancelled: no bar");
  t = setup({ cancel: true, laser: "on" });
  await t.tick();
  assert.strictEqual(t.bar(), null, "cancelled with a meter: no bar either");

  // Not during a drag.
  t = setup();
  t.dom.docListeners.pointerdown();
  await t.tick();
  assert.strictEqual(t.reloads(), 0, "not mid-drag");
  t.dom.docListeners.pointerup();
  await t.tick();
  assert.strictEqual(t.reloads(), 1);

  console.log("offline_server_back_test: ok");
})().catch((e) => { console.error(e); process.exit(1); });
