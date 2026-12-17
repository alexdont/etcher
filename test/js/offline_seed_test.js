// Etcher.offline.seed: a host that downloads a drawing for offline use puts
// the server's shapes in, so a layer opened offline starts from them — never
// over changes this device has not sent.
//
//   node test/js/offline_seed_test.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

// A small in-memory IndexedDB: open (with upgrade), stores keyed by keyPath,
// get / put / delete / getAll, transactions that complete on the next tick.
function fakeIndexedDB() {
  const dbs = {};
  const later = (fn) => setTimeout(fn, 0);
  function makeDb(name) {
    const stores = {};
    const keyPaths = {};
    const db = {
      objectStoreNames: { contains: (n) => n in stores },
      createObjectStore(n, opts) { stores[n] = new Map(); keyPaths[n] = opts.keyPath; },
      close() {},
      transaction(n) {
        const tx = { oncomplete: null, onerror: null };
        const req = (fn) => { const r = { onsuccess: null, onerror: null }; later(() => { r.result = fn(); r.onsuccess && r.onsuccess(); later(() => tx.oncomplete && tx.oncomplete()); }); return r; };
        tx.objectStore = () => ({
          get: (k) => req(() => stores[n].get(k)),
          getAll: () => req(() => Array.from(stores[n].values())),
          put: (v) => req(() => { stores[n].set(v[keyPaths[n]], v); }),
          delete: (k) => req(() => { stores[n].delete(k); }),
        });
        return tx;
      },
    };
    return db;
  }
  return {
    databases: () => Promise.resolve(Object.keys(dbs).map((name) => ({ name }))),
    open(name) {
      const r = { onsuccess: null, onerror: null, onupgradeneeded: null };
      later(() => {
        const fresh = !dbs[name];
        if (fresh) dbs[name] = makeDb(name);
        r.result = dbs[name];
        if (r.onupgradeneeded) r.onupgradeneeded();
        r.onsuccess && r.onsuccess();
      });
      return r;
    },
    deleteDatabase(name) { const r = {}; later(() => { delete dbs[name]; r.onsuccess && r.onsuccess(); }); return r; },
  };
}

const src = fs.readFileSync(path.join(__dirname, "..", "..", "priv", "static", "etcher.js"), "utf8");
const start = src.indexOf("  var Offline = (function() {");
const end = src.indexOf("  window.Etcher.offline = Offline;", start);
assert.ok(start !== -1 && end !== -1, "offline block");

function load(nav) {
  const win = { location: { pathname: "/", search: "", href: "http://x/" }, addEventListener() {} };
  const idb = fakeIndexedDB();
  const O = new Function("window", "navigator", "document", "indexedDB", "File", "Blob", "setTimeout",
    "var self = this;" + src.slice(start, end) + "  return Offline;")
    .call({}, win, nav, undefined, idb, global.File || class File extends Blob { constructor(b, n, o) { super(b, o); this.name = n; } }, Blob, setTimeout);
  O.__idb = idb;
  return O;
}


function readDoc(O, key) {
  return new Promise((resolve) => {
    const r = O.__idb.open("etcher-offline");
    r.onsuccess = () => {
      const req = r.result.transaction("docs").objectStore("docs").get(key);
      req.onsuccess = () => resolve(req.result || null);
    };
  });
}
function writeDoc(O, doc) {
  return new Promise((resolve) => {
    const r = O.__idb.open("etcher-offline");
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("docs")) r.result.createObjectStore("docs", { keyPath: "key" }); };
    r.onsuccess = () => {
      const tx = r.result.transaction("docs", "readwrite");
      tx.objectStore("docs").put(doc);
      tx.oncomplete = resolve;
    };
  });
}

