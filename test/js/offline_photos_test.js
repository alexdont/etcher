// Photos kept on this device in offline mode: the original waits in the
// `files` store until an uploader has stored it, then the shape's preview is
// swapped for the stored URL and the record goes. A failed upload keeps it.
//
//   node test/js/offline_photos_test.js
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
  return O;
}

function fakeLayer(shapes, upload) {
  const emitted = [];
  const toasts = [];
  return {
    _offlineKey: "board:1",
    frescoId: "c",
    shapes,
    _shapeByUuid(u) { return shapes.find((s) => s.uuid === u) || null; },
    _renderShape() {},
    _emitChanged() { emitted.push(JSON.parse(JSON.stringify(shapes.map((s) => s.geometry.href)))); },
    _imageUploader: () => upload,
    _showToast(t) { toasts.push(t); },
    emitted, toasts,
  };
}

const photo = () => new Blob([new Uint8Array(1000)], { type: "image/jpeg" });

(async () => {
  // Kept, then uploaded: the preview is swapped for the stored URL, one save
  // is made, and nothing is left waiting.
  {
    const O = load({ onLine: true, storage: { persist: () => Promise.resolve(true) } });
    const shapes = [{ uuid: "p1", kind: "image", geometry: { href: "data:image/jpeg;base64,THUMB" } }];
    const calls = [];
    const layer = fakeLayer(shapes, (file, ctx) => { calls.push(ctx); return Promise.resolve("/file/stored-1"); });
    assert.strictEqual(await O.queueFile(layer, "p1", photo(), "data:image/jpeg;base64,THUMB"), true);
    assert.strictEqual((await O.queuedFor("board:1")).length, 1, "kept on the device");
    await O.drainFiles(layer);
    assert.strictEqual(shapes[0].geometry.href, "/file/stored-1");
    assert.deepStrictEqual(layer.emitted, [["/file/stored-1"]]);
    assert.strictEqual(calls[0].offline, true);
    assert.strictEqual((await O.queuedFor("board:1")).length, 0, "gone once stored");
    assert.ok(layer.toasts.some((t) => /Uploaded 1 photo that was waiting/.test(t)));
  }

  // A failed upload keeps the photo and the preview; the next try stores it.
  {
    const O = load({ onLine: true });
    const shapes = [{ uuid: "p1", kind: "image", geometry: { href: "data:T" } }];
    let fail = true;
    const layer = fakeLayer(shapes, () => fail ? Promise.reject(new Error("socket down")) : Promise.resolve("/file/s"));
    await O.queueFile(layer, "p1", photo(), "data:T");
    await O.drainFiles(layer);
    clearTimeout(layer._photoRetry); layer._photoRetry = null;
    assert.strictEqual(shapes[0].geometry.href, "data:T", "preview stays");
    assert.strictEqual((await O.queuedFor("board:1")).length, 1, "still kept");
    fail = false;
    await O.drainFiles(layer);
    assert.strictEqual(shapes[0].geometry.href, "/file/s");
    assert.strictEqual((await O.queuedFor("board:1")).length, 0);
  }

  // A deleted shape drops its file without uploading it.
  {
    const O = load({ onLine: true });
    let uploads = 0;
    const layer = fakeLayer([], () => { uploads++; return Promise.resolve("/file/x"); });
    await O.queueFile(layer, "gone", photo(), "data:A");
    await O.drainFiles(layer);
    assert.strictEqual(uploads, 0);
    assert.strictEqual((await O.queuedFor("board:1")).length, 0);
  }

  // The host stored the PREVIEW itself (boards does, as it arrives): the
  // shape points at a stored file, and the original still replaces it.
  {
    const O = load({ onLine: true });
    const shapes = [{ uuid: "p2", kind: "image", geometry: { href: "/file/stored-preview" } }];
    const layer = fakeLayer(shapes, () => Promise.resolve("/file/original"));
    await O.queueFile(layer, "p2", photo(), "data:B");
    await O.drainFiles(layer);
    assert.strictEqual(shapes[0].geometry.href, "/file/original");
    assert.strictEqual((await O.queuedFor("board:1")).length, 0);
  }

  // A link card re-pointed meanwhile keeps its new picture.
  {
    const O = load({ onLine: true });
    const shapes = [{ uuid: "p3", kind: "image", geometry: { href: "/file/new-card" }, metadata: { link: "https://x" } }];
    let uploads = 0;
    const layer = fakeLayer(shapes, () => { uploads++; return Promise.resolve("/file/x"); });
    await O.queueFile(layer, "p3", photo(), "data:C");
    await O.drainFiles(layer);
    assert.strictEqual(uploads, 0);
    assert.strictEqual(shapes[0].geometry.href, "/file/new-card");
  }

  // The browser says offline: nothing is tried, the photo waits.
  {
    const O = load({ onLine: false });
    const shapes = [{ uuid: "p1", kind: "image", geometry: { href: "data:T" } }];
    let uploads = 0;
    const layer = fakeLayer(shapes, () => { uploads++; return Promise.resolve("/file/s"); });
    await O.queueFile(layer, "p1", photo(), "data:T");
    await O.drainFiles(layer);
    clearTimeout(layer._photoRetry);
    assert.strictEqual(uploads, 0);
    assert.strictEqual((await O.queuedFor("board:1")).length, 1);
  }

  // Another board's photos are not this one's; a page opened offline
  // (standalone) uploads nothing.
  {
    const O = load({ onLine: true });
    const shapes = [{ uuid: "p1", kind: "image", geometry: { href: "data:T" } }];
    let uploads = 0;
    const layer = fakeLayer(shapes, () => { uploads++; return Promise.resolve("/file/s"); });
    const other = fakeLayer([], () => Promise.resolve("/x"));
    other._offlineKey = "board:2";
    await O.queueFile(layer, "p1", photo(), "data:T");
    await O.drainFiles(other);
    assert.strictEqual((await O.queuedFor("board:1")).length, 1, "board 2 left it alone");
    layer._standalone = true;
    await O.drainFiles(layer);
    assert.strictEqual(uploads, 0);
  }

  // A waiting photo counts as unsent work at logout.
  {
    const O = load({ onLine: true });
    const layer = fakeLayer([], null);
    await O.queueFile(layer, "p1", photo(), "data:T");
    assert.strictEqual(await O.pending(), 1);
  }

  // No offline key: nothing is kept.
  {
    const O = load({ onLine: true });
    const layer = fakeLayer([], null);
    layer._offlineKey = null;
    assert.strictEqual(await O.queueFile(layer, "p1", photo(), "data:T"), false);
  }

  console.log("offline photos: ok");
})().catch((e) => { console.error(e); process.exit(1); });
