defmodule Etcher.Layer do
  @moduledoc """
  Phoenix LiveView function component that attaches Etcher's annotation
  overlay to a named `<Fresco.canvas>` or `<Fresco.scroll_strip>`.

  The component renders a hidden host `<div phx-hook="EtcherLayer">`. The
  client-side hook:

    * Looks up the named Fresco viewer via `window.Fresco.onReady/2`
    * Detects whether the handle is a `<Fresco.canvas>` (single canvas-
      pixel coordinate space, exposes `getCanvasSize`) or a
      `<Fresco.scroll_strip>` (per-image natural pixel coordinates,
      exposes `scrollTo` + `getImages`) and routes to the matching
      renderer
    * Appends a pencil button to Fresco's nav column via
      `handle.appendNavButton/3`
    * On pencil click, opens a bottom toolbar with the configured
      drawing tools and toggles annotation mode
    * Draws shapes as SVG overlays — one canvas-spanning SVG in canvas
      mode, one per-image SVG sibling in strip mode
    * Hydrates initial annotations from `handle.getExtension("etcher")`
    * Pushes `etcher:annotations-changed` events to the consumer's
      LiveView with the full annotations array on every commit / edit
      / delete

  ## Canvas mode

      <Fresco.canvas id="board" canvas={@canvas} class="w-full h-screen" />

      <Etcher.layer
        fresco_id="board"
        tools={[:grabber, :rectangle, :circle, :polygon, :freehand, :marker, :callout, :text, :dimension, :eraser]}
      />

  ## Strip mode

      <Fresco.scroll_strip id="reader" sources={@pages} extensions={@reader_extensions} />

      <Etcher.layer fresco_id="reader" tools={[:rectangle, :freehand, :text]} />

  The component is identical in both cases — `fresco_id` is the only
  thing that changes. Strip-mode annotations carry an extra `image_idx`
  field on each shape identifying which image they live on.

  ## The event your LiveView must handle (canvas)

      def handle_event("etcher:annotations-changed", %{"annotations" => annotations}, socket) do
        new_canvas =
          Fresco.Canvas.put_extension(socket.assigns.canvas, "etcher", %{
            "version" => "1",
            "annotations" => annotations
          })

        {:noreply, assign(socket, canvas: new_canvas)}
      end

  ## The event your LiveView must handle (strip)

  Strip-mode annotations carry `image_idx` (which page they're on).
  Strip viewers don't have a `%Fresco.Canvas{}` struct or a
  `put_extension/3` helper — the consumer just maintains the
  `:extensions` map (a plain `%{}`) in socket assigns and threads it
  through the component:

      def handle_event("etcher:annotations-changed", %{"annotations" => annotations}, socket) do
        extensions =
          Map.put(socket.assigns.reader_extensions, "etcher", %{
            "version" => "1",
            "annotations" => annotations
          })

        {:noreply, assign(socket, reader_extensions: extensions)}
      end

  When a LiveView hosts multiple Etcher layers, the
  `"etcher:annotations-changed"` payload includes a `"fresco_id"` key
  so consumers can pattern-match on the source:

      def handle_event(
            "etcher:annotations-changed",
            %{"fresco_id" => "reader", "annotations" => annotations},
            socket
          ) do
        # ...
      end

  UUIDs are generated client-side (UUIDv7) in both modes, so there's no
  tmp_id ⇄ real-uuid round-trip — the server never has to assign ids.

  ## Color slots and the `etcher:colors-changed` hook

  The toolbar shows 5 fixed, editable color slots. Clicking a slot selects
  it; opening the hue picker and choosing a color overwrites the selected
  slot in place. Each committed edit reports the full palette through two
  channels (mirroring `etcher:annotations-changed` + the JS lifecycle
  events) — Etcher itself persists nothing:

    * a LiveView event your `handle_event/3` can store, and
    * a bubbling DOM `CustomEvent` for pure-JS consumers.

  Seed the slots with the `:colors` attr (per-user palette) or via
  `extensions["etcher"]["colors"]`; the save/load is generic so the same
  hook can target a `.fresco`/extension blob here or a per-user store
  (e.g. phoenix_kit `custom_fields`) in a host app.

      def handle_event(
            "etcher:colors-changed",
            %{"fresco_id" => "board", "colors" => colors},
            socket
          ) do
        # `colors` is a list of "#rrggbb" strings. Persist however you
        # like — alongside annotations in the canvas extension, or in the
        # current user's metadata. Round-trip it back through `:colors`
        # (or the extension) on the next mount.
        etcher = Map.put(socket.assigns.canvas.extensions["etcher"] || %{}, "colors", colors)
        {:noreply,
         assign(socket,
           canvas: Fresco.Canvas.put_extension(socket.assigns.canvas, "etcher", etcher)
         )}
      end

  Programmatic control mirrors the colors: `layer.getColors()`,
  `layer.setColors([...])`, `layer.setSlotColor(i, "#rrggbb")` on the
  `window.Etcher.layerFor(id)` handle.

  ## Line params and the `etcher:line-params-changed` hook

  The Parameters popup (thickness / opacity / dash) sets the global default
  new strokes inherit. With **no shape selected**, committing a slider or
  picking a dash reports the new default through the same two channels as
  the colors hook, so you can persist per-user "ink":

      def handle_event(
            "etcher:line-params-changed",
            %{"fresco_id" => "board", "line_params" => lp},
            socket
          ) when is_map(lp) do
        # `lp` is %{"width" => n, "opacity" => n, "dash" => "solid"|"dashed"|
        # "dotted"}, plus `"font_size" => n` when the user has pinned a label
        # size. Persist it (e.g. in the current user's metadata) and feed it
        # back through the `:line_params` attr on the next mount.
        #
        # Store the map WHOLESALE rather than merging into what you had: an
        # absent `font_size` is how "size labels by their box" travels, so a
        # merge would make a cleared size impossible to clear.
        {:noreply, socket}
      end

  Seed the default with the `:line_params` attr; missing keys fall back to
  the built-ins (`width: 2`, `opacity: 1`, `dash: "solid"`, and labels sized
  by their own box). Editing a
  *selected* shape's style instead keeps flowing through
  `etcher:annotations-changed` (it's saved with the shape) and does **not**
  fire this event. Programmatic: `layer.getLineParams()` /
  `layer.setLineParams(%{...})` (the latter doesn't echo the event).

  ## Tools

  `:tools` says which tools the board OFFERS. Everything in the list is
  reachable; the bar shows the common ones and keeps the rest one press of
  `⋯` away, where the user can drag any of them onto the bar for good.

  The default offers every drawing kind plus the grabber, the eraser and
  the red pointer. Subsetting hides specific tools (e.g. only
  `:rectangle, :freehand`). Drop `:eraser` if you don't want users deleting
  from the toolbar, or `:grabber` if pan-only mode isn't needed. Add
  `:image` — it is not offered by default because inserting a picture needs
  host wiring (see `:image_source`).

  On the bar without customising: grabber, marker, highlighter, eraser,
  arrow, line, text — the marker and eraser lead because
  scribble-and-correct is the loop a first-time user lives in, and the
  highlighter sits with the marker it is: the same ink at a fixed half
  opacity, split into its own tool so writing and highlighting never
  fight over one opacity slider. In the `⋯` grid: rectangle and circle
  (deliberate shapes — the marker covers the ring-around-the-thing job),
  polygon and dimension (precise work, reached for on purpose), freehand
  (the marker's exact cousin — an editable curve whose nodes you drag
  afterwards), callout (a leader and a label welded together, which an
  arrow and a text label already are separately), pointer (draws nothing
  on its own — it is for presenting, and only does anything where the host
  relays it), and image.

  That split is a judgement about a first-time user marking up a picture,
  not a ranking of the tools. A host with a different audience — a
  presentation tool wanting the pointer to hand, a survey tool wanting
  dimension — should expect to reorder it, and their users can too.

  ## Laser measure

  `:measure` (opt-in) reads a Bosch GLM / PLR laser distance meter over Web
  Bluetooth. Its button connects the meter, then arms like a tool: drag a
  dimension or click a shape, it pulses, and the next reading from the meter
  becomes its label — one undo step, saved through `etcher:annotations-changed`,
  with the exact value in `metadata.measured_m`. A rectangle takes two
  readings (width × height), a circle gets `Ø`. `:measure` sets the format.

  Every reading also goes into a strip along the bottom of the canvas,
  newest on the right next to "Show all" for the full list (time taken, remove one,
  clear). A reading in the strip goes onto a line or shape three ways:
  select the shape and click the reading; click the reading and then the
  shape; or drag the reading onto the shape. One reading can go on several
  shapes. A reading some label uses shows a check mark: the label keeps the
  ids of the readings it came from in `metadata.readings`, so the mark goes
  when the label is typed over or the shape deleted. The list belongs to the
  device the meter is paired with: it is kept in `localStorage`, per drawing
  (the `offline` key, else the page path and canvas id), up to 200 readings.
  `measure={%{history: false}}` turns the strip off.

  The meter is paired once per page and shared by every layer on it, so
  moving between pictures without a page load keeps it. When the link drops
  by itself (the meter sleeps after a minute or two, or walks out of range),
  it is tried again without the picker for ten minutes — the button blinks;
  pressing the meter's own button wakes it — and the tool bar says when it is
  back. After a page load the picker is needed again, except where the
  browser remembers the grant (`navigator.bluetooth.getDevices`, behind a
  flag in Chrome until it ships): there a meter used before reconnects by
  itself.

  Needs Chrome or Edge on an `https://` page; elsewhere the button explains
  that it is unavailable and typed labels work as always. Inside an iframe,
  the frame needs `allow="bluetooth"`. Every reading is also dispatched as a
  bubbling `etcher:measurement` DOM event. See the README for the details.

  ## Annotation hydration

  Initial annotations come from the viewer's `extensions.etcher` map.
  The consumer's `mount/3` typically reads a `.fresco` file (canvas mode):

      canvas = Fresco.Canvas.read!("/path/to/scene.fresco")
      {:ok, assign(socket, canvas: canvas)}

  …or assigns the strip's extension map directly (strip mode):

      extensions = %{
        "etcher" => %{
          "version" => "1",
          "annotations" => [
            %{"uuid" => "01HXY...", "kind" => "rectangle",
              "geometry" => %{"x" => 100, "y" => 200, "w" => 50, "h" => 50},
              "image_idx" => 2}
          ]
        }
      }
      {:ok, assign(socket, pages: @pages, reader_extensions: extensions)}

  Either way `<Etcher.layer>` reads the annotations through Fresco's
  handle at mount time and renders each shape on the matching page.

  ## Coordinate spaces

  Shape geometry is stored in the **same coordinate system the host
  Fresco component reports for that image**, never as a normalized
  fraction. Two cases:

    * **Strip mode** (`<Fresco.scroll_strip>` / `<FrescoStrip.viewer>`)
      — geometry is in **source-pixel space**: a circle's `cx, cy, r`,
      a polygon's `points[].x/y`, are integers in the image's own
      natural-pixel grid (e.g. a 720×9200 page uses 0..720 / 0..9200).
      Independent of the rendered display size, so shapes survive
      strip width changes without recomputation.
    * **Canvas mode** (`<Fresco.canvas>`) — geometry is in **canvas-
      pixel space**: a unified stage spanning all images in the scene,
      sized in canvas-internal pixels (the dimensions returned by the
      canvas handle's `getCanvasSize()`). A single coord pair can
      address any image since they're all laid out on the same stage.

  Consumers that scroll to a shape, render mini-maps, or persist
  shape positions outside of Etcher should know which space they're
  in. `layer.getShape(uuid)` returns the shape descriptor with
  either `image_idx` (strip) or `image_id` (canvas multi-image)
  attached so routing UI doesn't need to scrape DOM data-attrs.

  ## Z-order (arrange)

  Shapes paint in list order, so the newest covers everything drawn before
  it — an image pasted after a caption hides it. The four arrange actions
  move the current selection (the multi-selection when there is one, else
  the shape in edit mode) through that order:

      layer.bringToFront();   // ⌘] — past everything
      layer.bringForward();   // ]  — one step
      layer.sendBackward();   // [  — one step
      layer.sendToBack();     // ⌘[ — behind everything

  Each returns `true` when something actually moved and `false` at the edge
  or with nothing selected, so external buttons can reflect that;
  `layer.canArrange()` answers the same question without moving anything.
  The same four sit in the toolbar's `[⋯]` overflow, disabled until
  something is selected — they act on a selection rather than being drawing
  modes, so they belong with undo/redo rather than in `:tools`.

  Reordering is undoable and re-emits `etcher:annotations-changed` with the
  new order, so a host that persists the annotation list persists the
  layering with it, and collaborators receive it like any other edit.

  `layer.setShapeOrder(uuids)` forces an explicit order — shapes missing
  from the list keep their relative position at the end. It deliberately
  records no undo entry and emits nothing, because it exists for applying an
  order that arrived from somewhere authoritative (a peer, a server load),
  where echoing it back would loop.

  ### Reaching a buried shape

  A pointer event only ever reaches the topmost shape under it, which would
  leave anything fully covered impossible to select — and so impossible to
  arrange out from underneath. Tapping the same spot again therefore walks
  *down* the stack instead of re-selecting the top, putting the covered
  shape two taps away. Moving more than ~14px, or pausing longer than 1.5s,
  starts a fresh cycle.

  ## Programmatic API

  Each mounted layer registers a handle on `window.Etcher.layerFor(id)`:

      var layer = window.Etcher.layerFor("reader");
      layer.setMode(true);                       // enter annotation mode
      layer.selectTool("rectangle");
      layer.deleteShape("01HXY...");

      // Shape descriptors include image_idx (strip) / image_id (canvas):
      var shape = layer.getShape("01HXY...");
      // → { uuid, kind, geometry, style, metadata,
      //     image_idx?: 4,         // strip mode
      //     image_id?: "page-5" }  // canvas multi-image

      // Reveal a shape — Promise-returning, polls for late-mounted
      // shapes, optional pulse flash, fires `etcher:shape-revealed`.
      layer.revealShape("01HXY...", { pulse: true })
        .then(function (r) { console.log("revealed on image", r.image_idx); })
        .catch(function (e) { console.warn(e.reason); });

      // Hit-test a point against the current shapes. Returns the
      // top-most shape descriptor (uuid, kind, geometry, image_idx /
      // image_id, …) under `pt`, or null. Use when wiring custom
      // tap-zone navigation so the tap can be ignored when it lands
      // on an annotation:
      //   const hit = layer.shapeAt({ imageIdx: 2, x: 540, y: 920 });
      //   if (hit) return; // let etcher handle it
      // Strip handles: pt = { imageIdx, x, y } in source-pixel space.
      // Canvas handles: pt = { x, y } in canvas-pixel space.

  See `priv/static/etcher.js` for the full API surface.
  """

  use Phoenix.Component

  attr(:fresco_id, :string,
    required: true,
    doc: "DOM id of the `<Fresco.canvas>` this layer attaches to."
  )

  attr(:id, :string,
    default: nil,
    doc: "Optional DOM id for the layer host element; defaults to `\"etcher-layer-<fresco_id>\"`."
  )

  attr(:tools, :list,
    default: [
      :grabber,
      :rectangle,
      :circle,
      :polygon,
      :freehand,
      :marker,
      :highlighter,
      :callout,
      :text,
      :textbox,
      :image,
      :dimension,
      :arrow,
      :line,
      :eraser,
      :pointer
    ],
    doc: """
    Which tools the board OFFERS. The toolbar shows the common ones and
    keeps the rest one press of `⋯` away — see "Toolbar" below for which,
    and why. Drawing tools: `:grabber`,
    `:rectangle`, `:circle`, `:polygon`, `:freehand`, `:marker`,
    `:highlighter` (the marker at a fixed half opacity), `:callout`,
    `:text`, `:textbox` (a fixed box the text wraps and sizes inside —
    stored as a `text` shape with `style.box: "fixed"`, so no consumer
    schema changes), `:dimension`, `:arrow`, `:line`, `:eraser`, and `:image` — the image
    tool, a one-shot action (not a drawing mode) that inserts an image via
    the OS file picker or a host uploader (see `:image_source`). It is
    offered and on the bar by default; leave it out of `tools` to remove it.

    `:dimension_chain` is not in the default list: several dimensions in
    one go. Click the points to measure between, finish with a double-click
    (or Enter, or a right click), then move the pointer to the side to pull
    one straight row out and click to place it. It makes ordinary
    `dimension` shapes, one per pair of neighbouring points, end to end;
    where the points do not lie in a line their extension lines differ in
    length (`metadata.standoff_b`).

    `:pointer` is the red pointer: while it is armed the user's position is
    drawn as a red dot with a trail and emitted as `etcher:pointer-moved`,
    for a host to relay to everyone else on the board. It draws nothing and
    stores nothing. See "Red pointer" below.

    `:measure` is the laser measure: it reads a Bosch GLM / PLR distance
    meter over Web Bluetooth and writes each reading onto a shape as its
    label. Not offered by default — add it to the list. See "Laser measure"
    below, and `:measure` for the label format.
    """
  )

  attr(:measure, :map,
    default: nil,
    doc: """
    How the `:measure` tool writes a reading by default: `%{unit: :m,
    precision: 3, suffix: true}`. `unit` is `:m` (default — what the meter's
    screen shows), `:cm`, `:mm`, `:in` or `:ft`; `precision` is decimal
    places (defaults: m 3, cm 1, mm 0, in/ft 2); `suffix: false` writes the
    bare number (`1.677` instead of `1.677 m`). Users switch m | cm | mm in
    the tool's strip; their pick is saved with their preferences and wins.
    `history: false` turns off the readings strip (see "Laser measure").
    """
  )

  attr(:image_source, :atom,
    default: :file_picker,
    values: [:file_picker, :custom],
    doc: """
    What the `:image` toolbar tool does when clicked:

    - `:file_picker` (default) — open the OS file picker and insert the
      chosen file as a `data:` URL. Zero host code.
    - `:custom` — emit `etcher:image-insert-requested` (a LiveView hook
      event **and** a bubbling DOM `CustomEvent`) instead of picking a file.
      The host opens its own uploader / media modal, then calls
      `window.Etcher.layerFor(fresco_id).insertImage(href, opts)` with the
      resulting URL. `opts` accepts `at: {x, y}` (image coords, default
      viewport center) and `width`/`height` or `maxSide`.
    """
  )

  attr(:paste_images, :boolean,
    default: true,
    doc: """
    When `true` (default), an image pasted onto the canvas (⌘/Ctrl-V) is
    inserted automatically at the viewport center — no `:image` tool
    required. Pastes into a focused text field (including Etcher's own text
    editor) are left alone. Set `false` to disable paste-to-insert.
    """
  )

  attr(:panel_offset, :map,
    default: nil,
    doc: """
    Optional anchor for the style panel's top-right cluster, in pixels:
    `%{top: 56}`, `%{top: 56, right: 12}`. The minimize chevron sits at
    the anchor and the panel 40px below it, so the pair moves together.

    Use it when the host's own chrome lives in that corner — a details
    minimizer, a close button — and the default `top: 12` collides with
    it. Omitted keys keep their defaults (`top: 12`, `right: 12`).

    Pass `left` instead of `right` to hang the panel from the top-left —
    with `panel_toggle: :nav`, under the viewer's nav row:
    `%{top: 12, left: 12}`.
    """
  )

  attr(:panel_toggle, :atom,
    default: :corner,
    values: [:corner, :nav],
    doc: """
    Where the style panel's minimize chevron lives. `:corner` (default)
    pins it above the panel. `:nav` makes it a button in the Fresco
    viewer's own nav, so the viewer's controls and the panel's are one
    strip — pair it with Fresco's `nav_layout: :row` and a `left` in
    `:panel_offset` so the panel drops from under that row.
    """
  )

  attr(:tooltip_dock, :atom,
    default: :anchor,
    values: [:anchor, :panel],
    doc: """
    Where a shape's hover tooltip appears.

    `:anchor` (default) floats it beside the shape it describes, which is
    what every consumer has had. `:panel` puts it in the style panel
    instead, as a section under the stroke and colour controls: nothing
    of the drawing is ever covered, and the shape's own actions — edit
    the label, comment, delete — sit with the rest of what you can do to
    what is selected. Hovering previews a shape there; clicking one keeps
    it until you click away, which is what makes the actions reachable.

    Docking also changes when the tooltip leaves, because the reasons it
    hurried away no longer apply: it follows the hover and closes when
    the cursor leaves the shape, instead of closing as soon as the cursor
    moves on and after a short dwell.

    And it makes hover itself conditional on annotation mode. The panel
    is only up while Etcher is on, so a viewer who has not turned it on
    gets no tooltip and no hover outline — the shapes are part of the
    picture until someone is working on them.
    """
  )

  attr(:colors, :list,
    default: nil,
    doc: """
    Optional seed for the toolbar's fixed, editable color slots — a list
    of `"#rrggbb"` strings (clamped/backfilled to 5). Supply the signed-in
    user's saved palette here for per-user colors.

    When omitted, the slots seed from `extensions["etcher"]["colors"]`
    (the same JSON the annotations ride in), then the preset palette.

    Edits are reported via the `etcher:colors-changed` event (see below);
    persist them wherever you keep per-user data and feed them back through
    this attr (or the extension) on the next mount.
    """
  )

  attr(:line_params, :map,
    default: nil,
    doc: """
    Optional seed for the global stroke defaults new shapes inherit —
    `%{"width" => number, "opacity" => number, "dash" => "solid" | "dashed"
    | "dotted", "font_size" => number}`. Any missing key falls back to the
    built-in default (`width: 2`, `opacity: 1`, `dash: "solid"`, and labels
    sized by their own box rather than at a pinned size). Supply the
    signed-in user's saved line params here for per-user ink.

    When omitted, the built-in defaults apply (identical to prior behavior).
    Edits made via the Parameters popup with no shape selected are reported
    through the `etcher:line-params-changed` event; persist them per user and
    feed them back through this attr on the next mount. (Per-shape style edits
    keep flowing through `etcher:annotations-changed`.)
    """
  )

  attr(:nav_buttons, :list,
    default: nil,
    doc: """
    Allowlist of Etcher's nav-column buttons (appended to Fresco's
    nav). Atom list: `[:pencil, :visibility, :modes]`.

    `:modes` replaces the pencil with a View / Annotate switch — the
    viewer's two modes side by side, the current one lit, the way Affinity
    switches personas. Only when listed by name. Pair it with Fresco's
    `nav_style: :bar` and the viewer's controls, the switch and the tool bar
    all read as one interface.

    - `nil` (default) — both enabled.
    - `[]` — both hidden. Consumers shipping their own chrome wire
      `handle.toggleMode()` / `handle.toggleVisible()` (or
      `setMode(true|false)` / `setVisible(true|false)`) to their own
      buttons / shortcuts.
    - A subset list — only those buttons render.
    """
  )

  attr(:toolbar, :boolean,
    default: true,
    doc: """
    Whether to render the bottom toolbar (cursor + drawing tools +
    undo/redo + color picker + close). `false` hides it entirely;
    annotation mode still works programmatically — consumers wire
    their own toolbar UI to `handle.selectTool(...)` /
    `handle.selectColor(...)` / `handle.undo()` / `handle.redo()`
    / `handle.setMode(false)` (close).
    """
  )

  attr(:connectors, :any,
    default: false,
    doc: """
    Host policy for connector anchors — the eight points on a shape an
    arrow's end can be tied to. The arrow tool shows a shape's anchors as
    it nears it and snaps its ends to them (dragging an arrow's end does
    too); a tied end follows the shape. There is no user toggle.

      * `false` / `true` (default `false`) — anchors on. (`true` is kept
        for compatibility; both mean the same now.)
      * `:off` — hard off: the surface has no use for anchors at all, and
        arrows are always drawn free.
    """
  )

  attr(:snap, :boolean,
    default: false,
    doc: """
    Host default for drag snapping — dragged shapes magnetizing to
    the edges and centers of their neighbours, with alignment guide
    lines. Off by default: the pull is an acquired taste. The user's
    own toggle (persisted through the prefs mechanism, next to the
    grid and connector toggles) always wins over this default, in
    either direction; ⌘/Ctrl held during a drag bypasses the snap
    even when it is on.
    """
  )

  attr(:loupe, :boolean,
    default: true,
    doc: """
    The placing loupe. While a point is dragged — a handle, or the far
    end of a dimension, line, arrow, rectangle or circle being drawn —
    holding it still for a moment brings up a round magnified view of
    what is under it, above the finger or cursor, with a crosshair on the
    exact spot it will land. It follows the drag until the release. `false`
    turns it off.
    """
  )

  attr(:offline, :string,
    default: nil,
    doc: """
    Keep this board working offline, under this key (one per board, e.g.
    `"board:" <> uuid`). Every save is also kept in the browser (IndexedDB);
    a save the server has not acknowledged is sent again — merged shape by
    shape with what the server has by then — on the next load or reconnect.
    Any reply to `etcher:annotations-changed` counts as stored, except
    `{:reply, %{saved: false}, socket}`: answer that when the write failed.

    With `offline_sw` the page itself is kept too: opened with no
    connection, it starts the board from this device's copy without the
    LiveView. The host marks the element to rebuild with
    `data-offline-root` and, in its disconnected render, where it goes with
    `data-offline-slot`. A page whose disconnected render already holds the
    canvas and this layer needs neither: it is started in place.

    A page started that way reloads once the server answers again, and the
    online load sends what was changed. With a laser meter linked it does
    not (the meter would need pairing again): a bar offers the reload. A
    host that sends the changes itself cancels the `etcher:server-back`
    event (dispatched on `window`, cancelable) and Etcher does neither.
    """
  )

  attr(:offline_protect, :string,
    default: nil,
    doc: """
    A metadata key that protects a shape from an offline delete. When a device
    that was offline deleted a shape whose current server copy has this key
    set (say `"comment_count"`, on a shape with a comment thread), the merge on
    reconnect keeps the shape instead: deleting it would take what other
    people attached to it.
    """
  )

  attr(:offline_sw, :string,
    default: nil,
    doc: """
    URL of the offline service worker (`etcher-offline-sw.js`, which the
    host serves; see `Etcher.offline_worker/0`). Without it, saves are
    still kept and re-sent, but a reload with no connection has no page.
    """
  )

  attr(:offline_scope, :string,
    default: "/",
    doc: """
    The service worker's scope. The worker only answers for the pages and
    files a layer asked it to keep; everything else goes to the network.
    A scope wider than the worker's own directory needs the
    `Service-Worker-Allowed` response header.
    """
  )

  attr(:mode_memory, :string,
    default: nil,
    doc: """
    A name shared by layers that should open in the mode the last one was
    left in: a viewer that shows one picture at a time gives every
    picture's layer the same name, so moving to the next picture stays in
    Annotate. Remembered for the browser tab only: `sessionStorage` key
    `etcher:mode:<name>` holds `"annotate"` while the last layer was left
    in Annotate (a host may read it, e.g. to open its editor before Etcher
    has loaded). A new tab opens in View. `nil` (the default) remembers
    nothing.
    """
  )

  attr(:rest, :global)

  @doc """
  Mounts an Etcher annotation layer onto a named Fresco canvas.

  Renders a hidden `<div phx-hook="EtcherLayer">` that hosts the JS
  engine; the visible UI (pencil nav button + bottom toolbar + SVG
  shapes) is created by the hook on top of the Fresco canvas.
  """
  def layer(assigns) do
    tools_json = Jason.encode!(Enum.map(assigns.tools, &Atom.to_string/1))

    layer_id =
      case assigns.id do
        nil -> "etcher-layer-" <> assigns.fresco_id
        id -> id
      end

    colors_json = if assigns[:colors], do: Jason.encode!(assigns.colors), else: nil

    line_params_json =
      if assigns[:line_params], do: Jason.encode!(assigns.line_params), else: nil

    measure_json = if assigns[:measure], do: Jason.encode!(assigns.measure), else: nil

    panel_offset_json =
      if assigns[:panel_offset], do: Jason.encode!(assigns.panel_offset), else: nil

    assigns =
      assigns
      |> assign(:tools_json, tools_json)
      |> assign(:layer_id, layer_id)
      |> assign(:nav_buttons_csv, nav_buttons_csv(assigns[:nav_buttons]))
      |> assign(:panel_offset_json, panel_offset_json)
      |> assign(:colors_json, colors_json)
      |> assign(:line_params_json, line_params_json)
      |> assign(:measure_json, measure_json)

    ~H"""
    <div
      id={@layer_id}
      phx-hook="EtcherLayer"
      data-fresco-id={@fresco_id}
      data-tools={@tools_json}
      data-nav-buttons={@nav_buttons_csv}
      data-toolbar={@toolbar == false && "false"}
      data-connectors={connectors_data(@connectors)}
      data-snap={@snap == true && "true"}
      data-loupe={@loupe == false && "false"}
      data-mode-memory={@mode_memory}
      data-offline-key={@offline}
      data-offline-sw={@offline && @offline_sw}
      data-offline-protect={@offline && @offline_protect}
      data-offline-scope={@offline && @offline_sw && @offline_scope}
      data-image-source={@image_source == :custom && "custom"}
      data-paste-images={@paste_images == false && "false"}
      data-colors={@colors_json}
      data-line-params={@line_params_json}
      data-measure={@measure_json}
      data-panel-offset={@panel_offset_json}
      data-panel-toggle={@panel_toggle == :nav && "nav"}
      data-tooltip-dock={@tooltip_dock == :panel && "panel"}
      class="hidden"
      aria-hidden="true"
      {@rest}
    >
    </div>
    """
  end

  # Allowlist encoding:
  #   nil  → omit attr (JS treats as "all enabled" — back-compat default)
  #   []   → "none" sentinel (JS seeds an empty Set → every button hidden)
  #   list → CSV of atom names (JS splits + intersects)
  # The three-valued connectors policy → data attribute. `nil` (absent)
  # keeps the JS's soft resolution (pref > "true" > off); "off" is the hard
  # form `_connectorsHardOff` reads.
  defp connectors_data(true), do: "true"
  defp connectors_data(:off), do: "off"
  defp connectors_data(_), do: nil

  defp nav_buttons_csv(nil), do: nil
  defp nav_buttons_csv([]), do: "none"

  defp nav_buttons_csv(list) when is_list(list),
    do: list |> Enum.map(&Atom.to_string/1) |> Enum.join(",")
end
