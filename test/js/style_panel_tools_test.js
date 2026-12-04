// The style panel's two new host-facing behaviors:
//
//   - `panel_offset` — a host whose own chrome lives in the container's
//     top-right corner (phoenix_kit's media page keeps its details
//     minimizer there) moves the whole cluster: the chevron sits at the
//     anchor, the panel 40px below, via two CSS custom properties.
//
//   - the gate on all of it — annotation mode, and nothing else (the panel
//     used to hide behind a `styleless` tool; see below)
//   - what styleless still says — the grabber takes no stroke or fill, and
//     (and its chevron) hide while it is armed instead of advertising
//     swatches that apply to nothing.
//
//   node test/js/style_panel_tools_test.js

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const SOURCE = path.join(__dirname, "..", "..", "priv", "static", "etcher.js");
const src = fs.readFileSync(SOURCE, "utf8");

function lift(name, signature) {
  const needle = `    ${name}: function(${signature}) {`;
  const start = src.indexOf(needle);
  assert.notStrictEqual(start, -1, `could not find ${name} in etcher.js`);
  const end = src.indexOf("\n    },", start);
  assert.notStrictEqual(end, -1, `could not find the end of ${name}`);
  return eval(
    "(" +
      src.slice(start, end + "\n    }".length).replace(`${name}: function`, "function") +
      ")"
  );
}

function lift_(name) {
  const needle = `    ${name}: function() {`;
  const start = src.indexOf(needle);
  assert.notStrictEqual(start, -1, `could not find ${name} in etcher.js`);
  const end = src.indexOf("\n    },", start);
  return new Function(
    "ZOOM_CONTROL_OPEN_W", "ZOOM_CONTROL_REACH",
    "return " + src.slice(start, end + "\n    }".length).replace(`${name}: function`, "function")
  )(ZOOM_CONTROL_OPEN_W_, ZOOM_CONTROL_REACH_);
}
const ZOOM_CONTROL_OPEN_W_ = +src.match(/var ZOOM_CONTROL_OPEN_W = (\d+);/)[1];
const ZOOM_CONTROL_REACH_ = +src.match(/var ZOOM_CONTROL_REACH = (\d+);/)[1];

// ── panel offset → CSS custom properties ───────────────────────────────────

const applyPanelOffset = lift("_applyPanelOffset", "");

function fakeSelf(raw) {
  const props = {};
  return {
    props,
    self: {
      el: { dataset: { panelOffset: raw } },
      handle: {
        container: {
          style: { setProperty: (k, v) => (props[k] = v) },
        },
      },
    },
  };
}

{
  const { props, self } = fakeSelf(JSON.stringify({ top: 56, right: 20 }));
  applyPanelOffset.call(self);
  assert.strictEqual(props["--etcher-panel-anchor-top"], "56px");
  assert.strictEqual(props["--etcher-panel-anchor-right"], "20px");
}

{
  // Partial offsets set only what they name.
  const { props, self } = fakeSelf(JSON.stringify({ top: 56 }));
  applyPanelOffset.call(self);
  assert.strictEqual(props["--etcher-panel-anchor-top"], "56px");
  assert.strictEqual(props["--etcher-panel-anchor-right"], undefined);
}

{
  // `left` hangs the panel from the top-left instead. The side is marked on
  // the PANEL, never the host's container: a LiveView re-render of the
  // container (selecting a shape is enough) strips data attributes it did
  // not render, and the panel jumped back to the right on the first click.
  const { props, self } = fakeSelf(JSON.stringify({ top: 12, left: 12 }));
  const panelAttrs = {};
  self.handle.container.setAttribute = () => assert.fail("nothing goes on the host's element");
  self.stylePanel = { setAttribute: (k, v) => (panelAttrs[k] = v) };
  applyPanelOffset.call(self);
  assert.strictEqual(props["--etcher-panel-anchor-left"], "12px");
  assert.strictEqual(panelAttrs["data-side"], "left");
  assert.strictEqual(self._panelSide, "left", "remembered for a panel built later");
  assert.ok(
    src.includes('".etcher-stylepanel[data-side=\\"left\\"] {",') &&
      src.includes('"  right: auto; left: var(--etcher-panel-anchor-left, 12px);",'),
    "a left anchor moves the docked panel to the left edge"
  );
}

