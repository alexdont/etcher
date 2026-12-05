# Etcher

[![Hex.pm](https://img.shields.io/hexpm/v/etcher.svg)](https://hex.pm/packages/etcher)
[![Hex Docs](https://img.shields.io/badge/hex-docs-blue.svg)](https://hexdocs.pm/etcher)
[![License](https://img.shields.io/hexpm/l/etcher.svg)](LICENSE)

**Etcher** is the annotation layer for [Fresco](https://hex.pm/packages/fresco)-based image viewers in Phoenix.

Users draw shapes (rectangle, circle, polygon, freehand, callout, text, dimension, line) on top of any `<Fresco.canvas>`; the annotations live inside the canvas's `extensions.etcher` blob and travel with the `.fresco` file. Your LiveView receives bulk update events and writes the canvas back to disk (or DB, or wherever). No Ecto schema, no migrations, no adapters — Etcher is a thin renderer + event source over Fresco's existing extension contract.

An *etcher* is the tool that incises marks into a surface — Etcher does the same digitally.

```
┌─────────────────────────────────────────────────────┐
│  <Fresco.canvas id="photo" canvas={@canvas} />      │
│   ┌──┐                                              │
│   │+ │  ← fresco's nav column                       │
│   │- │                                              │
│   │⟲ │                                              │
│   │⛶ │                                              │
│   │✎ │  ← added by <Etcher.layer />                 │
│   └──┘                                              │
│                                                     │
│         ┌───┐  ┌────────┐                           │
│         │   │  │        │   ← drawn annotations     │
│         │   │  │        │                           │
│         └───┘  └────────┘                           │
│                                                     │
│   [⌖] [▭] [○] [⬡] [〰] [💬] [T] [⟷] [╱] [⌫]  ← toolbar │
└─────────────────────────────────────────────────────┘
```

## Installation

Add `:fresco` (the viewer) and `:etcher` to your `mix.exs`:

```elixir
def deps do
  [
    {:fresco, "~> 0.5"},
    {:etcher, "~> 0.30"}
  ]
end
```

Wire the JS hooks in your `assets/js/app.js`:

```js
import "../../deps/fresco/priv/static/fresco.js"
import "../../deps/etcher/priv/static/etcher.js"

let liveSocket = new LiveSocket("/live", Socket, {
  hooks: { ...window.FrescoHooks, ...window.EtcherHooks, ...colocatedHooks }
})
```

The hook name is `EtcherLayer` — if you maintain an explicit hooks map instead of spreading `window.EtcherHooks`, register it as `{ EtcherLayer: window.EtcherHooks.EtcherLayer }` (alongside Fresco's `FrescoCanvas`).

That's it. No `mix etcher.gen.migration` step, no `config :etcher, repo: ...` — Etcher 0.3 doesn't own any tables. Annotations live in a `%Fresco.Canvas{}` struct under `extensions.etcher`, which you persist however you like (a `.fresco` file on disk, a JSONB column, a blob store, …).

## Quick start

```elixir
defmodule MyAppWeb.PhotoLive do
  use MyAppWeb, :live_view

  def mount(_params, _session, socket) do
    canvas =
      "/uploads/photo.fresco"
      |> Fresco.Canvas.read!()
      # Or build it inline:
      # Fresco.Canvas.new(width: 4000, height: 3000)
      # |> Fresco.Canvas.add_image(%{src: "/uploads/photo.jpg", x: 0, y: 0, width: 4000})
      # |> Fresco.Canvas.put_extension("etcher", %{"version" => "1", "annotations" => []})

    {:ok, assign(socket, :canvas, canvas)}
  end

  def render(assigns) do
    ~H"""
    <Fresco.canvas id="photo" canvas={@canvas} class="w-full h-[80vh]" />

    <Etcher.layer fresco_id="photo" />
    """
  end

  # Bulk event — every annotation create / update / delete / drag / color
  # change ends with this single event carrying Etcher's full current list.
  # The Etcher 0.2.x per-op events (etcher:created / :updated / :deleted /
  # :selected) are gone — diff against your last-known state if you need
  # per-row semantics.
  def handle_event("etcher:annotations-changed", %{"annotations" => annotations}, socket) do
    canvas =
      Fresco.Canvas.put_extension(socket.assigns.canvas, "etcher", %{
        "version" => "1",
        "annotations" => annotations
      })

    # Persist however you like — file, DB column, S3, ...
    Fresco.Canvas.write!("/uploads/photo.fresco", canvas)

    {:noreply, assign(socket, :canvas, canvas)}
  end

  # Optional: fires once when the user finishes drawing a new shape. Use
  # it to open a composer / inspector / metadata-entry popup. Unlike
  # `annotations-changed`, this does NOT fire on undo/redo, drags, or
  # color picks — only on actual user-draw intent.
  def handle_event("etcher:shape-drawn", %{"fresco_id" => _, "uuid" => uuid, "kind" => _kind}, socket) do
    {:noreply, assign(socket, :composing_uuid, uuid)}
  end
end
```

Open the page, click the pencil in Fresco's nav column → the bottom toolbar appears with the eight drawing tools (rectangle, circle, polygon, freehand, callout, text, dimension, line) plus an eraser. Pick rectangle, drag on the image, release — `handle_event("etcher:annotations-changed", …)` fires with the geometry in canvas-pixel coordinates.

## The component

```heex
<Etcher.layer
  fresco_id="photo"
  tools={[:image, :rectangle, :circle, :polygon, :freehand, :callout, :text, :dimension, :line, :eraser]}
/>
```

| Attr | Required | Notes |
|------|----------|-------|
| `fresco_id` | yes | DOM id of the `<Fresco.canvas>` this layer attaches to. |
| `tools` | no | Subset of tools to expose. Defaults to all eight drawable kinds plus `:eraser`. Add `:image` for the [image tool](#images). |
| `image_source` | no | `:file_picker` (default) or `:custom` — where the image tool gets its image. See [Images](#images). |
| `tooltip_dock` | no | `:anchor` (default) floats a shape's tooltip beside it; `:panel` puts it in the style panel instead. See [Docking the tooltip](#docking-the-tooltip). |
| `paste_images` | no | `true` (default) inserts an image pasted onto the canvas; `false` disables it. See [Images](#images). |
| `id` | no | DOM id of the layer host element. Defaults to `"etcher-layer-<fresco_id>"`. |

Hydration is implicit: on mount, Etcher reads `handle.getExtension("etcher")` from the Fresco canvas it attaches to and renders whatever annotations are already inside `extensions.etcher.annotations`. There's no `:initial_annotations` attr — the canvas IS the source of truth.

## Images

Add `:image` to `tools` and the toolbar gains an image button. Unlike the drawing tools it's a **one-shot action, not a mode** — clicking it inserts an image and leaves your current tool selection alone. Inserted images are ordinary annotations (`kind: "image"`), so they move, resize (four corners), select, and persist exactly like a rectangle, and they sync through `etcher:annotations-changed` like everything else.

An image annotation is `%{"kind" => "image", "geometry" => %{"x" => x, "y" => y, "w" => w, "h" => h, "href" => href}}`. The `href` is any image URL — a `data:` URL works, so a pasted or picked file needs no upload. It renders as an SVG `<image>`; the `href` lives inside `geometry`, so it travels with the shape everywhere (collab delta, persisted extensions map).

**Where the image comes from — the `image_source` attr:**

```heex
<%!-- Default: the toolbar button opens the OS file picker and inserts the
      chosen file as a data: URL. Nothing else to wire. --%>
<Etcher.layer fresco_id="photo" tools={[:image, :rectangle, :text]} />

<%!-- Custom: the button asks YOU for the image (your media library, an
      upload modal, a URL prompt, …). --%>
<Etcher.layer fresco_id="photo" tools={[:image]} image_source={:custom} />
```

With `image_source={:custom}`, clicking the image tool emits `etcher:image-insert-requested` — as **both** a LiveView hook event and a bubbling DOM `CustomEvent` — and does nothing else. Open your own picker, then hand the resulting URL back through the [layer API](#windowetcherlayerforfrescoid--programmatic-control):

```js
// Client-only host: listen for the request and insert when ready.
document.addEventListener("etcher:image-insert-requested", (e) => {
  openMyMediaLibrary().then((url) => {
    window.Etcher.layerFor(e.detail.frescoId).insertImage(url);
  });
});
```

```elixir
# LiveView host: handle the pushed event (open a modal, etc.), then push
# a client event that calls layer.insertImage(url) — or just use the DOM
# CustomEvent above. Add a no-op clause if you don't use it, so the event
# doesn't log noise.
def handle_event("etcher:image-insert-requested", %{"fresco_id" => _id}, socket), do: ...
```

**Paste** — pasting an image onto the canvas (⌘/Ctrl-V) inserts it automatically at the viewport center, no tool required. On by default; pastes into a focused text field (including Etcher's own text editor) are left alone. Disable per-layer with `paste_images={false}`. (Multiple visible canvas layers on one page would each insert a paste — single-canvas is the assumed common case.)

Anything pasted — image, text, or link card — arrives **selected with the
cursor tool active**, ready to move or scale without another click and
without putting down whatever tool you were holding.

The action bar's **paste** button reads the clipboard on demand, for touch
devices with no ⌘V to press. It needs a secure context and the user's
permission; refused or unsupported, it says so rather than doing nothing.

A pasted URL is settled *before* anything is drawn: nothing goes on the
canvas while the unfurl runs, and a status line reads "Link detected —
building preview…" until the card is ready. If no preview can be built the
URL is pasted as text and the line says so. Ordinary text never waits.

Pasting **text** inserts a text shape at the viewport center — an ordinary
one, so double-click edits it, corners resize it, and it takes the active
colour. Images win when the clipboard carries both, which is the usual case
when copying from a web page. Pastes over ~500 characters are clipped, so a
stray copy of a whole article doesn't become a wall of text on the canvas.

Inserted images auto-size to fit half of what is visible (each way, keeping their proportions — a small picture is scaled up, so it is usable at any zoom) and center on the viewport (or on the point you pass to `insertImage`).

Images draw with **rounded corners**, matching the link preview cards a pasted
URL turns into. The radius is a fraction of the shorter rendered side rather
than a fixed pixel count, so the corners look the same at every zoom level
instead of turning a small image into a button.

**Resizing** an image keeps its proportions: a corner drag scales it by
whichever axis you pulled further, and the opposite corner stays put. Hold
**Shift** to stretch it freely instead. The lock is against the aspect the
shape had when the drag started, not the file's natural one, so an image you
deliberately stretched keeps the shape you gave it. (Shift needs a keyboard —
on touch, image resizing is always proportional.)

**Uploading instead of embedding — `setImageUploader`:**

By default an image file becomes a base64 data URL living in the shape's
`geometry.href`. That is fine for a scratch canvas and expensive everywhere
else: Etcher re-emits the **whole** annotation list on every edit, so an
embedded screenshot is re-sent in full every time anything changes. A couple
of images is enough to push routine edits past a socket's frame limit, and
past it the edit fails with nothing the user can act on.

If you persist annotations over a socket, hand the bytes to your storage
instead and keep a URL in the shape:

```javascript
**Link previews — `setLinkUnfurler`:**

A pasted URL becomes a preview card when the host can build one. `fn(url, ctx)`
returns a Promise of `{ svg, width, height }` — an SVG of the page, which
Etcher rasterises and places as an image shape with the URL in
`metadata.link`. Under the cursor tool a click selects the card — handles first, since you
usually mean to move or scale it — and a **double-click** opens the URL.
Under the grabber a single tap opens it: there is nothing to select with a
viewing tool, and following a link is a viewing action. Dragging under
either tool moves the card or pans the canvas and never opens anything. Selecting it also shows a `⋯`
in its corner with **Open link** and **Edit link…**, the latter rebuilding
the card in place so a mistyped address doesn't cost you the card's
position.

```javascript
window.Etcher.layerFor("board").setLinkUnfurler(async (url, ctx) => {
  const res = await fetch("/unfurl?url=" + encodeURIComponent(url));
  return await res.json();     // { svg, width, height }
});
```

Etcher can't do this alone: reading a page's OpenGraph tags means fetching
it, which the browser blocks cross-origin and which needs answering for
anyway — SSRF, size caps, timeouts — somewhere with a server. Without an
unfurler, or if it rejects, a pasted URL stays a text shape.

window.Etcher.layerFor("board").setImageUploader(async (file, ctx) => {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/uploads", { method: "POST", body });
  return (await res.json()).url;   // becomes geometry.href
});

// Or once, for every layer on the page:
window.Etcher.imageUploader = async (file, ctx) => { /* … */ };
```

Covers every path that yields a file — paste, drag-drop, and the built-in
file picker. If the uploader rejects, resolves to a non-string, or throws,
Etcher falls back to embedding and warns: a failed upload should cost bytes,
not the user's paste.

The shape appears and persists **immediately**, without waiting for the
upload. Until your URL arrives it carries a reduced copy of the image (up to
1600px, capped at ~400KB) so it survives a reload, shows up for other
viewers, and stays usable if the upload never completes — a closed tab
strands it there. Your canvas draws the full-quality original throughout;
the reduced copy is what gets *saved*. Both are replaced by your URL on
completion. Transparency is detected rather than assumed: an opaque PNG
re-encodes as JPEG, one that uses its alpha channel stays PNG.

## Events

### Client → server LiveView events

The component emits these events.

#### `etcher:annotations-changed` — fires on every mutation

```elixir
def handle_event("etcher:annotations-changed", %{"annotations" => annotations}, socket), do: ...
```

Payload: `%{"annotations" => [annotation_map, ...]}` — the full current list, replayed on every change. Each map looks like:

```elixir
%{
  "uuid"     => "019e3c53-7734-76bf-b983-a2e158ef6e17",  # UUIDv7, client-assigned
  "kind"     => "rectangle" | "circle" | "polygon" | "freehand"
              | "callout" | "text" | "dimension" | "line" | "image",
  "geometry" => %{ ... },        # shape-specific, canvas-pixel coords (see below)
  "style"    => %{ "color" => "#ef4444" },  # optional; marker strokes also
                                            # carry "ink" => "marker" |
                                            # "highlighter" (which tool drew it)
  "metadata" => %{ ... }          # optional, consumer-controlled
}
```

UUIDs are generated client-side via `crypto.getRandomValues` (UUIDv7) at draw time, so the server never has to assign one — no tmp-id round-trip.

The canonical handler pipes the array straight through `Fresco.Canvas.put_extension/3` and persists the resulting canvas. Diff against `viewer_annotations` (or your own snapshot) if you need per-row create/update/delete semantics — see [the PhoenixKit MediaBrowser](https://hexdocs.pm/phoenix_kit) for a worked example with linked-comment cleanup.

#### `etcher:shape-drawn` — fires only on real user draws

```elixir
def handle_event("etcher:shape-drawn", %{"fresco_id" => fresco_id, "uuid" => uuid, "kind" => kind}, socket), do: ...
```

Payload: `%{"fresco_id", "uuid", "kind"}`. Use this to drive UI keyed on actual user-draw intent (open a composer, focus a metadata form, fire an analytics event). It does **not** fire on undo/redo of a delete (which also adds a shape back into the canvas), drags, color picks, or programmatic shape additions via `layer.patchShape/2`. `etcher:annotations-changed` handles persistence; `etcher:shape-drawn` handles intent.

#### `etcher:colors-changed` / `etcher:line-params-changed` — per-user defaults

Two optional hooks for persisting per-user toolbar defaults (Etcher stores nothing itself). `etcher:colors-changed` (`%{"colors" => ["#rrggbb", ...]}`) fires when a color slot is edited; `etcher:line-params-changed` (`%{"line_params" => %{"width" => n, "opacity" => n, "dash" => "solid"|"dashed"|"dotted"}}`) fires when the Parameters popup changes the **global** stroke default (no shape selected). Seed them back via the `:colors` / `:line_params` attrs on the next mount. Editing a *selected* shape's style instead persists with the shape through `etcher:annotations-changed`. If you don't persist these, add a no-op `handle_event` clause (or a catch-all) so the unhandled event doesn't log noise.

### Geometry shapes

| kind | geometry |
|------|----------|
| `rectangle` | `%{"x" => x, "y" => y, "w" => w, "h" => h}` |
| `circle`    | `%{"cx" => cx, "cy" => cy, "r" => r}` |
| `polygon`   | `%{"points" => [[x1, y1], [x2, y2], ...]}` |
| `freehand`  | `%{"points" => [[x1, y1], [x2, y2], ...]}` |
| `callout`   | `%{"anchor" => [x, y], "text_box" => %{"x" => x, "y" => y, "w" => w, "h" => h}}` |
| `text`      | `%{"x" => x, "y" => y, "w" => w, "h" => h}` |
| `dimension` | `%{"a" => [x, y], "b" => [x, y]}` (label lives in `metadata.title` / `metadata.title_offset`; `metadata.standoff` when the line stands off from the points it measures, `metadata.standoff_b` when it stands off differently at `b`) |
| `line`      | `%{"a" => [x, y], "b" => [x, y]}` (title lives in `metadata.title`, rendered as a sibling label) |
| `image`     | `%{"x" => x, "y" => y, "w" => w, "h" => h, "href" => href}` (see [Images](#images)) |
| `audio`     | `%{"x" => x, "y" => y, "w" => w, "h" => h, "href" => href, "title" => title, "duration" => secs}` (see [Media](#media)) |
| `video`     | same as `audio` (see [Media](#media)) |
| `arrow`     | `%{"a" => [x, y], "points" => [[x, y], ...], "b" => [x, y], "from" => binding, "to" => binding}` (see [Connectors](#connectors)) |

All coordinates are in canvas pixels — Fresco's pan/zoom rescales them automatically.

## Media

Drop or paste an audio file and it lands as a player card: play/pause, a
title, a timecode and a scrub bar, drawn entirely in SVG so it pans, zooms,
moves, resizes and layers like every other shape. The `<audio>` element that
does the playing is kept outside the overlay and addressed by uuid — an
`<audio>` inside a `<foreignObject>` behaves differently in every engine.

Video works the same way and shares the whole transport — the difference is
where the picture goes. `<video>` is an HTML element and can only be nested in
SVG through a `<foreignObject>`, which is transform-buggy across engines, so
video frames render in a plain DOM layer positioned by the same
image→container transform the shapes use. The transport is still drawn in SVG,
as a scrim over the picture's lower edge.

That layer sits **under** the SVG, so annotations draw on top of video. The
consequence is that layering between the two is all-or-nothing: no arrow can
sit behind one video and in front of another. Every canvas app that renders
video as DOM has the same limitation.

```javascript
const layer = window.Etcher.layerFor("my-fresco-id");
layer.insertAudio("/files/lesson.mp3", { title: "Lesson 4", duration: 212 });
layer.insertVideo("/files/lesson.mp4", { title: "Lesson 4" });
```

Files a browser can't play are refused **before** upload rather than after —
otherwise a large `.mkv` transfers in full, stores, and lands as a card that
will never do anything. `etcher:media-unsupported` fires with the name and
type.

Files can be dragged onto the canvas as well as pasted or picked, and land
where they were dropped. A dropped file appears immediately as a greyed-out
placeholder with a progress bar, and fills in when the upload completes; it isn't persisted or
broadcast until it has a source, and a failed upload removes it.

Both kinds move and resize by their corners like any other shape. A video
keeps its proportions (hold Shift to stretch); an audio card resizes freely,
since it's a control rather than a picture.

A video shows its controls only while the pointer is on it or it's selected —
otherwise there is just the picture. The transport shows current and total
time, and hovering the scrub bar previews the moment you'd seek to.

Audio and video need a host uploader (`setImageUploader`, which handles every
kind). The uploader is called as `fn(file, ctx)` and returns a Promise of a
URL; `ctx.onProgress(0..1)` reports transfer progress to the placeholder's
bar. It's optional — without it the bar stays indeterminate, which says
"alive" but can't tell slow from stuck, and telling those apart is the whole
reason a large upload needs a bar. Unlike images there is no embed fallback: base64'd audio would put
megabytes of JSON in the annotation payload on every save and every peer
broadcast, so without an uploader the insert is refused and
`etcher:media-upload-unavailable` fires.

### Shared playback

Etcher owns the card and the element. It does **not** decide who is listening
to what — that stays with the host, so the policy (who may control, what
happens on join) isn't buried in a drawing library.

Every local control emits `etcher:media-command` with `{uuid, action,
position}`. The host broadcasts however it likes and hands the result to each
client:

```javascript
layer.applyMediaState(uuid, { playing: true, position: 41.2 });
```

`applyMediaState` corrects only when this client is more than 250ms out.
Transport state arrives continuously while something is playing, and seeking
on every message stutters audibly; a quarter second is under what a listener
notices and above the jitter of a round trip. Corrections are never
re-broadcast — two clients correcting each other would never settle.

**Autoplay is the thing to design for.** Browsers refuse `play()` until the
user has interacted with the page, so someone who joins a room where audio is
already running hears nothing. Etcher fires `etcher:media-blocked` with the
uuid when that happens; show an affordance and call `playAudio` from the
click.

A peer joining **while something is already playing** would otherwise sit
silent until the next command, so `mediaStates()` reports every media shape's
transport at once — have the host ask for it on join and broadcast the answer.
Clients already in sync ignore it (it lands inside the drift tolerance).

Other methods: `playAudio(uuid, position)`, `pauseAudio(uuid, position)`,
`toggleAudio(uuid)`, `seekAudio(uuid, fraction)`, `audioState(uuid)` →
`{playing, position, duration, volume, muted}`, `mediaStates()`.

**Volume and mute are per-listener and deliberately outside the shared
transport** — `setMediaVolume(uuid, 0..1)` and `setMediaMuted(uuid, bool)`
emit nothing. In a room, one person turning it down for themselves is normal;
one person turning it down for everyone is not.

## Connectors

Hover any shape with the cursor tool and eight green dots appear on its
bounding box — the four corners and the four side midpoints. Pull an arrow
out of one of them. Bring it near another shape and that shape's own dots
appear; close in on one and the arrow's head snaps onto it. Finish, and the
two are connected: move or resize either shape and the arrow stays attached
at the points you chose.

There are two ways to draw one, and which you get depends on what you do
after pressing a dot:

- **Drag** — press, move, release. Commits where you let go. The quick way to
  join two shapes.
- **Route** — press and release without moving. The arrow stays live and
  follows the pointer; each click drops a bend and carries on, so you can
  snake it around whatever's in the way. A click on another shape finishes
  it. Double-click to finish where you are with a free head, `Esc` or
  right-click to abandon it.

An arrow finished away from any shape simply keeps that free end where you
left it.

Select an arrow and its path becomes editable. The two endpoints re-aim onto
a different anchor, or off a shape entirely to detach.

Bends can be added, moved and removed without redrawing. Every existing bend
is a handle: drag it to re-route, click it to delete it. And bringing the
pointer near any segment raises a dot at that segment's middle — drag it out
and the arrow bends there. Both are undoable.

The dot appears on proximity to the segment, so it's there before you reach
the line, but it stays at the middle rather than following the pointer: a dot
that tracked you would drift over the bend handles at either end and cover
the points you were reaching for.

A `binding` is `%{"uuid" => shape_uuid, "anchor" => anchor_id}`, or `null` for
a free end. Anchor ids are `"nw"`, `"n"`, `"ne"`, `"e"`, `"se"`, `"s"`,
`"sw"`, `"w"`. `points` holds the bends, in order from `a` to `b`; it's absent
or empty on a straight arrow.

The bindings are the source of truth; `a` and `b` are a cache of wherever
those bindings last resolved to, rewritten every time the arrow is drawn.
Two consequences worth knowing:

- **Anything that reads `a`/`b` works without understanding bindings** —
  including `Etcher.Raster`, which bakes connectors into a flattened image
  with no idea what they're attached to.
- **Deleting a bound shape doesn't destroy the arrow.** The binding stops
  resolving and the endpoint stays at its last position, so the arrow keeps
  the shape it had rather than collapsing.

Connector dots are a hover affordance and are suppressed while a shape is
selected, because the resize handles occupy the same eight points.

Aim doesn't have to be precise: each dot is drawn small but sits under a much
larger invisible grab zone, which reaches past the shape's edge so you can
approach an anchor from outside. However sloppily you press, the arrow
attaches to the exact anchor point. The zone shrinks on small or zoomed-out
shapes so eight of them can't carpet the shape and leave nowhere to press for
selecting or moving it.

## Read-only annotations

Add `readonly: true` to any annotation to lock it — for layers that mix shapes from multiple authors (public manga annotations, multiplayer whiteboards, comment-on-image flows) where the current user shouldn't be able to touch shapes they don't own. A locked shape still renders and responds to hover and tooltip-pin, but the viewer can't enter edit mode, move/resize it, delete it (tooltip trash **or** eraser), box-select it, open its pen editor, or pick up its color. Clicking it in annotation mode pins its tooltip, the same as browse mode.

```elixir
annotations =
  Enum.map(annotations, fn ann ->
    Map.put(ann, "readonly", ann["owner_uuid"] != current_user.uuid)
  end)
```

The flag is **render-time only**: Etcher never echoes `readonly` back in `etcher:annotations-changed`, so recompute it from your own ownership data on every render. Flip it at runtime (no re-render) via the layer API:

```js
Etcher.layerFor("board").setShapeReadonly(uuid, true)
```

A locked `.etcher-shape` element carries `data-readonly="true"`, so you can style locked shapes without specificity fights:

```css
.etcher-shape[data-readonly="true"] { opacity: 0.85; }
```

> **Not a security boundary.** `readonly` is UX, not enforcement — a determined client can flip it in DevTools. Keep a server-side filter that drops edits to annotations the user doesn't own when you persist `etcher:annotations-changed`.

## Persistence

Etcher's component doesn't run any persistence itself — it emits `etcher:annotations-changed` and trusts the consumer. The canvas-extension model means every persistence shape works the same way:

```elixir
def handle_event("etcher:annotations-changed", %{"annotations" => annotations}, socket) do
  canvas =
    Fresco.Canvas.put_extension(socket.assigns.canvas, "etcher", %{
      "version" => "1",
      "annotations" => annotations
    })

  # Pick whichever storage path fits your app:
  Fresco.Canvas.write!(my_path(socket), canvas)         # local file
  # MyRepo.update!(my_changeset(socket, canvas))         # JSONB column
  # MyBlobStore.put(my_key(socket), Fresco.Canvas.to_json!(canvas))  # S3 / similar

  {:noreply, assign(socket, :canvas, canvas)}
end
```

Linking annotations to other rows (comments, audit trails, notifications) belongs in your handler too. Diff `annotations` against `socket.assigns.canvas.extensions["etcher"]["annotations"]` to know what changed; route the deltas wherever they need to go.

### Server → client live updates

For consumers that mutate annotation metadata server-side (e.g. a comment arrives in the sidebar and you want the tooltip to reflect a new `comment_count`), Fresco's `phx-update="ignore"` freezes `data-extensions` at mount. Use the layer API to patch the in-DOM shape directly:

```elixir
push_event(socket, "etcher:patch-shape", %{
  fresco_id: "photo",
  uuid: annotation_uuid,
  metadata: updated_metadata
})
```

On the client, your JS bridges this to `layer.patchShape(uuid, {metadata})` — see [the `phoenix_kit.js` reference bridge](https://github.com/alexdont/phoenix_kit/blob/main/priv/static/assets/phoenix_kit.js) for a 12-line listener. Same pattern works for `style` updates or for `etcher:delete-shape` → `layer.deleteShape(uuid)`.

## Server-side rendering

Etcher draws shapes live (SVG) on the canvas in the browser. `Etcher.Raster` is the **server** counterpart: it turns the same persisted geometry into a static drawing, with no JavaScript and no canvas — for baking a thumbnail, an OG image, a PDF, or any place a shape needs to appear without a live LiveView.

It's pure and dependency-free: it returns strings (ImageMagick draw-args or SVG markup) and leaves the actual rasterizing to you. Feed it the annotation list straight out of `extensions.etcher` (string **or** atom keys; it's the same wire format as the [geometry table](#geometry-shapes) above).

**Bake shapes into a raster** — `to_draw_args/2` returns `convert` arguments to splice in *before* any resize/crop, so shapes are drawn in the image's pixel space and scale with it:

```elixir
draw_args = Etcher.Raster.to_draw_args(annotations, stroke_width: 4)

System.cmd("convert",
  [source_path] ++ draw_args ++
    ["-resize", "400x400^", "-gravity", "center", "-extent", "400x400", "png:#{out}"])
```

**Overlay without rasterizing** — `to_svg/2` returns a standalone `<svg>` string. With `preserveAspectRatio="xMidYMid slice"` it crops identically to CSS `object-cover`, so it lines up over a cover-fit `<img>`:

```elixir
Etcher.Raster.to_svg(annotations, width: img.width, height: img.height, class: "absolute inset-0")
```

**Options:** `:stroke_width`, `:default_color` (fallback when a shape has no `style` colour), and for SVG `:width` / `:height` / `:class`. Outlines only — `text`, `eraser`, and unknown/malformed shapes are skipped, so one bad row never breaks a render. Need a different backend (PDF, Cairo, …)? `primitives/1` hands you the normalised `{primitive, colour}` list to render yourself.

## Customizing the tooltip

Hovering or clicking an annotation pops up a small tooltip with a trash button (for persisted shapes) and three content slots: **header**, **footer**, and **body**. The defaults read a few generic `metadata` keys and degrade to just the shape kind if those are absent, but a consumer can replace any slot with its own rendering by setting `window.Etcher.tooltipSlots`:

```js
window.Etcher.tooltipSlots = {
  header: (shape) => Etcher.escapeHtml(shape.metadata.author || shape.kind),
  footer: (shape) => shape.metadata.last_edited || null,
  body:   (shape) => `<p>${Etcher.escapeHtml(shape.metadata.note || "")}</p>`
};
```

- Slots are functions `(shape) => string | null`.
- Returning `null` or `undefined` falls back to Etcher's default for that slot. An empty return for `body` / `footer` omits the row entirely.
- The whole `shape` object is passed (`{uuid, kind, geometry, style, metadata, …}`) so consumers can build whatever HTML their data supports.
- Etcher controls the wrapper, positioning, hover bridge, click-to-pin, and the trash button — slots only own content. This keeps delete + pin behavior consistent across consumers.
- `window.Etcher.escapeHtml(value)` is exposed as a stable escape helper.

### Docking the tooltip

`tooltip_dock={:panel}` moves the tooltip off the drawing and into the style panel, as a section under the stroke and colour controls:

```heex
<Etcher.layer fresco_id="photo" tooltip_dock={:panel} />
```

Nothing of the picture is ever covered, and a shape's own actions — label, comment, delete — sit with the rest of what you can do to whatever is selected. Hovering previews a shape there; clicking one keeps it until you click away, which is what makes the actions reachable.

Docking also changes what a shape is when Etcher is off: with the panel gone there is nowhere for the actions to live, so shapes stop responding to hover and clicks entirely and read as part of the image. Turning Etcher on is what makes the drawing something you can act on. `:anchor` hosts are unaffected.

### Default slot keys

If you don't register custom slots but want a meaningful tooltip, populate these on each annotation's `metadata`:

| Slot   | Read from              | Fallback                          |
|--------|------------------------|-----------------------------------|
| header | `metadata.title`       | capitalized `shape.kind`          |
| body   | `metadata.body`        | (none — row omitted)              |
| footer | `metadata.subtitle`    | (none — row omitted)              |

### Styling primitives

The tooltip exposes a few CSS classes you can target from your own stylesheet:

- `.etcher-tooltip` — the floating wrapper
- `.etcher-tooltip-header` / `.etcher-tooltip-meta` — title + meta rows
- `.etcher-tooltip-body` / `.etcher-tooltip-thumb` / `.etcher-tooltip-text` / `.etcher-tooltip-quote` — body slot building blocks
- `.etcher-tooltip-delete` — the trash button

### Lifecycle events

Etcher dispatches bubbling `CustomEvent`s for the tooltip's lifecycle — see "Lifecycle DOM events" below. If you need tooltip `show` / `hide` / `pin` events tied into analytics or shared state, listen on the layer host.

## Hooks reference

All extension points beyond the LiveView events listed above. None are required — Etcher works with zero configuration.

### `window.Etcher.colorSwatches` — palette override

Replace the bundled full-strength rainbow + monochrome bookends with your own swatches:

```js
window.Etcher.colorSwatches = [
  { key: "brand",   color: "#ff6f00", title: "Brand orange" },
  { key: "muted",   color: "#9ca3af", title: "Muted gray" },
  { key: "ink",     color: "#0f172a", title: "Ink" }
];
```

Falls back to the default palette if unset or not an array.

### `window.Etcher.defaultColor` — initial active color

Override which swatch starts pre-selected when annotation mode opens:

```js
window.Etcher.defaultColor = "#ff6f00";
```

Falls back to the "blue" swatch in the active palette (back-compat) or the first swatch.

### `window.Etcher.sortableUrl` / `loadSortableFromCdn` — where SortableJS comes from

The Customise dialog uses [SortableJS](https://sortablejs.github.io/Sortable/) to reorder tools when it is available, and fetches it from jsDelivr the first time the dialog opens. A host with a strict Content-Security-Policy, an offline install, or a no-third-party-requests rule can change that:

```js
window.Etcher = window.Etcher || {};          // safe before etcher.js loads
window.Etcher.sortableUrl = "/assets/sortable.min.js"; // load this instead
window.Etcher.loadSortableFromCdn = false;            // or: make no request at all
```

- `window.Sortable` already on the page always wins; nothing is requested.
- `sortableUrl` is authoritative: if it fails (404, CSP, a file without a usable `Sortable`), the dialog reorders with native drag-and-drop and the CDN is **not** tried.
- `loadSortableFromCdn = false` with no `sortableUrl` makes no request; native drag-and-drop from the start.
- Neither set: the CDN, as before.

Both are read when the dialog needs the library, so they can be set before or after `etcher.js` loads.

### `window.Etcher.layerFor(frescoId)` — programmatic control

Returns the layer's control surface, or `null` if no layer is mounted for that fresco id. Every built-in button (toolbar tools, color swatches, undo/redo, the eye visibility toggle, the pencil annotation-mode toggle) delegates to a method on this object — so you can drive Etcher headlessly (custom toolbar, keyboard shortcuts, command palette, URL handlers, automated tests):

```js
const layer = window.Etcher.layerFor("photo");
if (!layer) return;

// Mode / visibility
layer.setMode(true);          // enter annotation mode
layer.toggleVisible();        // show / hide annotations
layer.isVisible();            // → boolean

// Tools
layer.tools();                // → ["rectangle", "circle", ...]
layer.selectTool("rectangle");
layer.selectTool(null);       // back to cursor (alias: exitDrawing())
layer.getTool();              // → "rectangle" | null

// Color
layer.swatches();             // → [{ color, title }, ...]
layer.setColor("#ef4444");
layer.getColor();             // → "#ef4444" | null

// Line params (global stroke defaults) — parity with the palette;
// setLineParams does NOT fire etcher:line-params-changed.
layer.getLineParams();        // → { width?, opacity?, dash? }
layer.setLineParams({ width: 8, opacity: 1, dash: "dashed" });

// History
if (layer.canUndo()) layer.undo();
if (layer.canRedo()) layer.redo();

// Shapes
const shapes = layer.getShapes();
// → [{ uuid, kind, geometry, style, metadata }, ...]
const one = layer.getShape("uuid-…");
layer.selectShape("uuid-…");  // pins the tooltip (no-op + warn if readonly)
layer.enterEditMode("uuid-…");
layer.exitEditMode();
layer.deleteShape("uuid-…");
layer.setShapeReadonly("uuid-…", true);  // lock / unlock a shape (see Read-only annotations)

// Live patch — merge metadata / style into an existing shape and
// re-render. Use this when server-side state (comment count, author,
// etc.) changes and `phx-update="ignore"` is blocking a remount.
layer.patchShape("uuid-…", {
  metadata: { comment_count: 3, comment_author: "Alice" },
  style:    { color: "#ef4444" }
});

// Images (see the Images section)
layer.insertImage(href);                       // place at viewport center, auto-sized
layer.insertImage(href, { at: { x, y } });     // place at an image-space point
layer.insertImage(href, { width, height });    // force a size (returns the uuid)
layer.insertImage(href, { maxSide: 1200 });    // cap the longest side in canvas px instead (never enlarges)
layer.openImagePicker();                        // run the built-in OS file picker + insert
layer.setImageUploader(fn);                     // upload files instead of embedding them
layer.setImageUploader(null);                   // back to embedding as a data URL

// Coordinates — the Fresco handle's stable screen ↔ image round-trip,
// for placing shapes under the cursor or at the viewport center.
layer.screenToImage({ x: clientX, y: clientY }); // → { x, y } in canvas px
layer.imageToScreen({ x, y });                   // inverse
layer.viewportCenterImage();                     // → { x, y } at the viewport center

// Labels — set one as if it had been typed (one undo step, saved through
// etcher:annotations-changed). False when the shape is missing or locked.
layer.setLabel(uuid, "2287 mm");

// Laser measure (needs :measure in tools — see "Laser measure")
layer.connectLaser();         // call from a click: opens the device picker
layer.laserState();           // → "off" | "connecting" | "on" | "unsupported"
layer.measure();              // take a reading (the meter's own button works too)
layer.measureInto(uuid);      // that shape takes the next reading
```

`insertImage` returns the new shape's uuid when you pass `width`/`height` (the size is known immediately); otherwise it measures the image asynchronously and returns `null` — the shape still appears once the image decodes.

### Lifecycle DOM events

Etcher dispatches bubbling `CustomEvent`s on the layer's host element so consumer JS can react without reaching into the hook. Listen on the host or any ancestor:

```js
document.addEventListener("etcher:tooltip-show", (e) => {
  console.log("Tooltip showing for", e.detail.uuid, "at", e.detail.anchor);
});
```

| Event | `detail` | When |
|-------|----------|------|
| `etcher:tooltip-show`  | `{ uuid, anchor: {x, y} }`  | Tooltip rendered (hover or pin) |
| `etcher:tooltip-hide`  | `{ uuid }`                  | Tooltip closes (hover-away timeout or pin dismissed) |
| `etcher:tooltip-pin`   | `{ uuid }`                  | User clicked a shape to pin its tooltip |
| `etcher:tooltip-unpin` | `{ uuid }`                  | User clicked elsewhere / re-clicked to unpin |
| `etcher:mode-changed`       | `{ annotationMode: bool }`     | User (or API) toggled annotation mode |
| `etcher:tool-changed`       | `{ tool: string \| null }`     | Drawing tool changed (null = cursor) |
| `etcher:color-changed`      | `{ color: string }`            | Active color changed |
| `etcher:visibility-changed` | `{ visible: bool }`            | Annotations hidden / shown |
| `etcher:history-changed`    | `{ canUndo: bool, canRedo: bool }` | Undo/redo stack updated — useful for keeping a custom toolbar in sync |
| `etcher:image-insert-requested` | `{ frescoId: string }`     | Image tool clicked while `image_source={:custom}` — open your picker, then call `layer.insertImage(href)` (also pushed as a LiveView event) |
| `etcher:measurement` | `{ frescoId, metres, text, source, uuid, held }` | A laser meter reading arrived. `uuid` is the shape it labelled, or `null` with `held: true` when nothing was waiting for it |

### `window.Etcher.escapeHtml(value)` — escape helper

Stable helper exposed for use inside consumer slot functions. HTML-escapes `&`, `<`, `>`, `"`, `'`.

## Laser measure

Add `:measure` to `tools` and a Bosch GLM / PLR laser distance meter can write its readings straight onto the drawing:

```heex
<Etcher.layer fresco_id="plan" tools={[:measure, :dimension, :rectangle, :text]} />
```

- **The button is the connection.** Its icon is the meter with a Bluetooth mark. It is dimmed until a meter is connected; clicking it opens the browser's Bluetooth device picker. Once connected the Bluetooth mark turns blue (amber on low battery) and the button arms like any tool.
- **Armed, drag to draw a dimension, or click any shape.** That shape pulses: it is waiting for a reading. Press the meter's own button (or Enter, or **Measure** in the strip at the top) and the reading becomes its label. The tool stays armed, so a room is drag, press, drag, press.
- **What each shape gets:** a dimension, line, arrow, polygon or freehand gets the reading (`1.677 m`); a circle gets `Ø 0.600 m`; a rectangle takes two readings, width then height (`0.600 × 0.900 m`); a text or callout becomes the reading. Pictures, media and ink strokes are never targets, and neither is a locked shape.
- **A label being typed takes the reading** as if it had been typed. With nothing pulsing, a single selected shape takes it.
- **A reading with nowhere to go is held** in the strip ("1.677 m — click a shape to put it there") and goes to the next shape drawn or clicked.
- **It is a label like any other:** one undo step, saved through `etcher:annotations-changed`. The exact value is kept beside it as `metadata.measured_m` (metres; a `[width, height]` pair on a rectangle), and is dropped if the label is later edited by hand. The dimension line is never resized — there is no scale inference.
- **Device errors** (target out of range, …) show a message and write nothing; the shape keeps waiting.
- **Units: m | cm | mm**, switched in the strip at the top while the tool is on. Metres by default, as the meter's own screen shows them. The choice is the user's, saved with their other Etcher preferences, and switching rewrites every label the meter wrote that still reads exactly what it wrote (from `measured_m`) — one undo step; a label typed over is left alone.
- `measure` sets the host's default: `unit` (`:m` default, `:cm`, `:mm`, `:in`, `:ft` — an imperial unit joins the switch), `precision` (decimal places; defaults m 3, cm 1, mm 0, in/ft 2) and `suffix: false` for the bare number. A unit the user picked wins over it.

**Browsers.** It needs Web Bluetooth: Chrome or Edge on desktop or Android, on an `https://` page (`localhost` is exempt). Safari, Firefox and every iOS browser have none — there the button says so, and typing a label works as always. Chrome cannot reconnect by itself after a page load, so each visit takes one click on the button. Inside an `<iframe>`, the frame needs `allow="bluetooth"`. A board without `:measure` never touches Bluetooth.

**Devices.** Both Bosch GATT layouts are supported — the newer GLM (service `02a6c0d0-…`, which advertises no name) and the older PLR / GLM (`00005301-…`). On connect Etcher turns on the meter's autosync, so a press of the meter's own button sends its reading.

**Debugging a device.** `window.Etcher.laserDebug = true` logs every frame in and out to the console; the last 50 are always in `window.Etcher.laser.frames`. `window.Etcher.laser` is the driver itself (`connect`, `measure`, `decode`, `crc8`, `subscribe`) for hosts that want a meter without a layer.

## Content-Security-Policy

Etcher works under a nonce-based policy with no `'unsafe-inline'`
(`script-src 'self' 'nonce-…'; style-src 'self' 'nonce-…'`). Its component
renders no inline styles or scripts. Two elements are created by
`etcher.js`, and both take the page's nonce by themselves:

- **Its stylesheet** takes the nonce of a nonced `<style>` on the page, else
  of the `<script>` that loaded the bundle, else of any nonced script.
- **The `<script>` that loads SortableJS** for the Customise dialog takes
  the loading script's nonce. It still comes from jsDelivr unless you change
  that (see [`sortableUrl` / `loadSortableFromCdn`](#windowetchersortableurl--loadsortablefromcdn--where-sortablejs-comes-from)).
  A policy without that origin blocks it, and the dialog reorders with
  native drag-and-drop instead. Point `sortableUrl` at your own copy, or set
  `loadSortableFromCdn = false`, to avoid the blocked request.

To set the nonces yourself, put
`window.Etcher = { styleNonce: "…", scriptNonce: "…" }` before the bundle
loads.

Fresco and Leaf have the same support; see their READMEs.

## How it fits with Fresco

Etcher 0.3 uses Fresco 0.5's `handle.appendNavButton/3` (for the pencil button) and `handle.getExtension/1` (to hydrate annotations from `extensions.etcher` on mount). Drawing input is delivered as plain `pointerdown` / `pointermove` / `pointerup` events on an SVG overlay anchored to Fresco's canvas-pixel coordinate space, so shapes stay locked to the image through pan and zoom. No OpenSeadragon, no canvas redraw — Fresco 0.5 dropped both.

## Out of scope (for now)

- Custom tools beyond the eight built-in kinds. The geometry kind is just a string, so the canvas extension blob doesn't care, but the toolbar + drawing-loop wiring isn't pluggable yet — adding a kind today means a fork.
- Touch + pinch gesture coexistence with Fresco's pan/zoom — annotation mode currently disables Fresco's drag-to-pan; refinement comes later.
- Annotation export / import in W3C Web Annotation Data Model JSON-LD.

## License

MIT. See [LICENSE](LICENSE).