(async () => {
  const shapes = [{ uuid: "a", kind: "rect", geometry: { x: 1 }, extra: "dropped", style: null }];

  // Stored as the server's, nothing unsent.
  let O = load({});
  assert.strictEqual(await O.seed("file:1", shapes), true);
  let doc = await readDoc(O, "file:1");
  assert.deepStrictEqual(doc.base, [{ uuid: "a", kind: "rect", geometry: { x: 1 } }], "only the saved fields");
  assert.deepStrictEqual(doc.local, doc.base);
  assert.strictEqual(doc.dirty, false);
  assert.strictEqual(await O.pending(), 0);

  // A newer server copy replaces a clean one.
  assert.strictEqual(await O.seed("file:1", [{ uuid: "b", kind: "line" }]), true);
  doc = await readDoc(O, "file:1");
  assert.deepStrictEqual(doc.local.map((s) => s.uuid), ["b"]);

  // Changes not sent yet stay untouched.
  O = load({});
  const dirty = { key: "file:2", base: [], local: [{ uuid: "mine" }], dirty: true, seq: 3, mode: true };
  await writeDoc(O, dirty);
  assert.strictEqual(await O.seed("file:2", shapes), false);
  assert.deepStrictEqual(await readDoc(O, "file:2"), dirty);

  // No key: nothing.
  assert.strictEqual(await O.seed("", shapes), false);
  // sync: changes sent with no LiveView, merged with the server's own.
  O = load({});
  const mine = { uuid: "m", kind: "rect", geometry: { x: 2 } };
  const theirs = { uuid: "t", kind: "line", geometry: { x: 9 } };
  await writeDoc(O, { key: "file:3", base: [shapes[0]].map((x) => ({ uuid: x.uuid, kind: x.kind, geometry: x.geometry })), local: [{ uuid: "a", kind: "rect", geometry: { x: 1 } }, mine], dirty: true, seq: 4, mode: true });
  await writeDoc(O, { key: "file:4", base: [], local: [], dirty: false, seq: 0 });
  assert.deepStrictEqual(await O.dirtyKeys(), ["file:3"]);
  let saved = null;
  let r = await O.sync("file:3", {
    fetch: () => [{ uuid: "a", kind: "rect", geometry: { x: 1 } }, theirs],
    save: (list) => { saved = list; return true; },
  });
  assert.strictEqual(r.sent, 1);
  assert.strictEqual(r.failed, false);
  assert.deepStrictEqual(saved.map((x) => x.uuid).sort(), ["a", "m", "t"], "mine added, theirs kept");
  doc = await readDoc(O, "file:3");
  assert.strictEqual(doc.dirty, false);
  assert.deepStrictEqual(doc.base.map((x) => x.uuid).sort(), ["a", "m", "t"]);
  assert.strictEqual(doc.mode, true);
  assert.deepStrictEqual(await O.dirtyKeys(), []);

  // A save the server refused: still unsent.
  await writeDoc(O, { key: "file:5", base: [], local: [mine], dirty: true, seq: 1 });
  r = await O.sync("file:5", { fetch: () => [], save: () => false });
  assert.strictEqual(r.failed, true);
  assert.strictEqual((await readDoc(O, "file:5")).dirty, true);

  // A deletion made on the device reaches the server.
  await writeDoc(O, { key: "file:6", base: [theirs], local: [], dirty: true, seq: 1 });
  r = await O.sync("file:6", { fetch: () => [theirs], save: (list) => { saved = list; return true; } });
  assert.deepStrictEqual(saved, []);

  // Nothing unsent: nothing asked.
  let asked = false;
  r = await O.sync("file:4", { fetch: () => { asked = true; return []; }, save: () => true });
  assert.strictEqual(asked, false);
  assert.strictEqual(r.sent, 0);

  // A failing fetch: kept, reported.
  await writeDoc(O, { key: "file:7", base: [], local: [mine], dirty: true, seq: 1 });
  r = await O.sync("file:7", { fetch: () => Promise.reject(new Error("offline")), save: () => true });
  assert.strictEqual(r.failed, true);
  assert.strictEqual((await readDoc(O, "file:7")).dirty, true);

  console.log("offline_seed_test: ok");
})().catch((e) => { console.error(e); process.exit(1); });