{
  // In the viewer's nav the panel's button keeps all three steps — the
  // one-column strip matters — and shows each with its own icon.
  const cycle = lift("_cyclePanelSize", "");
  let pref = "full";
  const self = { removePanelToggleBtn: () => {}, _getPref: () => pref, _setPref: (k, v) => (pref = v) };
  cycle.call(self); assert.strictEqual(pref, "compact");
  cycle.call(self); assert.strictEqual(pref, "hidden");
  cycle.call(self); assert.strictEqual(pref, "full");
  assert.ok(src.includes("btn.innerHTML = mode === \"full\" ? ICONS.panelShown"), "full has its icon");
  assert.ok(src.includes(": (mode === \"compact\" ? ICONS.panelCompact : ICONS.panelHidden);"), "and so do the other two");
}

{
  // A chevron in the viewer's nav is Fresco's button: shown and hidden with
  // `hidden`, not the corner chevron's class.
  const setActive = lift("_setPanelToggleActive", "on");
  const btn = { hidden: false, classList: { toggle: () => assert.fail("not the class") } };
  setActive.call({ panelToggle: btn, removePanelToggleBtn: () => {} }, false);
  assert.strictEqual(btn.hidden, true);
  setActive.call({ panelToggle: btn, removePanelToggleBtn: () => {} }, true);
  assert.strictEqual(btn.hidden, false);
  const corner = { classList: { on: null, toggle: (c, v) => (corner.classList.on = v) } };
  setActive.call({ panelToggle: corner }, true);
  assert.strictEqual(corner.classList.on, true);
}

{
  // …and the nav keeps the pencil first, the chevron beside it and the eye
  // after, by Fresco slot — whichever attaches first.
  // (`modeView` — the View half of the `:modes` switch — sits between the
  // pencil and the chevron.)
  assert.ok(src.includes("var NAV_SLOTS = { chevronMirrored: -1, pencil: 0, modeView: 0.5, chevron: 1, eye: 2 };"));
  assert.ok(src.includes("}, { slot: NAV_SLOTS.pencil });"), "the pencil asks for slot 0");
  assert.ok(
    src.includes("}, { slot: self._navMirrored() ? NAV_SLOTS.chevronMirrored : NAV_SLOTS.chevron });"),
    "the chevron for the one beside it"
  );
  assert.ok(src.includes("{ slot: NAV_SLOTS.eye }"), "the eye after them");
}

{
  // The chevron comes and goes with annotation mode, so it must never sit
  // between the pencil and the corner the nav is pinned to: the pencil
  // would step along every time it is pressed. In a mirrored row the first
  // button is the far end, so there the chevron goes ahead of the pencil.
  const mirrored = lift("_navMirrored", "");
  const host = (nav) => ({ handle: { container: { querySelector: (sel) => {
    assert.strictEqual(sel, ":scope > .fresco-nav", "the viewer's own nav, not the ⋯ popover");
    return nav;
  } } } });
  const nav = (layout, reverse) => ({
    getAttribute: (n) => (n === "data-layout" ? layout : null),
    hasAttribute: (n) => n === "data-reverse" && reverse
  });
  assert.strictEqual(mirrored.call(host(nav("row", true))), true, "a mirrored row");
  assert.strictEqual(mirrored.call(host(nav("row", false))), false, "an ordinary row");
  assert.strictEqual(mirrored.call(host(nav("column", true))), false, "a column ignores the flag");
  assert.strictEqual(mirrored.call(host(null)), false, "no nav at all");
  assert.strictEqual(mirrored.call({ handle: {} }), false, "a handle without a container");
}

{
  // Fresco's zoom control lives in the viewer's bottom-right corner. Where
  // Etcher's bars come down there too (a phone), it is lifted above them
  // through `--fresco-zoom-bottom`, and let back down when they go.
  global.window = { getComputedStyle: () => ({ right: "12px" }) };
  const lift = lift_("_liftViewerZoom");
  const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }) });
  function viewer(w, h, bars) {
    const props = {};
    const host = Object.assign(rect(0, 0, w, h), {
      style: { setProperty: (k, v) => (props[k] = v), removeProperty: (k) => delete props[k] },
      querySelector: (sel) => (assert.strictEqual(sel, ":scope > .fresco-zoom"), {})
    });
    return { self: Object.assign({ handle: { container: host } }, bars), props };
  }

  // A phone: the tool bar and the style trigger reach the right edge.
  const phone = viewer(390, 844, {
    toolbar: rect(32, 780, 301, 828),
    actionBar: rect(33, 742, 253, 780),
    styleTrigger: rect(310, 780, 358, 828)
  });
  lift.call(phone.self);
  assert.strictEqual(phone.props["--fresco-zoom-bottom"], "110px", "above the highest bar in the way, plus 8");

  // The bars hidden (annotating ended): back to Fresco's own spacing.
  phone.self.toolbar = rect(0, 0, 0, 0);
  phone.self.actionBar = rect(0, 0, 0, 0);
  phone.self.styleTrigger = rect(0, 0, 0, 0);
  lift.call(phone.self);
  assert.ok(!("--fresco-zoom-bottom" in phone.props), "the lift is taken off");

  // A desktop: the bars sit in the middle, clear of the corner.
  const desk = viewer(1300, 800, { toolbar: rect(390, 740, 920, 788), actionBar: rect(390, 702, 610, 740) });
  lift.call(desk.self);
  assert.deepStrictEqual(desk.props, {}, "nothing to clear");

  // Overlap is horizontal, both ways: a bar out in the 12px gutter right of
  // the control is not under it either.
  const gutter = viewer(390, 844, { styleTrigger: rect(380, 780, 390, 828) });
  lift.call(gutter.self);
  assert.deepStrictEqual(gutter.props, {}, "right of the control");

  // No zoom control (a viewer without `actual_size`): nothing touched.
  const plain = viewer(390, 844, { toolbar: rect(32, 780, 380, 828) });
  plain.self.handle.container.querySelector = () => null;
  lift.call(plain.self);
  assert.deepStrictEqual(plain.props, {});
  delete global.window;
}

{
  // Garbage input must be inert, never a crash.
  const { props, self } = fakeSelf("{not json");
  applyPanelOffset.call(self);
  assert.deepStrictEqual(props, {});
  const bare = fakeSelf(undefined);
  applyPanelOffset.call(bare.self);
  assert.deepStrictEqual(bare.props, {});
}

// ── the CSS reads the same properties the JS writes ─────────────────────────

assert.ok(
  src.includes("top: calc(var(--etcher-panel-anchor-top, 12px) + 40px);"),
  "the panel derives its top from the anchor (chevron height folded in)"
);
assert.ok(
  /\.etcher-panel-toggle \{[\s\S]{0,400}var\(--etcher-panel-anchor-top, 12px\)/.test(src),
  "the chevron sits at the anchor itself"
);

// ── one gate: is anyone annotating ──────────────────────────────────────────

assert.ok(
  /grabber:\s*\{[^}]*styleless: true/.test(src),
  "the grabber is still declared styleless — it says something true about " +
  "the tool, and a host reading TOOL_DEFS may want it"
);
// …but nothing hides a panel over it any more. A board opens with the
// grabber armed, so while the panel, the chevron and the trigger all hung
// off that flag, a board opened with no panel and no way to ask for one.
// Reported once per platform: "the whole sidebar button next to the toolbar
// is gone completely and no more sidebar", then "now desktop is missing the
// chevron or the sidebar".
assert.ok(
  src.includes("var wantsStyle = this._panelWanted();") &&
    /_panelWanted: function\(\) \{\s+if \(!this\.annotationMode\) return false;\s+if \(this\.activeTool\) return true;/.test(src),
  "the panel shows for every tool in hand, the grabber included; only the " +
    "cursor with nothing in focus goes without (see measure_label_test)"
);
assert.ok(
  !src.includes("!(toolDef && toolDef.styleless)"),
  "…and the tool no longer decides whether a sidebar exists"
);
assert.ok(
  src.includes('this.stylePanel.classList.toggle("is-active", wantsStyle);'),
  "the panel follows that gate"
);
// The chevron follows the gate AND the docking. On a narrow container the
// panel is a popup opened from beside the tool bar; how much of a DOCKED
// panel to keep is not a question there, and a chevron over the canvas
// cycling a setting no popup reads is just in the way.
assert.ok(
  src.includes('this._setPanelToggleActive(wantsStyle && !compact);'),
  "the chevron shows only where the panel docks"
);
assert.ok(
  src.includes('this._setPanelToggleActive(!!this.annotationMode && !this._isCompactLayout());'),
  "…including when a stored pref is applied, which runs on its own"
);
// And the trigger is the same gate, the other way round: it is the door on
// a narrow container, where the chevron is not shown.
assert.ok(
  src.includes('this.styleTrigger.classList.toggle("is-active", compact && wantsStyle);'),
  "the trigger shows wherever the panel is a popup"
);
// A popup is opened one press at a time, so it ignores the size pref for
// visibility — otherwise a panel hidden on a desktop opens as nothing on a
// phone, where the chevron that would undo it is no longer shown.
assert.ok(
  src.includes('".etcher-stylepanel[data-compact].is-open { display: flex; }"'),
  "an opened popup shows whatever the size pref says"
);

// ── the grabber has all five digits ─────────────────────────────────────────

{
  const iconsStart = src.indexOf("grabber: '<svg");
  const iconEnd = src.indexOf("',", iconsStart);
  const icon = src.slice(iconsStart, iconEnd);
  const paths = icon.match(/<path /g) || [];
  assert.strictEqual(
    paths.length,
    4,
    "three fingertip strokes + the palm/thumb outline — the coherent hand"
  );
}

console.log("style panel anchor, styleless gating and grabber icon: ok");

// ── the pencil lights while annotation mode is on ───────────────────────────

const syncNavPencil = lift("_syncNavPencil", "");

{
  const classes = new Set();
  const self = {
    annotationMode: true,
    removeNavBtn: {
      el: {
        classList: {
          toggle: (cls, on) => (on ? classes.add(cls) : classes.delete(cls)),
        },
      },
    },
  };
  syncNavPencil.call(self);
  assert.ok(classes.has("etcher-pencil-active"), "lit while on");
  self.annotationMode = false;
  syncNavPencil.call(self);
  assert.ok(!classes.has("etcher-pencil-active"), "unlit while off");
  // No button (chrome disabled) must be inert.
  syncNavPencil.call({ annotationMode: true, removeNavBtn: null });
}

assert.ok(
  src.includes('".etcher-pencil-active, .etcher-pencil-active:hover,",') &&
    src.includes('".etcher-nav-on, .etcher-nav-on:hover {",'),
  "the lit state has a stylesheet rule — shared with the panel switch while it is on"
);

// ── the label swatch retargets the picker ───────────────────────────────────

const applyPickedColor = lift("_applyPickedColor", "hex");

{
  // Label mode: the pick goes to the label-colour writer — which prefers
  // the selection and falls back to the pref (label_text_color_test.js
  // pins that split) — and never the palette.
  let landed = null;
  const self = {
    _labelPickTarget: true,
    _setLabelColor: (hex) => (landed = hex),
    _setSlotColor: () => assert.fail("must not touch the palette"),
    _selectColor: () => assert.fail("must not change the stroke color"),
  };
  applyPickedColor.call(self, "#12ab34");
  assert.strictEqual(landed, "#12ab34");
}

{
  // Normal mode: the pick edits the active slot, as before.
  const calls = [];
  const self = {
    _labelPickTarget: false,
    _inspectedShape: () => null,
    _armedInkTool: () => false,
    _activeSlot: 2,
    _setSlotColor: (i, hex) => calls.push(["slot", i, hex]),
    _selectColor: (hex) => calls.push(["select", hex]),
  };
  applyPickedColor.call(self, "#12ab34");
  assert.deepStrictEqual(calls, [["slot", 2, "#12ab34"], ["select", "#12ab34"]]);
}

{
  // Inspect mode: the pick recolors the shape; the palette and the
  // drawing default survive untouched.
  const calls = [];
  const self = {
    _labelPickTarget: false,
    _inspectedShape: () => ({ style: { color: "#000000" } }),
    _applyColorToTargets: (hex) => calls.push(["targets", hex]),
    _syncStyleInspector: () => calls.push(["sync"]),
    _setSlotColor: () => assert.fail("must not touch the palette while inspecting"),
    _selectColor: () => assert.fail("must not change the drawing default while inspecting"),
  };
  applyPickedColor.call(self, "#12ab34");
  assert.deepStrictEqual(calls, [["targets", "#12ab34"], ["sync"]]);
}

assert.ok(
  src.includes('this._labelPickTarget = false;'),
  "closing the picker ends label-targeting"
);
assert.ok(
  /etcher-label-swatch-glyph/.test(src) && /"A"|>A</.test(src.slice(src.indexOf("etcher-label-swatch"))),
  "the label swatch renders the A glyph"
);

// ── new text shapes start in the remembered label colour ────────────────────

assert.ok(
  /kind === "text"\) \{[\s\S]{0,700}_getPref\("label_color"\)/.test(src),
  "_finalizeShape's text branch consults the label colour"
);
assert.ok(
  src.includes('this._applyShapeColor(g, this._getPref("label_color") || this.activeColor);'),
  "the text draft previews in the same colour the commit will use"
);
assert.ok(
  src.includes('etcher-label-swatch-text'),
  "the label swatch is a labelled row, not a bare tile"
);

// ── the grabber's cursor is the toolbar hand ────────────────────────────────

// The parity every drawing app keeps: arming the hand tool puts the same
// hand under your finger. Native `grab` drew the OS's hand, which matches
// nothing in the toolbar.

function pathData(fragment) {
  return (fragment.match(/d="[^"]+"/g) || []).sort();
}

{
  const iconStart = src.indexOf("grabber: '<svg");
  const icon = src.slice(iconStart, src.indexOf("',", iconStart));
  const badgeStart = src.indexOf("grabber:   '<path");
  const badge = src.slice(badgeStart, src.indexOf("',", badgeStart));

  assert.deepStrictEqual(
    pathData(icon),
    pathData(badge),
    "toolbar icon and cursor glyph must be the same hand, path for path"
  );
}

assert.ok(
  src.includes("function grabberCursor(closed)"),
  "the grabber has its own cursor builder"
);
assert.ok(
  src.includes("var hand = closed ? GRAB_CLOSED : CURSOR_BADGES.grabber;"),
  "the open cursor is built FROM the shared glyph, not a copy"
);
assert.ok(
  src.includes("self.handle.container.style.cursor = grabberCursor(false);"),
  "arming the grabber applies the hand cursor"
);
assert.ok(
  src.includes("\") 14 14, '"),
  "hotspot centered for both hand states"
);

{
  // The cursor hand is a solid white glove with a black contour — a
  // fill:none build disappeared into light imagery.
  const start = src.indexOf("function grabberCursor(closed)");
  const body = src.slice(start, src.indexOf("var cursorToolCursorCache", start));
  assert.ok(
    body.includes("var silhouette =") && body.includes('Z"/>'),
    "a CLOSED silhouette path backs the open glyph paths - their chord fills leave palm gaps"
  );
  assert.ok(
    body.indexOf("silhouette + hand") < body.indexOf('stroke="#000"'),
    "the filled silhouette renders under the black contour"
  );
  assert.strictEqual(
    (body.match(/fill="#fff"/g) || []).length,
    1,
    "exactly the silhouette pass fills white; the contour pass stays fill:none or its chord-fills overpaint the finger lines"
  );
}

// ── the cursor tool's pointer is its toolbar arrow ──────────────────────────

assert.ok(
  src.includes("var ARROW_PATH =") &&
    src.includes("aria-hidden=\"true\">' + ARROW_PATH + '</svg>'") &&
    (src.match(/ARROW_PATH \+ '<\/g>'/g) || []).length === 2,
  "one arrow path feeds the toolbar icon and both cursor passes - parity by construction"
);
assert.ok(
  src.includes('cursorToolCursor() : ""'),
  "the armed cursor tool applies its own arrow instead of the OS default"
);
assert.ok(
  src.includes("\") 6 6, default'"),
  "hotspot on the arrow tip, native default kept as the fallback"
);

// ── the grab closes while holding the canvas ────────────────────────────────

assert.ok(
  src.includes("var GRAB_CLOSED =") &&
    src.includes("var hand = closed ? GRAB_CLOSED : CURSOR_BADGES.grabber;"),
  "the builder has a closed-fist variant of the same hand"
);
{
  // The closed hand keeps the open hand's palm verbatim — only the
  // fingers move, so the cursor doesn't jump on state change.
  const open = src.slice(src.indexOf("grabber:   '<path"), src.indexOf("',", src.indexOf("grabber:   '<path")));
  const closed = src.slice(src.indexOf("var GRAB_CLOSED"), src.indexOf(";", src.indexOf("var GRAB_CLOSED")));
  const heel = "m7 15-1.76-1.76a2 2 0 0 0-2.83 2.82l3.6 3.6C7.5 21.14 9.2 22 12 22h2a8 8 0 0 0 8-8";
  assert.ok(open.includes(heel) && closed.includes(heel), "shared palm");
}
assert.ok(
  src.includes('(closed ? "grabbing" : "grab")'),
  "native grab/grabbing stay as the per-state fallbacks"
);
assert.ok(
  src.includes("_wireGrabberCursor: function(on)") &&
    src.includes("self._wireGrabberCursor(grabbing);"),
  "arming the grabber wires the press-to-curl listeners, leaving it unwires them"
);
assert.ok(
  src.includes('document.addEventListener("pointerdown", self._grabberDownHandler, true);') &&
    src.includes("c.style.cursor = grabberCursor(true);") &&
    src.includes("if (!c || !c.contains(e.target)) return;") &&
    (src.match(/grabberCursor\(false\)/g) || []).length >= 2,
  "pointer down curls the hand, release and tool-arm relax it"
);


// ── the style panel inspects the selected shape without touching defaults ──

// Selecting a shape must never eyedrop its colour into the palette: the
// old sync mutated _colorSlots/_activeSlot/activeColor; the new one only
// re-renders the panel.
{
  const gut = src.slice(
    src.indexOf("_syncToolbarColorToShape: function"),
    src.indexOf("},", src.indexOf("_syncToolbarColorToShape: function"))
  );
  assert.ok(
    gut.includes("this._syncStyleInspector();") &&
      !gut.includes("_setSlotColor") &&
      !gut.includes("_selectColor") &&
      !gut.includes("_activeSlot ="),
    "shape select re-renders the inspector instead of eyedropping into the palette"
  );
}

assert.ok(
  src.includes("_inspectedShape: function()") &&
    src.includes("_syncStyleInspector: function()"),
  "the inspector helpers exist"
);

// The inspector re-renders on every selection change: _syncActionBar is the
// sync already wired to all of them.
{
  const bar = src.slice(
    src.indexOf("_syncActionBar: function()"),
    src.indexOf("_computeToolbarOverflow", src.indexOf("_syncActionBar: function()"))
  );
  assert.ok(
    bar.includes("this._scheduleStyleInspectorSync();"),
    "every selection change re-renders the style inspector"
  );
}

// Colour edits while inspecting go to the shape, not the defaults — the
// shared applier exists and both picker paths route through it.
assert.ok(
  src.includes("_applyColorToTargets: function(color)"),
  "the target-only colour applier exists"
);
{
  const picked = src.slice(
    src.indexOf("_applyPickedColor: function(hex)"),
    src.indexOf("_refreshLabelSwatch: function", src.indexOf("_applyPickedColor: function(hex)"))
  );
  assert.ok(
    picked.indexOf("this._inspectedShape()") !== -1 &&
      picked.indexOf("this._applyColorToTargets(hex);") !== -1 &&
      picked.indexOf("this._inspectedShape()") < picked.indexOf("this._activeSlot"),
    "a picker pick recolors the inspected shape before it can touch the active slot"
  );
  // The one slot it MAY touch while inspecting is the one the wheel was
  // opened from — a second click on that swatch, which is the user asking
  // for that colour to change. Never the active slot, which with a shape
  // selected is not what they aimed at.
  assert.ok(
    picked.includes("if (this._slotPickTarget != null) this._setSlotColor(this._slotPickTarget, hex);"),
    "the slot the wheel was opened from takes the pick, shape selected or not"
  );
}
assert.ok(
  (src.match(/self\._applyColorToTargets\(slotColor\);|self\._applyColorToTargets\(color\);/g) || []).length >= 2,
  "toolbar and overflow swatch clicks recolor the inspected shape via the applier"
);

// The palette-persist hook fires only when the palette actually changed:
// not for a plain inspect-mode recolour (nothing in the palette moved), not
// for a label-plate pick (that swatch sets the plate), but yes for a slot
// edit made with a shape selected — the slot moved, and a host that never
// hears about it keeps serving the old colour back.
//
// One rule, asked by both commit sites (preset click, drag release).
assert.strictEqual(
  (src.match(/self\._pickEditsPalette\(\)/g) || []).length,
  2,
  "both persist guards (preset click, drag release) ask the one rule"
);
{
  const rule = src.slice(
    src.indexOf("    _pickEditsPalette: function() {"),
    src.indexOf("\n    },", src.indexOf("    _pickEditsPalette: function() {"))
  );
  assert.ok(rule.includes("this._labelPickTarget || this._labelBgPickTarget") &&
            rule.includes("this._slotPickTarget != null") &&
            rule.includes("!this._inspectedShape()"),
    "the rule weighs all three: a label target, a slot target, and the selection");
  assert.ok(rule.indexOf("_labelPickTarget") < rule.indexOf("_slotPickTarget"),
    "a label pick is never a palette edit, whatever slot the wheel came from");
}


// ── the label colour pref survives peers, late loads, and compact mode ─────

// Same-page peer layers hydrate from each other's saves — without this, a
// second live layer kept serving its mount-time cache and the label colour
// "didn't take" on it.
assert.ok(
  src.includes('document.addEventListener("etcher:prefs-changed", self._peerPrefsHandler);') &&
    src.includes('document.removeEventListener("etcher:prefs-changed", this._peerPrefsHandler);'),
  "peer pref saves are listened for on mount and unwired on destroy"
);

// A pick made in this instance outranks a slower prefs load.
{
  const setPref = lift("_setPref", "name, value");
  const hydratePrefs = lift("_hydratePrefs", "stored");
  const self = {
    _prefs: { grid: true },
    _loadPrefs() { return this._prefs; },
    _defaultPrefs: () => ({}),
    _savePrefs() {},
    _applyPrefs() {},
  };
  setPref.call(self, "label_color", "#ffee00");
  assert.strictEqual(self._prefs.label_color, "#ffee00");
  // The late answer carries an old label colour — it must lose; its other
  // keys must still land.
  hydratePrefs.call(self, { label_color: "#000000", grid: false });
  assert.strictEqual(self._prefs.label_color, "#ffee00",
    "a user-set pref survives a late host/peer load");
  assert.strictEqual(self._prefs.grid, false,
    "untouched keys still take the loaded value");
  // A key never touched here hydrates normally.
  hydratePrefs.call(self, { panel: "compact" });
  assert.strictEqual(self._prefs.panel, "compact");
}

// Hydrating repaints the label swatch glyph along with everything else.
{
  const applyPrefs = lift("_applyPrefs", "");
  const calls = [];
  applyPrefs.call({
    _loadPrefs: () => ({}),
    _applyGridPref() {}, _applyPanelPref() {}, _applyColorsPref() {},
    _paletteKey: () => "colors",
    _applyCompactParts() {}, _connectorsOn: () => true,
    _removeConnectorDots() {}, _refreshToolbarTools() {},
    _refreshLabelSwatch: () => calls.push("label"),
  });
  assert.deepStrictEqual(calls, ["label"], "_applyPrefs refreshes the label swatch");
}

// Compact mode keeps just the chip: the text is hidden and the button
// squares off to the swatch size, so the one-column strip stays narrow.
assert.ok(
  src.includes('.etcher-stylepanel[data-size=\\"compact\\"] .etcher-label-swatch {') &&
    src.includes('.etcher-stylepanel[data-size=\\"compact\\"] .etcher-label-swatch-text {'),
  "compact mode restyles the label swatch and hides its text"
);
{
  const rule = src.slice(
    src.indexOf('.etcher-stylepanel[data-size=\\"compact\\"] .etcher-label-swatch {'),
    src.indexOf('.etcher-stylepanel[data-size=\\"hidden\\"]')
  );
  assert.ok(
    rule.includes("width: 30px; height: 30px;") && rule.includes("display: none;"),
    "the compact label swatch is a 30px square and its text does not render"
  );
}


// A marquee calls _addToSelection once per shape swept; the inspector reads
// the live zoom, so syncing inline forced a layout per shape. The burst
// folds into one frame — and a frame pending at teardown is cancelled.
{
  const schedule = lift("_scheduleStyleInspectorSync", "");
  const frames = [];
  global.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  const self = { syncs: 0, _syncStyleInspector() { this.syncs++; } };
  for (let i = 0; i < 25; i++) schedule.call(self);
  assert.strictEqual(frames.length, 1, "25 selection changes schedule one frame");
  assert.strictEqual(self.syncs, 0, "nothing syncs until the frame runs");
  frames[0]();
  assert.strictEqual(self.syncs, 1, "the frame syncs once");
  schedule.call(self);
  assert.strictEqual(frames.length, 2, "a later burst schedules again");
  delete global.requestAnimationFrame;

  // No rAF (headless, SSR): fall back to syncing inline rather than never.
  const bare = { syncs: 0, _syncStyleInspector() { this.syncs++; } };
  schedule.call(bare);
  assert.strictEqual(bare.syncs, 1, "without rAF the sync still happens");
}
assert.ok(
  src.includes("cancelAnimationFrame(this._styleInspectorFrame)"),
  "a pending frame is cancelled on destroy"
);


// ── the armed tool's cursor is just the cross ───────────────────────────────
//
// It used to carry the tool's glyph as a badge at bottom-right; that read
// as clutter hanging off the pointer, and the toolbar already says which
// tool is held. The glyphs themselves stay — collaborative hosts draw them
// beside a PEER's cursor, where the question is real.

{
  // Run the real builder against a stub glyph table.
  const start = src.indexOf("  var toolCursorCache = null;");
  assert.notStrictEqual(start, -1, "toolCursor should cache a single value");
  const end = src.indexOf("\n  }", src.indexOf("return toolCursorCache;"));
  const body = src.slice(start, end + 4);
  const toolCursor = eval(
    "(function(){ var CURSOR_BADGES = {rectangle:'<rect/>', marker:'<path/>'};" +
      body + " return toolCursor; })()"
  );

  const rect = toolCursor("rectangle");
  assert.ok(rect.includes("data:image/svg+xml,"), "a data-URI cursor is produced");
  assert.ok(rect.endsWith(") 6 6, crosshair"),
    "hotspot stays on the cross centre, native crosshair still the fallback");
  assert.strictEqual(toolCursor("marker"), rect,
    "every drawing tool shares one cursor value");
  assert.strictEqual(toolCursor("nope"), null,
    "a tool with no glyph still falls back to the stylesheet crosshair");

  const svg = decodeURIComponent(
    rect.slice(rect.indexOf("data:image/svg+xml,") + 19, rect.lastIndexOf('")'))
  );
  assert.strictEqual((svg.match(/<path/g) || []).length, 2,
    "two passes of the cross (white underlay + black) and nothing else");
  assert.ok(!svg.includes("<rect") && !svg.includes("translate(14 14)"),
    "no glyph badge rides the cursor any more");
  assert.strictEqual((svg.match(/<g /g) || []).length, (svg.match(/<\/g>/g) || []).length,
    "the markup balances — removing the badge left no stray group");
  assert.ok(svg.includes('d="M6 1.5v9M1.5 6h9"'), "the cross itself is unchanged");
}

// The glyph table survives for peers' cursors, and the two tools whose
// pointer IS their glyph keep theirs.
assert.ok(
  src.includes("return (key && CURSOR_BADGES[key]) || null;"),
  "toolBadge still hands hosts the glyph for drawing a peer's tool"
);
assert.ok(
  src.includes("var hand = closed ? GRAB_CLOSED : CURSOR_BADGES.grabber;") &&
    src.includes("cursorToolCursor() : \"\""),
  "grabber and cursor tool keep their own full-size pointers"
);

// ── selected shape, then a click elsewhere ─────────────────────────────────
// Drawing a square leaves it selected. The next click on empty canvas used
// to deselect it AND click-place a fresh default square where it landed. It
// now only deselects; a drag from there still draws.
{
  const down = lift("_onPointerDown", "e");
  const hasSel = lift("_hasSelection", "");
  function fake(selected) {
    const calls = [];
    const self = {
      annotationMode: true, activeTool: "rectangle",
      editingShape: selected ? { uuid: "a" } : null, selectedShapes: [],
      _toImage: () => ({ x: 10, y: 10 }),
      _placeArmedDraft: () => false,
      _sameToolGrabTarget: () => null,
      _hasSelection: hasSel, _pressLetsGoOnShape: () => false,
      _exitEditMode() { calls.push("deselect"); this.editingShape = null; },
      _clearSelection() { calls.push("clear"); },
      _dispatchToolDown() { calls.push("draw"); },
    };
    return { self, calls };
  }
  const ev = { button: 0, pointerId: 1, shiftKey: false };

  const a = fake(true);
  down.call(a.self, ev);
  assert.deepStrictEqual(a.calls, ["deselect", "clear"], "the click only deselects");
  assert.ok(a.self._pendingDraw, "held: a drag from here still draws");

  const b = fake(false);
  down.call(b.self, ev);
  assert.deepStrictEqual(b.calls, ["draw"], "nothing selected: the tool acts as before");

  const c = fake(true);
  c.self.activeTool = "eraser";
  down.call(c.self, ev);
  assert.deepStrictEqual(c.calls, ["draw"], "the eraser still erases on a tap");
}

// ── a selected shape's section in the one-column strip ──────────────────
// Stays IN the panel (never floats over the drawing) and keeps only its
// action buttons, stacked — the name and date stretched the strip wide.
assert.ok(
  src.includes('".etcher-stylepanel[data-size=\\"compact\\"] .etcher-tooltip.is-docked > :not(.etcher-tooltip-header),",') &&
    src.includes('"  flex-direction: column; gap: 6px;",'),
  "the strip shows the actions alone, stacked"
);
assert.ok(src.includes("if (this._tooltipDocked()) {\n        tip.classList.add(\"is-docked\");"),
  "docked means in the panel, whatever its size");
