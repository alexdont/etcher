# Changelog

All notable changes to **Etcher** are documented here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.33.1] — 2026-12-27

### Changed

- **Elixir's built-in `JSON` instead of Jason.** The layer encodes its tool, colour, line, measure and panel
  settings with `JSON` (Elixir 1.18+, already this package's floor), and `jason` is no
  longer a dependency.

## [0.33.0] — 2026-12-19

### Added

- **`Etcher.offline.seed(key, shapes)`**: a host that downloads drawings for
  offline use (a media folder made available offline) stores the server's
  shapes under the layer's offline key, so the drawing opens offline with
  them. Never over changes this device has not sent, nor under a layer open
  on the key; resolves `true` when stored.
- **`Etcher.offline.mount(root, {annotate})` / `unmount(root)`**: a host
  that draws with no server behind the page (core's offline field view)
  inserts a drawing's markup and starts it with this device's shapes, in
  Annotate when asked; `unmount` stops it before the next one.
  **`Etcher.offline.sync(key, {fetch, save})`** sends one drawing's changes
  with no LiveView and no reload, merged three ways with the server's
  current shapes; edits made while it runs stay unsent.
  **`Etcher.offline.dirtyKeys()`** lists the drawings with unsent changes.
- **`<Etcher.layer mode_memory="name">`**: layers sharing the name open in
  the mode the last one was left in, for the browser tab — a viewer's
  next/previous picture stays in Annotate. Kept in `sessionStorage` under
  `etcher:mode:<name>` (`"annotate"`), which a host may read before Etcher
  has loaded. A layer going away does not count as leaving Annotate; a new
  tab opens in View.
- **A strip of the laser meter's readings** along the bottom of the canvas,
  the way Bosch's own app keeps them: every reading, the newest on the right
  beside "Show all", so a
  value can go onto a line long after it was taken, or onto several lines.
  Select a line and click a reading, click a reading and then a line (or its
  label), or drag a reading onto a line. A reading some label uses has a
  check mark (labels keep the ids of their readings in
  `metadata.readings`; typing over the label drops them). "Show all" lists
  every reading with the time it was taken, to use, remove or clear. Kept
  on the device in `localStorage`, per drawing, up to 200. On by default
  with the `:measure` tool; `measure={%{history: false}}` turns it off. The
  tool bar stands on top of the strip while it is shown.
- **The laser meter reconnects by itself.** A meter that drops (it sleeps
  after a minute or two, or walks out of range) is tried again without the
  picker for ten minutes, with a growing wait; the button blinks meanwhile
  and the tool bar says "Laser meter reconnected" when it is back. Only a
  disconnect the user asked for, or ten minutes without it, turns it off.
  The driver's state has a new value, `"reconnecting"`
  (`Etcher.laser.state()`). Moving to another picture meanwhile is fine:
  the layer in use says when it is back, and its readings land there.
- **A meter used before comes back after a page load** without the picker,
  where the browser remembers the grant (`navigator.bluetooth.getDevices`;
  behind a flag in Chrome until it ships). `Etcher.laser.restore()`; a layer
  offering `:measure` calls it when it starts.
- **`etcher:server-back`** — dispatched on `window`, cancelable, when a page
  started offline finds the server again. Cancel it to send the changes
  yourself instead of the reload.

### Changed

- **Back online with a laser meter linked, an offline page no longer reloads
  by itself** — the reload would drop the meter mid-job. A bar says the
  connection is back and offers "Reload now". Without a meter it reloads as
  before.

### Fixed

- **A reading tapped in the strip goes on the line just drawn.** Drawing a
  line opens its label editor, and pressing a reading closed that editor
  (and the line's selection) before the click arrived, so the reading was
  only picked, waiting for a second tap on the line. The editor now tells
  the strip which line it was typing on, and that line takes the reading.

- **Photos keep their full resolution through a lost connection.** In offline
  mode (`offline` set), a photo's original file is now kept on the device
  (IndexedDB, a new `files` store) from the moment it is added, and uploaded
  when an uploader can take it: at once, after a reload, on reconnecting, or
  on a retry every 30 s. The board shows and saves the small preview until
  then. Before, the original lived only in the page's memory: a reload in
  the first moments, a connection dropped mid-upload, or a photo taken with
  no connection left the board with only the 1600 px preview. A failed upload
  now keeps the file for later instead of embedding megabytes of data URL in
  the board. Without offline mode nothing changes.
- **A page opened offline accepts photos.** It had no uploader, so a photo was
  embedded whole; it now waits on the device like any other.
- **A selected shape's turn knob can be grabbed again.** The tooltip (the
  shape's name and delete button) opened above the box, right on the knob
  that stands above it, so a rectangle, text box or photo could not be turned
  with the mouse. The tooltip now sits above the knob.
- **The device's storage is asked to persist** (`navigator.storage.persist()`)
  once a photo is kept, so the browser does not clear it under storage
  pressure.
- `Etcher.offline.pending()` counts photos still waiting, so the logout
  question covers them.

## [0.32.0] — 2026-12-08

### Added

- **Cohesive multi-measurement chains.** A row of joined dimensions now
  hovers, clicks, drags, box-selects, Shift-clicks, right-clicks (including
  lock/unlock), duplicates, deletes, and restyles as one cohesive piece.
  Selected on its own, a chain replaces the group transform frame with one
  draggable measure-point handle at each unique measured foot (mixed
  selections with other shapes keep the group transform frame).
- **Live multi-measurement preview.** While picking points and pulling out a
  `:dimension_chain`, the canvas now renders the real shafts, V-arrowheads,
  and extension lines with overshoot in the active stroke style (with a soft
  preview for the tentative hover segment), replacing the clicked-point dots
  and dotted rubber-band line.
- **Sticky Shift axis locking on measurement handles and drafts.** Holding
  Shift while dragging a measure-point handle locks movement horizontally or
  vertically from the immutable pickup point (staying locked across
  perpendicular cursor travel until returning near the pickup centerline) and
  responds immediately on Shift press/release.
- **Sibling dot height/column magnetization.** Dragging a measure-point
  handle snaps within 10 screen px to the perpendicular level of any other
  measured point in the same measurement or row, showing an alignment guide
  across all lined-up points (including along the free axis while Shift is
  held).
- **Same-tool editing for extended legs and chain points.** With
  `:dimension` or `:dimension_chain` armed, you can directly grab and adjust
  extended legs and measure-point handles without switching back to the
  cursor tool.
- **Row-of-dimensions authoring ergonomics:**
  - `Backspace` pops the last clicked point (or steps back from pulling to
    picking) instead of cancelling the whole chain.
  - `Shift+Tab` steps backward through segment values while typing a newly
    placed chain.
  - Pulling a 2-point diagonal chain outside its bounding box projects a
    horizontal or vertical measurement (pulling inside stays slanted).
  - Placing a multi-measurement emits a single change event and records a
    single undo/redo step (`bulk_create`) for the whole row.
  - Pulling a chain inline with an existing row shows the alignment snap
    guide; dragging an extension leg shows the placing loupe; dragging a
    value while its editor is open shows alignment and midpoint guides.

### Changed

- **Vertical "under" measurement labels now face the main measure line.**
  When a vertical (or near-vertical) measurement has `title_follow: "line"`
  and `title_place: "below"`, the label flips 180° (to +90° on screen) so its
  baseline faces inward toward the line — matching `"above"` — and closes its
  baseline gap toward the line. Horizontal and diagonal `"below"` labels stay
  unflipped so they never read upside down.
- **Freshly placed chain styling.** Changing colour, thickness, opacity,
  dash, font size, label colour/background, or value position while typing
  into a newly placed multi-measurement applies to every segment in the row
  and saves as the tool's default.

### Fixed

- Removed zero-length extension-line dots and suppressed arrow inset on
  zero-standoff ends.
- Two-click dimension placement now runs point snapping, row-chaining, and
  Shift axis locking, and Shift-locking from an extension line preserves
  row-chaining.
- Hand-made joined rows now move together on end-handle drags, and each
  placed chain segment clones its own style object.
- `:dimension_chain` is wired into per-tool style memory (sharing
  `:dimension`'s style), draft restyling, and cursor badges; clicking away or
  blurring clears pending chain label queues.
- Recolouring a selected cohesive chain repaints its measure-point handles
  immediately; changing value position or thickness while a measurement label
  is focused keeps its corner handles aligned; changing value position
  mid-draft updates the active chain preview's style.

## [0.31.0] — 2026-12-05

### Added

- **A row-of-dimensions tool (`:dimension_chain`), for several
  measurements in one go.** Click the points to measure between, one after
  another; finish with a second click on the last point (a double-click),
  Enter or a right click; then move the pointer to the side, and one
  straight row follows it out, an extension line running to it from every
  point; a click (or Enter) places it. The row is level or upright (out to
  the side of the points gives an upright row, above or below them a level
  one); points lying along a slant get a row along it. It makes one ordinary
  `dimension` per pair of neighbouring points, end to end. Their values are
  then typed one after another: Enter or Tab moves to the next, Escape
  stops. A point clicked near an existing measurement's measured point lands
  on it, Shift squares a point to the one before, a row pulled near an
  existing row falls into line with it, and Escape cancels before placing.
  Not in the default `tools`; a host lists it to offer it.
- **A measurement's two extension lines can differ in length:**
  `metadata.standoff_b` is the standoff at `b` on its own, `standoff` then
  being the one at `a`. That is what the row tool writes where its points do
  not lie in a line. Absent, both ends stand off by `standoff` as before, so
  stored measurements read the same. `Etcher.Raster` draws it. The point of
  such a measurement, dragged, moves on its own: the line stays where it is.
- **An extension line can be dragged**: it moves sideways along its
  measurement's line, taking the measured point with it, so the measurement
  grows or shrinks from that end. (A press on an extension line used to
  move the whole measurement; the line itself still does.)
- **Measurements that meet end to end on one line are joined there**, as in
  a string of dimensions: dragging the extension line or the point where
  two meet moves it for both, and pulling one out by its value takes the
  whole row. This is read off where they are, so it holds for a row made
  by hand as much as for one from the row tool. Each measurement that moved
  along is its own undo step.

## [0.30.0] — 2026-12-04

### Added

- **A measurement's value takes the middle of its line** when slid to
  within 10 screen px of it; a tick marks the middle while the value is
  dragged.
- **Clicking away from a focused label only lets go of it.** With a
  drawing tool in hand, the click that put down a label left in focus (a
  measurement's value just dragged, say) also started a new shape; it is
  now held like the click that deselects a shape, and draws only if it
  becomes a drag.
- **A measurement's number in focus keeps the line's settings.** Clicking
  or typing the value of a measurement used to empty the style panel down
  to "Pos"; thickness, dash and opacity now stay and act on the
  measurement, as they do when its line is clicked.
  And the line, arrow and dimension tools and the laser measure no longer
  offer a fill button: what they draw has nothing to fill.
- **Measurements line up into strings, as on a plan.** A dimension line
  dragged to within 10 screen px of the line of another measurement running
  the same way is pulled exactly into line with it, a guide showing what it
  lined up with. A measured point drawn or dragged to within the same reach
  of another measurement's measured point lands on it, so the two share
  that point and, stood off, an extension line. With the dimension tool, a
  press on an existing measurement's measured point starts the next one
  there instead of grabbing the first, also when that measurement is still
  selected and the press lands on its end handle (with the dimension tool,
  end handles no longer drag; the cursor adjusts them). A ring marks the
  point a measurement being drawn has taken hold of, and with the dimension
  tool in hand the same ring shows under the pointer before the press,
  wherever a press would take hold.
  The arrow tips of a stood-off measurement take hold as well: one begun
  (or ended) there and drawn along the row is held to the row and born
  stood off by the same amount, so it carries the string on and shares the
  neighbour's extension line; drawn away from the row it is a plain
  measurement from that tip.
  Anywhere along an extension line takes hold too: a measurement begun
  there shares that extension line and stands off as far as that spot is
  from the measured point, a second row inside the first.
- **A measurement's line can stand off from what it measures**, as a
  dimension does on a plan. Dragging the value along its line slides it as
  before; dragging it across the line takes the line, its arrows and the
  value with it, while the measured points stay put, and two extension
  lines run from them to just past the line. Dragged back near them, the
  line drops onto its points again. `geometry.a` / `b` remain the ends of
  the drawn line; `metadata.standoff` (image px, positive to the right of
  a -> b) says how far it stands from the measured points. A shape without
  it is drawn exactly as it was. Selected, a stood-off measurement is held
  by its measured points (the feet of the extension lines), and dragging
  one re-places that point while the line keeps its distance.
  The extension lines take the measurement's own thickness, opacity, dash
  and colour.
  Its box (what a marquee selects by, the group box, the transform frame)
  reaches down the extension lines to the measured points.
  Resized with the selection frame, the measured points scale with the
  line, so the extension lines lengthen, shorten or change side with it.
  The arrows stop on the extension lines, the value stays between them,
  and the extension lines select and drag the measurement like its line.
  `Etcher.Raster` draws the extension lines too. An arrow's label still
  only slides.
- **A measurement's value can be set clear of its line and turned with it.**
  With a measurement selected (or the dimension tool in hand, for the next
  one) the style panel has a "Pos" button: on the line as before, above
  it, or under it; and upright as before, or running along the line. Off the
  line, the line is drawn whole and the words sit at the line's side of
  their box, so a row of digits is not held off by room left for tails.
  Kept on the shape as `style.title_place`
  (`"above"` / `"below"`) and `style.title_follow` (`"line"`); a shape
  without them is drawn exactly as it was. `Etcher.Raster` places the value
  above or below too, but always draws it upright.

### Changed

- **Under the cursor with nothing selected, the style panel is not shown.**
  The cursor draws nothing, so there was nothing for the colours and
  settings to act on. Clicking a shape, or picking any drawing tool, brings
  the panel back. The grabber keeps the panel, as before.
- **A hovered or selected shape is marked by a thin blue line along its own
  lines,** the way Affinity marks one: down the middle of a stroke, round the
  edge of a rectangle. It is a separate element drawn over the shape and
  under its handle dots, so it tints nothing (the glow it replaces was a
  filter on the shape). A picture or a video gets a thin blue box; text keeps
  its own frame. Box-selected shapes each get their line, inside the group's
  frame.
- **A multi-corner line selected on its own has no frame around it:** it is
  moved by the dot on each corner, like a two-point line. Marker strokes and
  drawn curves keep the frame, and so does any group.
- **The box that previews a box selection is the selection blue,** the same
  line as the frame it becomes on release. It was a white dashed border
  between two dark hairlines.
- **Handle dots are blue, not the shape's colour.** A red line's red dots
  read as part of the drawing. Point text keeps its black handles and a text
  box its text-coloured ones. The dots are filled white at rest, under the
  pointer and while dragged; the tint they took on hover, and the shading on
  a freehand path's corner anchors, are gone.
- **Handle dots are smaller at rest** (3.5px radius, was 5, with a thinner
  ring) and grow further under the pointer, to about the size they grew to
  before. They covered the ends of the thin lines they belong to.
- **The line tool draws like a pen.** After the first click every further
  click sets a corner and the line carries on from it, instead of the second
  click ending it. A right click, Enter, Escape or a second click on the
  corner just set ends the line. Press-drag-release still draws one straight
  line in a single gesture. A line of two corners is saved as the `line` it
  always was; one with more is saved as a `freehand` of corner nodes, unfilled
  and in the line tool's style, so no new geometry is introduced.
- **Multi-corner lines and freehand strokes have round ends and corners**
  on the canvas, as baked images already drew them.
- **Lines have round ends,** like marker strokes and the arrow's shaft.
  They were cut square. `Etcher.Raster` bakes them the same way, and the
  SVG it writes now rounds the ends of every stroke it draws as a polyline.
- **No blue glow around a shape on hover or selection.** A selected shape
  is told by its handles and name tag, a group by its frame. The glow was
  built from the shape's own pixels and did not stay outside a translucent
  one: a line at 25% opacity went blue when clicked, so its real colour
  could not be judged while it was selected. The rings that stood in for
  the glow around images and hatched shapes are not shown either. The
  brief flash of `revealShape(uuid, { pulse: true })` is unchanged.
- **The colour picker closes once a colour is chosen.** Clicking one of the
  preset colours in it sets the slot and closes it, and so does letting go
  of the colour ring. It used to stay open over the drawing until a click
  somewhere else. The lightness slider under the ring leaves it open, so a
  colour can be made lighter or darker first and the ring then turned to
  finish.

### Fixed

- **A shape's dots follow it on every move.** Box-select one shape, move it,
  then move it again: the second move left its dots where the drag started.
  After the first move the shape is both selected and showing its dots, and
  the group move it then went through did not carry them.
- **The selection frame keeps the angle it was turned to.** Turning a group
  (or a single stroke) with the knob used to leave the frame upright again on
  release, a new and bigger box around shapes that had not changed. It now
  stays turned, tight around the shapes, through further turns, scaling,
  moving and reselecting the same shapes; undoing the turn puts it upright
  again. A turned frame scales evenly only (Shift's per-axis scaling would
  shear shapes that are not square to it).
- **On touch, the dots on a freehand path or a multi-corner line are easy to
  take again.** Each corner carries two hidden curve dots, and their grab
  zones were left live and unplaced, all on one spot; sizing zones against
  their nearest neighbour then shrank every zone on the path to the 8px
  minimum. Hidden dots now hide their zones and are left out of the sizing,
  so a corner gets the full 22px zone. On a touch screen the dots also rest
  larger (about 13px across) and swell while held.
- **The opacity slider in the style panel can be dragged with a drawing
  tool armed.** Its pop-up closed at the first move of the slider, and the
  same went for the other pop-ups under the panel's buttons (line type,
  fill, corners) on their first change. Saving the tool's style re-applied
  the panel's size, which closed any open pop-up; it now closes only when
  the size changes.

## [0.29.4] — 2026-12-02

### Changed

- **The Fresco requirement is open to the end of 0.x** (`>= 0.17.0 and
  < 1.0.0`, with the older lines still named). Until now every Fresco minor
  needed a release of Etcher that named it before a host could install it.
  Fresco keeps its 0.x releases additive, so a new one now reaches a host
  through `mix deps.update fresco` alone; a breaking Fresco would be 1.0.0,
  which this does not admit. Nothing else in Etcher changes.

## [0.29.3] — 2026-11-28

### Fixed

- **Etcher's stylesheet and the SortableJS `<script>` now carry the page's
  nonce** (#2). Under a nonce-based `style-src` the browser dropped the
  stylesheet, and Etcher lost all its rules. The nonce comes from a nonced
  `<style>` on the page (for the stylesheet), else the `<script>` that
  loaded the bundle, else any nonced element, or from
  `window.Etcher.styleNonce` / `.scriptNonce`.

### Docs

- A "Content-Security-Policy" section in the README, including how to keep
  the Customise dialog from requesting SortableJS from jsDelivr.

## [0.29.2] — 2026-11-23

### Added

- **Offline zoom.** A kept page keeps every rung of its picture's zoom ladder
  (Tessera's `data-sources`), not only the one on screen, so zooming in with
  no connection reaches the sharpest one. A deep-zoom picture's tiles
  (`<name>_files/…` beside its `.dzi`) are kept as they load online — too
  many to fetch up front — and served offline.

### Fixed

- **A photo added offline reaches the server.** A picture added with no
  connection is kept inside its shape; synced that way a phone photo made
  the board one message of a dozen megabytes, which the connection dropped,
  so the sync never landed. On reconnect each such picture now goes through
  the host's uploader first (`setImageUploader`), and the board is sent with
  the stored URL. With no uploader it stays embedded, as before.
- "Synced N changes made offline." is said once the server has confirmed the
  save ("Syncing…" until then), and a save that fails says the changes are
  still kept on this device.

## [0.29.1] — 2026-11-19

### Added

- **Forgetting offline copies.** `Etcher.offline.forget()` removes everything
  offline mode keeps on the device — the service worker's stored pages and
  files, the browser database and the worker's registration;
  `Etcher.offline.pending()` counts the boards / files holding changes no
  server has confirmed; `Etcher.offline.beforeLogout()` asks before deleting
  such changes and then forgets everything (resolves `false` when the person
  cancels). phoenix_kit calls it when someone logs out.

### Fixed

- A page Etcher is loaded on no longer creates the offline database just by
  checking whether this device keeps a copy of it, so a wiped device stays
  wiped.

## [0.29.0] — 2026-11-19

### Added

- **Offline mode starts a canvas in place.** A page whose first render
  already holds the canvas and its layer (phoenix_kit's media viewer renders
  the open file) is started offline on that markup, with this device's
  shapes put in, instead of needing a rebuilt copy. Tessera's zoom layer is
  started with it. A `display: contents` slot keeps its layout when a copy is
  put in it.
- **`offline_protect`** on `Etcher.layer`: a metadata key (say
  `"comment_count"`) that protects a shape from an offline delete. When a
  device that was offline deleted a shape whose server copy has the key set,
  the merge keeps the shape.

### Fixed

- A page that needs no rebuilt copy is still recorded as kept, so it opens
  offline.

## [0.28.0] — 2026-11-18

### Added

- **Offline mode.** `offline="<key>"` on `Etcher.layer` (one key per board)
  keeps every save in the browser (IndexedDB) as well. A save the server has
  not acknowledged is sent again on the next load or reconnect, merged shape
  by shape with what the server has by then: this device's change wins on
  the same shape, and a shape deleted here but changed on the server is
  kept. Any reply counts as stored except `{:reply, %{saved: false}, socket}`,
  which a host answers when its write failed.
- With `offline_sw` the page itself works offline: the service worker in
  `priv/static/etcher-offline-sw.js` (`Etcher.offline_worker/0`, served by
  the host) keeps the page and the files it loaded, stored together from one
  load, and the board says "Ready to use offline." when they are. Opened with
  no connection, the board is rebuilt from this device's copy without the
  LiveView, in the View / Annotate mode it was left in, and the page reloads
  to sync once the server answers ("Synced N changes made offline."). The
  host marks the part of the page to rebuild with `data-offline-root`, the
  place for it in its disconnected render with `data-offline-slot`, and
  anything that is live news (presence) with `data-offline-hide`. The
  rebuild needs Fresco 0.17, which keeps the server-rendered canvas element.

### Changed

- The fresco requirement admits 0.17.

## [0.27.0] — 2026-11-16

### Added

- **Placing loupe.** Drag a point — a shape's handle, or the far end of a
  dimension, line, arrow, rectangle or circle being drawn — and hold it still
  for a moment: a round 3× magnified view of what is under it comes up above
  the finger or cursor, with a crosshair on the exact spot the point will land.
  It follows the drag and goes away on release. On by default; `loupe={false}`
  on `Etcher.layer` turns it off.

## [0.26.0] — 2026-11-12

### Added

- **Laser measure (`:measure`, opt-in).** Connect a Bosch GLM / PLR laser
  distance meter over Web Bluetooth and its readings land on the drawing as
  labels. The tool's button is the connection — dimmed until a meter is
  connected, a click opens the device picker, then its Bluetooth mark turns
  blue (amber on low battery). Armed, drag a
  dimension or click a shape: it pulses until a reading arrives, from the
  meter's own button, Enter, or **Measure** in the strip at the top. A
  rectangle takes width then height (`0.600 × 0.900 m`), a circle gets `Ø`, a
  text becomes the number; a reading with nothing waiting is held and goes to
  the next shape. One undo step, saved like a typed label, exact value kept as
  `metadata.measured_m`.
- **m | cm | mm switch** in the measure strip. Metres by default, as the
  meter's screen shows them; the user's pick is saved with their preferences.
  Switching rewrites the labels the meter wrote (those not typed over since)
  from their exact values, as one undo step. The new `measure` attr sets the
  host's default (`unit`, `precision`, `suffix`). Device errors show a message
  and write nothing. Not in the default `tools`; a board without it never
  touches Bluetooth.
- **`layer.setLabel(uuid, text)`** sets a shape's label the way typing one
  does. Also `connectLaser()`, `measure()`, `laserState()` and
  `measureInto(uuid)`, and an `etcher:measurement` DOM event per reading.
- **`window.Etcher.laser`**, the meter driver on its own (frames, CRC,
  decoding, connect), and `window.Etcher.laserDebug` to log every frame.

### Fixed

- **A line's or an arrow's rotate knob sits by the line.** It was placed above
  the top of the shape's bounding box, which on a diagonal is far off in the
  empty corner; it now stands just off the middle of the line, on the side
  facing up.
- **A dimension has no rotate knob.** It measures between two points; moving
  an end is how its angle changes.

### Browser support

Web Bluetooth only: Chrome / Edge on desktop and Android, on https (or
localhost). Safari, Firefox and iOS browsers show the button as unavailable.
Chrome needs one click per page load to reconnect.

## [0.25.0] — 2026-11-11

Admits Fresco 0.16. The shapes in "Export as PDF" need it (Fresco's export
layers), and the View / Annotate switch is drawn to match Fresco's
`nav_style: :bar`; with an older Fresco the rest works and those two quietly
do without.

### Added

- **Each shape tool remembers its own style.** The rectangle, circle,
  polygon, freehand, callout, text, text box, dimension, arrow and line each
  keep their own colour, thickness, opacity, dash, fill and font size: a thin
  red arrow and a thick blue rectangle stay that way when you switch between
  them, and a tool picked for the first time starts from the board's base
  style instead of the last tool's. Kept in the `tool_styles` preference, so
  it follows the user from board to board. The marker and highlighter keep
  the memory they already had.
- **A View / Annotate switch** (`nav_buttons: [:modes]`). The viewer's two
  modes side by side in its nav, the current one lit — the way Affinity
  switches personas — instead of the single pencil toggle. Only when listed
  by name; a host without an allowlist keeps the pencil. With Fresco's
  `nav_style: :bar` the viewer's controls, the switch and the tool bar read
  as one interface. The two buttons are drawn as one segmented control —
  joined, with a divider on each side — so they read as a single switch
  and not as two more tools in the row.
- **Shapes in the PDF export.** With Fresco's export layers
  (`handle.addExportLayer`), "Export as PDF" now carries the drawing: every
  shape, note, text and picture of the board — the whole board, not just the
  part on screen — drawn over the pictures. The copy is made in image px with
  each shape's computed style written in, and its hatch patterns and masks
  taken along; the screen is redrawn exactly as it was. Hidden annotations
  stay out. `Etcher.layerFor(id).isReady()` says when a layer has drawn its
  board, for a host that exports one it mounted for the purpose.
- **A right-click menu.** While annotating, right-clicking a shape selects
  it and offers Duplicate, Delete and the four layer moves (Bring to front,
  Bring forward, Send backward, Send to back), each with its shortcut;
  right-clicking empty board offers Paste, Select all, Undo and Redo. Each
  item does exactly what its button or shortcut does. Outside annotation
  mode, over Etcher's own controls and in a text field the browser keeps its
  own menu. Also on a shape: Cut and Copy (through the clipboard, exactly
  as the shortcuts). On empty board: "Insert image…" (where the image tool
  is offered), placing the picture where the menu was opened, and the
  view's own controls — Reset view, the background dots and, where the
  viewer can export, Export as PDF. "Add text here" (where the text tool is
  offered) starts a point text at the click, typing.
- **Lock.** "Lock" in a shape's right-click menu (the whole selection when
  the shape is in it) keeps it from being selected, moved, edited or erased;
  right-clicking a locked shape offers "Unlock". Stored in the shape's
  `metadata.locked`, so it saves and reaches peers like any edit, and it is
  undoable. A host's own lock (`readonly`) is kept apart from it and is not
  the user's to lift; `data-locked` on the element marks the user's.
- **The tool bar can be moved.** A grip at its left end drags it anywhere on
  the board when it covers what you are marking up; double-click the grip
  (or Home, with the grip focused) puts it back, and the arrow keys move it.
  The place is kept in the `toolbar_offset` preference and pulled back on
  screen when the board is smaller. The action bar and the style button
  above and beside it go with it.

### Changed

- **Inserting an image is on the toolbar by default.** The image tool is in
  the default `tools` and on the bar (after Text) instead of behind `⋯`. It
  needs no host code — the default `image_source: :file_picker` opens the
  OS file picker — and a host that does not want it leaves `:image` out of
  `tools`. A bar someone has already customised keeps its own tools.

### Fixed

- **An abandoned new text no longer stays on the board.** Escape out of a
  text just placed (or Enter with nothing typed) removed it from the screen
  but never told the host, which kept an empty, invisible text that came
  back on reload.

## [0.24.0] — 2026-10-30

### Changed

- **A pasted, dropped or inserted image comes in at a usable size.** It was
  drawn at its own size, shrunk to at most 800 canvas units and never
  enlarged — a fixed number that means nothing on a large canvas: on a
  12 000-wide board at its default zoom a screenshot was about ninety
  screen pixels across, and every paste had to be scaled up by hand
  before it could be used. It is now drawn as large as fits in **half of
  what the person can see right now**, each way, in its own proportions.
  A small picture is scaled up to that, a large one down, so it looks
  about as big on screen whatever the zoom; zoomed out past the edge of
  the canvas it is limited to half of the canvas. This covers a paste, a
  file dropped on the canvas, a picture picked in the image tool and
  `insertImage` without a size. `insertImage(href, { maxSide })` keeps its
  meaning — cap the longest side in canvas units, never enlarge — and an
  explicit `width`/`height` is still used as given. Where nothing can be
  measured yet (no viewport) the old 800-unit cap is the fallback.

## [0.23.0] — 2026-10-22

### Added

- **A selection frame that scales and turns.** A box-selected or
  Shift-clicked group — and a single marker, highlighter or freehand
  stroke, whose own handles are its pen anchors — gets a frame with a
  dot on each corner and a knob above it. A corner scales everything
  evenly about the opposite corner (Shift frees each axis): points,
  boxes, text size, stroke width, text box corners and labels alike. The
  knob turns everything about the frame's middle (Shift steps 15°),
  boxes turning on their own middles as they swing round. A press
  anywhere inside the frame moves the lot. Each change is one undo step
  per shape, as the group move already was. A hand-drawn stroke's old
  rotation knob is folded into the frame's.
- **A live sample beside the thickness and size controls.** Dragging the
  thickness slider, typing a weight or stepping the label size brings up
  a bubble beside the panel, its arrow on the control, with a stroke at
  that weight — in the colour, opacity and dash it will draw with — or
  letters at that size, both as big as the canvas will draw them at the
  current zoom ("shown smaller" past what the bubble holds, "tiny at this
  zoom" under 9 px). It stays up while the thumb is held and goes a
  moment after, or at once on a press outside the panel.

### Changed

- **A text box works like point text while it is typed into.** A freshly
  drawn box is selected from the first keystroke; its corners, sides,
  rotation knob and dashed outline resize, turn and move it without
  ending the edit, the editor riding along and the caret coming back
  where it was. Its scale dot grows the words being typed with the box,
  frame by frame, instead of on release. Before, the first press on a
  handle or the outline closed the editor, and a new box had no handles
  until Enter.
- **Double-clicking a text puts the caret where the double-click
  landed**, on point text, text boxes, labels and callouts alike, rather
  than at the start of the words.
- **Ink past the picture's edges is framed with it where the host asks**
  (Fresco 0.15's `pan_centre: :bounds`): the pan bounds are the picture
  and the ink as drawn, stroke width included, so a flat copy of the
  drawing and the live layer frame it the same. Other hosts keep the
  bounds mirrored about the picture, as before.

### Fixed

- **A drag by a text's outline no longer deselects it** on the click
  that ends the drag.

Allows Fresco 0.15.

## [0.22.0] — 2026-10-15

### Changed

- **The text tool makes point text, the way Affinity's Artistic Text
  works.** A click starts text at the default label size, the first line
  centred on the click (never smaller than 12 px on screen); a drag sets
  the size from the drag's height. Lines are the author's — Shift+Enter
  breaks one — and nothing ever wraps them; spaces are kept; the box is
  always exactly the text, from the top of its tallest letters to the
  bottom of its descenders with an even pad all round, so a background
  holds every letter. The text stays selected while it is typed into,
  with its handles up — black, whatever the text's colour; the corner dots
  always, a side's grabber when the cursor comes near that side — and its
  box a thin black dash, selected or typed into, as Affinity draws it. Every handle scales it evenly: a
  corner about the opposite corner, an edge about the middle of the
  opposite edge. Shift frees it (a corner scales each way on its own, an
  edge stretches one axis). Pressing a handle mid-sentence does not end
  the edit. The dashed outline is a grip while typing: drag it (the grab hand
  shows over it) and the text moves, the caret coming back
  where it was. Double-clicking a text opens it with the caret at its
  start, not the text selected, so a keystroke adds instead of replacing. While typing, what shows is the text itself,
  re-rendered on every keystroke under an invisible caret layer, so Enter
  or a click away leaves it exactly as it was. The stretch is stored as
  `style.scale_x` / `style.scale_y` next to `style.font_size`, and
  `style.point` marks the shape. Text from before becomes point text when
  it is picked up, looking the same — its showing lines become its lines.
  Previously the editor never wrapped but the committed text wrapped at a
  box set by the click (so a typed line folded on Enter), the editor grew
  from its middle while the result grew down, and plain text had no
  handles while being typed into. The text box tool is unchanged.
- **Shape labels and callouts work the same way.** A label on a
  rectangle, circle, polygon, arrow, dimension or line, and a callout's
  words, are point text too: typed in place (the words on screen are the
  label, keystroke by keystroke), never wrapped, the box exactly the text.
  Clicked, a label shows the thin black dash with black corner dots and
  side grabbers that come up as the cursor nears; corners and sides scale
  it, Shift stretches, all of it while typing. Double-click puts the caret
  at the start; the dashed outline is a grip while typing. A label still
  goes where labels go — dragged anywhere, aligned in its shape, or riding
  its line (a dimension's or arrow's label keeps its place on the shaft
  and only changes size) — and a callout's anchor stays put while its
  words scale. Scaling updates the panel's Label size as it goes. A
  label's stretch is `style.title_scale_x` / `title_scale_y` and
  `style.title_point` marks it; a callout uses `style.point`, `scale_x`,
  `scale_y` like text. Older labels and callouts convert when picked up,
  looking the same. A point label's and callout's dots always show — the
  label-dots switch now only governs older ones.
- **Text box corners: four types and a size, and the words stay inside.**
  New text boxes have sharp corners. The panel offers Affinity's corner
  types — rounded, straight (cut across), concave (scooped in), notched
  (a square bitten out) — and a Corners slider for how far they reach.
  The reach is stored in canvas units (`style.corner`,
  `style.corner_size`), so enlarging the box no longer enlarges its
  corners; before, the plate's corners were 18% of the box's height and
  ballooned as it grew. The words are padded in as far as the corners
  need (exactly enough for each type, plus a little air), while typing as
  well as after. With the text box tool armed and nothing selected the
  controls set what new boxes get, and tuning a freshly drawn box carries
  over to the next. The box is drawn by a frame path (the rect stays the
  hit area). Text boxes made before this show sharp corners. Picking a
  type on a sharp box gives it a small reach (12) so the pick shows.
  Sharp is a button of its own, first in the row, lit whenever a box
  has no corners; picking it sets the reach to none.
- **Text boxes have side grabbers, and double-click puts the caret at the
  start.** Each side of a selected text box has a grabber, like a
  rectangle's, that comes up as the cursor nears and moves just that wall
  (the text re-wraps). Double-clicking a text box opens it with the caret
  at its start instead of all its text selected, so arrows or a click
  move the caret and typing adds rather than replaces.
- **Callouts get the same corners.** A callout's background was a rounded
  plate whose curve never met its underline. It is now a frame with the
  text box's corner types and Corners slider — sharp by default, so the
  plate sits square on the underline — padded in as the corners need,
  with its own remembered default (the controls show with the callout
  tool armed). Callouts made before this show sharp.
- **The style panel shows only what applies.** With a shape selected, the
  label colour chips (Text / Behind) show only if it has words; the label
  placement grid only for a label on a shape (not text, callouts, or a
  label riding an arrow or dimension); nothing selected still shows every
  default for the next shape. Rows are grouped in working order — line
  (thickness, opacity, type, fill), label (size, background), corners,
  placement — with a thin rule only between groups that are showing. The
  corners are one block: heading and reading, the five shapes, and a
  slider that appears once there are corners. Colour swatches are rounded
  squares instead of pills.
- **Choices fold into small buttons with pop-ups; point text gets corners.**
  Line type, fill, corners and label position are each one small button
  in a single row, showing the current choice; a click opens a pop-up with
  the options (the corners' with the size slider too). The compact strip
  keeps its inline rows. Text made with the text tool takes corners like a
  text box and a callout (its own remembered default, `point_corner`),
  padded in as they bite.
- **The label background switch is folded into the Behind chip.** Its
  colour popup leads with "No background"; any colour turns the plate on.
  The separate On/Off row is gone from the full panel.
- **The panel is one row of value buttons, Affinity-style.** Thickness and
  line type, opacity, fill, label size, corners and label position are
  each a small button showing the current value ("— 3", "70%", "Aa 12",
  the corner shape and size…); a click opens that setting's own controls
  in a pop-up under the row. Below the colours and the Text/Behind chips
  the panel is just that row (the full panel went from ~350 to ~170 px
  tall). The compact strip keeps its inline controls.
  Thickness and label size stay out as one slim line each (an icon, the
  slider or the − / + box, the value); the rest are the buttons.
  Each button carries a small caption under its value (Line, Opacity,
  Fill, Corners, Label) so it reads at a glance without hovering.
  The compact one-column strip follows the same pattern: the setting
  buttons stack as small icon squares under the colours and the size
  stepper, their pop-ups opening beside the strip (its parts setting still
  decides whether line type and fill are there). Before, it laid out every
  line type and the whole label-position grid inline, running a labelled
  rectangle's strip to ~880 px. Escape with a pop-up open now closes just
  the pop-up.
  In the strip a button's caption appears beside it on hover.
- **The arrow tool connects shapes.** With the arrow tool, the shape the
  pointer nears shows its eight anchor dots (the nearest lit). Pressing on
  or near one ties the arrow's tail there; anywhere else it starts free.
  While drawing, the head snaps to the anchor of whatever shape it nears
  and is tied there on release, so the arrow follows both shapes as they
  move — dragging and click-click drawing alike; Shift still locks a free
  head's angle. The cursor's hover dots and the ⋯ "connector anchors"
  toggle are gone: connecting is the arrow tool's job. Only a host's
  `connectors={:off}` turns anchors off; `connectors={true}` and the
  default now mean the same (on).
- **The ⋯ "label dots" toggle is gone.** Labels, text and callouts always
  show their corner dots (older ones convert to point text when picked
  up), so the opt-in had nothing left to switch.
- **Shapes rotate by a knob above them.** A selected shape shows a dot on a
  short stem above the middle of its top edge; drag it to turn the shape
  about its middle (Shift steps 15°). Rectangles, images, text and text
  boxes keep an upright box and carry the angle as `style.rotation`
  (degrees): they draw turned, are clicked where they are drawn, show
  their dots on the turned corners, and resize in their own frame with
  the opposite corner holding. Polygons, freehand, markers, lines, arrows
  and dimensions turn their points. Text turns while it is typed into.
  Circles (which look the same) and callouts (upright by design) have no
  knob.
- **A text box scales as one from a dot past its bottom-right corner.**
  The filled dot, straight out at 45° from the corner, grows or shrinks
  the box, its text and its corners together, the top-left corner holding.
- **Side grabbers are slimmer (4.2 px instead of 6) and lie along a turned
  shape's sides.**
- **Labels turn with their shape.** A turned rectangle's or image's label
  turns as far, and one aligned inside it travels round with it; a turned
  polygon's, freehand's or marker's label keeps the knob's turns
  (`style.title_rotation`). Labels riding an arrow or dimension stay
  upright. A turned label's dots, side grabbers, clicks, resizing and
  outline grip all work in its turned frame.
- **Type a thickness.** Click the number beside the thickness slider (or
  focus it and press Enter), type the size, Enter — no aiming the handle at
  37. A click away applies it too (to the shape selected at that moment),
  Escape leaves it as it was, and the slider follows. Sizes are held to the
  slider's range: past the top is the top (40), zero or below is 1, and
  anything that isn't a number keeps the previous size. The marker's Weight
  readout works the same way.
- **Escape only cancels what it cancels.** Escape steps down one rung —
  an open menu or pop-up, the text being typed, a shape half-placed with
  two clicks, the armed tool, the selection — and when it does, the key
  stops there. A host's own Escape used to fire as well: in phoenix_kit,
  cancelling a two-click shape also ended the drawing session (and burned
  the drawing), and Escape with the tool bar's ⋯ menu open did the same. It
  is claimed on the window in the capture phase, ahead of the page; an idle
  Escape still reaches the page.
- **The tool bar's ⋯ menu puts the tools nearest the bar.** It opens
  upward, and the tools came first with the settings switches under them,
  so reaching a tool meant crossing the settings. Now the settings sit at
  the top, then undo/redo when they have folded in, then the tools, right
  above the button.
- **Box-selected text shows that it is selected.** Texts, text boxes and
  callouts opt out of the blue outline filter (it would bold the glyphs),
  so picked with a box-select or shift-click they looked unselected. Their
  frame now turns solid blue, like every other selected shape's outline.
- **Arrange has its own button.** A layers button beside Paste opens a
  small pop-up with Front, Raise, Lower and Back (greyed out when nothing
  can be arranged); it stays open for a few nudges and closes on a click
  away. The ⋯ button is hidden for now — kept for what it will hold later.
- **The ⋯ menu over the action bar is tidy again.** It borrows the style
  panel's controls (so they are reachable with the panel minimized or
  hidden), and since the panel moved to captioned buttons with pop-ups the
  menu showed both the buttons and every row they fold away — two opacity
  controls, oversized line-type tiles, uncaptioned arrange icons. It now
  lays the controls out exactly as the full panel does, its pop-ups opening
  upward, with Arrange below as four captioned buttons (Front, Raise,
  Lower, Back). And it only carries what the panel isn't showing: just
  Arrange beside the full panel, the controls the compact strip leaves out
  (opacity; line type and fill when the strip drops them) beside the strip,
  and all of them when the panel is hidden. The ⋯ greys out only when it
  would open onto nothing usable.
- **A turned text stays put while you type into it.** Its box grows with
  the words, and since it turns about the box's middle, typing carried the
  whole text off up, down and around. It now stays anchored at the corner
  where its words start and grows from there along its own angle — and the
  same when its font size changes from the panel.
- **Finishing a text leaves it selected.** Enter, a click away or Escape
  ends the typing and keeps the text (or the shape whose label it is)
  selected with its handles up, ready to scale, turn or move — under the
  cursor as well as the text tools, where it used to drop the selection.
  The next click away deselects.
- **Connector dots turn with their shape.** A turned shape's anchor dots
  sit on its own turned outline, and an arrow tied to one follows it round —
  tie an arrow to a rectangle's left and turn it half way, and the arrow
  now meets what was the left, on the right. Rectangles, images and text
  use their turn; polygons, marker strokes, lines and dimensions keep how
  far the rotation knob has turned them in `style.turn` (shapes turned
  before this keep upright dots until turned again).
- **A double-click edits the shape you clicked, never one underneath.**
  Double-clicking the empty part of a text box over a callout opened the
  callout: the second click counted as "tap the same spot again" and walked
  down to the shape below. A quick second tap now stays put (slower repeat
  taps still reach underneath), and a double-click that lands on the
  selected shape always edits that one.
- **No dots while a shape waits for its second click.** Two-click placement
  shows only the preview, and a press shows none until it moves far enough
  to be a drag (they used to flash for a moment on every click); the dots
  arrive with the finished shape, or as soon as a press-drag starts pulling.
- **Text in a text box is truly centred.** Lines are laid out in 1.1em line
  boxes using the font's real ascent and descent (as the editor does), so
  middle is the middle — it used to sit low — and top and bottom keep the
  same distance from the walls.
- **The selected shape holds the focus under the cursor too.** With any
  shape selected, other shapes don't light up and a click on one only lets
  go of the selection; the next click picks it. Shift-click still gathers a
  group (the shape you were on joins it). Tapping the selected shape again
  still reaches the one underneath, but only on a tap — a drag always moves
  the selected shape.
- **The shape you're working on holds the focus while a tool is armed.**
  Text being typed, a shape just drawn, or a selection: other shapes don't
  light up, can't be grabbed and aren't selected by a click until a click
  away lets go — so grabbing a text's dashed outline never catches the shape
  underneath, and the focused shape's outline wins even where another lies
  on top. Clicking away to commit a text counts as letting go; Enter keeps
  the focus. Shift-click still gathers shapes into a selection with the tool
  in hand (the text tools any shape, drawing tools their own kind), and a
  press on one of them moves the whole group.
- **A bare click no longer drops a placeholder shape.** With the
  rectangle, circle or text box tool, a click sets the first corner (the
  circle's centre) and a preview follows the cursor; a click somewhere else
  finishes the shape, and a click back on the same spot cancels — so
  clicking one place over and over makes nothing. Dragging works as
  before; the text tool's click still places text. The finishing click no
  longer steals focus from the editor it opens, which had been discarding
  a two-click text box.
- **Text boxes place their text: left, centre or right; top, middle or
  bottom** — an Align button in the panel (`style.text_align`), the same
  six placements a label has, for the words inside the box. The editor
  types them where they will sit. Its lines now step 1.1em like the
  render (the `font` shorthand had reset them to "normal").
- **The compact strip has a Thickness button**, opening the thickness
  slider beside it (the full panel keeps its inline line).
- **Handles follow a colour change, side grabbers included.** Recolouring a
  shape (or a text box's text) repainted its corner dots but not its side
  grabbers, which kept the colour the shape was drawn in — a text box
  turned green still showed red grabbers until it was reselected. All of
  them repaint now, and a text box's handles wear its text's colour. Point
  text and point labels keep their black handles through a recolour.
- **The text tool's icon is a typeset T** (a bar with dropped ends on a
  footed stem) instead of two round-capped strokes that read as ⊤.

### Added

- **Fresco's zoom control is lifted clear of the bars.** A Fresco viewer
  with `actual_size` (Fresco 0.14) keeps a zoom control in its
  bottom-right corner. Where Etcher's tool bar, action bar or style
  trigger come down there too — on a phone, where the tool bar spans
  nearly the width — Etcher raises it above them through
  `--fresco-zoom-bottom` while annotating, and lets it back down after.
  Nothing changes on a viewer without the control.

### Fixed

- **The viewer's buttons work over a shape.** Etcher reads presses from
  document listeners and finds the shape by coordinate, and only its own
  bars were excluded. With a shape under Fresco's zoom-out button, a press
  selected the shape, and a quick second press opened its label editor
  instead of zooming. Fresco's nav and zoom control are now Etcher's
  chrome, so a press there is only for the button, and it no longer ends a
  label or shape edit in progress either. A host's own buttons laid over
  the picture (a close button, a next-file tab) are left alone the same
  way: a press must land inside the viewer to reach a shape.
- **The pencil no longer steps along when it is pressed in a mirrored
  nav row.** With `panel_toggle: :nav` in a Fresco row laid out with
  `nav_reverse`, the panel switch that appears while annotating was put
  between the pencil and the row's corner, so the pencil moved one slot
  each time annotation mode turned on and back each time it turned off.
  It now goes on the pencil's far side there, and the pencil stays where
  it is, to be pressed again. Ordinary navs are unchanged.

## [0.21.0] — 2026-10-09

The style panel's switch joins the viewer's controls, a callout is
readable at any rotation, and clicking away from a shape just deselects
it.

### Added

- **`panel_toggle: :nav`** on `<Etcher.layer>` (`data-panel-toggle="nav"`).
  The style panel's minimize control becomes a button in the Fresco
  viewer's own nav, right after the pencil, instead of a chevron pinned in
  the corner — one strip of controls instead of two clusters, which on a
  small screen is most of the difference. It shows the panel's state rather
  than an arrow: a window with a wide filled side (full panel), a thin
  strip (one column) or an empty dashed edge (hidden), lit while any of the
  panel shows, and cycles full → one column → hidden like the chevron.
  `:corner` (the chevron) stays the default.
- **Nav slots.** The pencil, the panel switch and the eye ask Fresco
  (0.13.3+) for slots 0, 1 and 2, so they lead the viewer's nav in that
  order whichever attaches first. A host adding its own pencil or eye to
  the same nav can use the same numbers. Older Fresco ignores the slot and
  appends, as before.
- **`panel_offset` takes `left`** to hang the panel from the top-left.

### Changed

- **A callout's label stays upright on a rotated board.** It keeps its own
  size and sits centred where its box lands, so it rides the board round
  without lying on its side or turning upside down; its corner dots and
  resize drags work in screen directions. Other text — text boxes,
  dimension labels, titles — still turns with the picture: those are drawn
  on it, a callout is a note about it.
- **A callout lands beside the cursor on a rotated board.** The label was
  placed in image directions, so "to the right of the cursor" pointed down
  or left on a turned board and the label landed away from the pointer
  placing it. It is now laid out on screen, as on an unturned one.
- **Clicking away from a selected shape only deselects it.** With a shape
  tool armed, that click also click-placed a new default-sized shape, so
  finishing one square left a second behind. A drag from there still
  draws, and with nothing selected a click places a shape as before. The
  eraser is unchanged.
- **With the shape's section docked in the panel (`tooltip_dock: :panel`)
  and the panel at one column,** the section is just the shape's action
  buttons, stacked; the name, date and comment preview stretched the strip
  to full width. Nothing floats over the drawing instead.

### Fixed

- **A callout drag that ended over the style panel** (or any chrome outside
  the overlay) never finished: the release did not come back to the tool,
  and the callout was left as a draft — not saved, not undoable. The
  callout press now captures the pointer, like every other drag tool.
- **A panel anchored left jumped back to the right** the moment a shape was
  selected: the side was marked on the host's container, and a LiveView
  re-render of it strips attributes it did not render. It is marked on the
  panel itself now.

## [0.20.0] — 2026-10-08

The host decides where SortableJS comes from — or that it comes from
nowhere.

### Added

- **`window.Etcher.sortableUrl` and `window.Etcher.loadSortableFromCdn`.**
  The Customise dialog fetched SortableJS from jsDelivr the first time it
  opened: the one hardcoded third-party library load left in Etcher. A host
  with `script-src 'self'`, an offline install or a no-third-party rule
  could preload `window.Sortable`, but a failed preload still sent the
  dialog to the CDN. Now `sortableUrl` loads it from the host's own URL —
  authoritatively: a 404, a CSP block or a file without a usable `Sortable`
  constructor sends the dialog to native drag-and-drop, never to the CDN —
  and `loadSortableFromCdn = false` makes no request at all. Both are read
  when the library is needed, so they can be set before or after
  `etcher.js` loads. Defaults are unchanged.

### Changed

- A script that loads but leaves no usable `Sortable` constructor now takes
  the native drag-and-drop path instead of failing the enhanced one.

## [0.19.0] — 2026-10-05

The tool you drew with can fix what it drew, and text gets a box of
its own.

### Added

- **Same-tool editing.** A tool used to be for drawing only — adjusting
  what it drew meant a trip to the cursor. Now the shapes a tool draws
  stay grabbable while it is armed: press a rectangle's edge (or
  corner) with the rectangle tool and you are moving that rectangle; a
  stationary press selects it, handles and all, exactly as the cursor
  would; double-click a dimension's label with the dimension tool and
  the label editor opens. Everything else on the canvas still belongs
  to the tool — pressing it draws.

  Where the grab zone is, is the whole trick. The filled kinds grab by
  their OUTLINE (~8 screen px, zoom- and rotation-correct), never their
  footprint, so a rectangle can still be drawn inside a rectangle and a
  circle inside a circle. The stroke-built kinds (line, arrow,
  dimension) and the text-ish ones grab anywhere they are hit; a
  shape's title satellite grabs whatever the kind. The ink tools and
  `image` are left out entirely — strokes and pictures land on top of
  one another by design — and a polygon or callout mid-placement owns
  every click as a vertex.

  Committing a label under the shape's own tool keeps it selected
  (cursor mode keeps its full stop): a dimension gets typed and then
  MOVED, so the end dots are standing right there when Enter lands.
  And a committed shape's handles stay live while its tool is armed —
  the `.is-drawing` pointer-events kill now applies only to a draft's
  inert dots.

- **The text box tool (`:textbox`).** The text tool's box hugs its
  content; this is the OTHER text — a box you draw once that stays the
  size you drew it. The text wraps and sizes inside it (Label size in
  the panel), typing more never moves the walls, and dragging a corner
  resizes the box without re-deriving the font: the two never derive
  from each other, which is also why its corner dots show without the
  `⋯` opt-in (they are the only way to resize the box). The editor
  wraps against the walls WHILE TYPING, wearing the label's plate and
  ink, so what is on screen mid-word is what Enter keeps. On the wire
  it is a plain `text` shape carrying `style.box: "fixed"` — no
  consumer schema changes; every host stores and bakes it today.

### Changed

- The label-size number box no longer draws the browser's own spinner
  arrows on desktop (Firefox always drew them, WebKit on hover). The
  stepper's − / + beside the box are the same two buttons, everywhere;
  the native pair only cramped the digits. The compact strip already
  suppressed them — now every panel behaves like the strip.

## [0.18.0] — 2026-09-29

Everyone watches the stroke happen, and a phone can draw with two hands.

### Added

- **Peers watch a shape being drawn.** A shape was emitted when it was
  finished, so everyone else on a shared canvas watched nothing happen
  for the length of a stroke and then a finished stroke appear.
  In-flight MOVES were already reported for exactly that reason; this
  is the same idea one step earlier. Three new methods:
  `onDrawing(onFrame, onEnd)` reports our own draft a frame at a time
  while a pointer is down, `applyDrawing(key, draft)` shows somebody
  else's, and `applyDrawingEnd(key)` says they let go. The draft
  travels whole because it has no uuid yet — it is not a shape — and
  the host says which peer it came from: one person draws one shape at
  a time, so that key is all the identity a provisional shape needs.

  What a peer shows is a GHOST: built through the same factory a stored
  annotation goes through, so it looks like the shape that will replace
  it, and held out of `shapes` so it cannot be selected, emitted,
  undone, saved or hit-tested. Every drawing tool reports itself,
  including the ones drawn across several clicks — a polygon reports
  from its preview, a callout while its label is being placed.

- **Two fingers pan and pinch whatever tool is in hand.** Moving around
  a board on a phone meant putting the pen down, switching to the
  grabber, panning, and switching back — and a second finger landing on
  an armed canvas fed the stroke instead, so the line whipped back and
  forth between the two fingers for as long as they both moved. A
  finger now travels on to the viewer, which counts it; one draws, two
  are the canvas's. The stroke in progress is abandoned when the second
  finger lands, an erase under way is let go of rather than committed,
  and drawing does not resume until the hand is off. The same rule
  reaches the marquee: box-select used to open one rectangle per finger
  and then drag it between them.

- **Label size has a plus and a minus.** It is a number box, which a
  desktop browser draws spinner arrows inside and a phone draws nothing
  inside — so on a phone the only way to change a label's size was to
  type a number. The buttons step the same setting typing does, clamped
  the same way, and stepping an empty box starts from the size actually
  in use rather than jumping to one nobody chose. 36px under a coarse
  pointer; stacked into a column in the compact strip, which is one
  control wide by design.

### Changed

- **The style panel asks whether anyone is annotating, and nothing
  else.** The grabber is declared `styleless`, and while one was armed
  the panel went away — on the grounds that swatches beside a hand tool
  read as "these apply to something". They apply to the next shape
  drawn, and the price of the rule was that a board, which opens with
  the grabber armed, opened with no panel AND no control to ask for
  one, because the chevron and the popup trigger both hung off the same
  gate. `styleless` stays declared on the tool; nothing hides a panel
  over it.

- **The chevron belongs to a docked panel.** On a container too narrow
  to dock one, the panel is a popup opened from beside the tool bar,
  and a chevron floating over the canvas cycling a size no popup reads
  was in the way. An opened popup also ignores the size preference for
  visibility: hiding the panel on a desktop used to leave a phone with
  a button that opened nothing.

- **A dot is painted with a length the renderer believes in.** Its
  stored length is a hundredth of an image px — enough to be
  hit-tested, and at 0.007 zoom seven hundred-thousandths of a screen
  px, which engines disagree about. Measured through the rasteriser:
  that path paints one pixel at 64/255 where a real segment gives
  0/255, and WebKit drops degenerate subpaths outright, so an iPhone
  placed dots it never drew until you zoomed in far enough to lend the
  thing some length. It is drawn one DEVICE pixel long now. Its SIZE
  is unchanged — the round cap, which is the stroke width, which scales
  with the zoom like every other bit of ink.

- **A marker stroke has the hairline floor the outline kinds have.** It
  had none at all, and went to 0.2px and below on the way out.

- **A text box minted by a tap is never smaller on screen than it would
  be at 1:1.** Ink-sizing says it is the same number of image px at
  every zoom; from far enough out that is half a screen pixel. A box
  you DREW is untouched — you said how big.

### Fixed

- **A slow stroke on a phone is a drawing, not a long press.** iOS was
  answering one with the copy / look-up / share bar, over the top of
  the line being drawn. `user-select: none` does not reach it: WebKit
  decides what a press means at `touchstart`, before any pointer event
  runs. The default is refused there now — only while a tool is armed,
  never over a label editor — and any selection made before the tool
  was armed is dropped, so the bar has nothing to render from.

- **A tap places a dot on a phone.** The dot is committed on release
  and has nothing else behind it, so when iOS stopped sending pointer
  events part-way through a gesture, it was the one gesture that
  vanished: strokes of any length still landed. The release is taken
  from `touchend` as well now, which is the model iOS actually
  implements, and does nothing at all when the pointer events arrived.

- **A new text box asks for its text.** It always dropped straight into
  the editor; on a phone the editor opened and the keyboard did not,
  because the focus was deferred by a `setTimeout` and WebKit raises a
  keyboard only for a focus inside the gesture that asked for it. What
  you got was a box with a placeholder and no way to type until you
  tapped it a second time.

- **Typing into a label no longer zooms the page.** Mobile Safari zooms
  the whole document when an input under 16px takes focus, and the
  editor's font mirrors the text's size — a fraction of a pixel on a
  zoomed-out board. On a canvas that is a trap: the pinch that would
  undo it belongs to the board. The editor's font is floored at 16px on
  a touch screen. The shape keeps its own size; nothing about the floor
  is stored.

- **Hover survives a touch.** The finger that owns a stroke is
  remembered so the other cannot drag it; nothing reports a mouse
  coming off, so on a laptop with a touch screen the id left behind by
  the last touch stroke blocked every mouse move after it — and hover
  is what the tooltips and handles live on.

## [0.17.2] — 2026-09-24

The marker draws where the hand drew, and a click leaves a dot.

### Added

- **A click with a stroke tool leaves a dot.** Marker, highlighter and
  freehand: the press was being thrown away as too small to be a stroke,
  which made the one mark a drag cannot make — the dot under a question
  mark, the dot on an i, a decimal point — impossible to draw at all. It
  finalises a stroke a hundredth of a px long, which the round cap these
  kinds already wear paints as a disc; not zero length, because that
  paints the same but has no hit region, and the dot has to be
  selectable afterwards like any other stroke.

### Fixed

- **A marker stroke stays on the line it was drawn on.** Measured
  against the path a hand drew, a deliberate right angle came out 11px
  off. Two causes in series. The spline read three samples and drew a
  smooth arc through them — right for a curve, wrong for a corner, and
  by then the samples are sparse enough that the arc it bows through can
  be two long chords wide. A sample where the stroke turns sharply is
  now treated as an END: both segments arrive and leave along their own
  chord. And the input filter, which carried over half of each new
  position to damp tremor, lagged a deliberate stride exactly as hard as
  a wobble — rounding the corner off in the SAMPLES, where nothing
  downstream can find it again. It fades out across 4 screen px now:
  tremor still smoothed, movement followed.

  Corner drift, end to end through the shipped sampler: **11.08px →
  0.48px** where the pointer reports every px, and **3.21px → 0.00px**
  at the coarser rates a slow hand or a low-rate device produces. A
  question mark's hook: 1.47px → 0.71px, helped by halving the thinning
  tolerance now that corners survive it. A straight line was, and stays,
  exact.

  Curved arrows share that spline and do NOT take the corner rule: their
  waypoints are placed deliberately, and the helper that answers what is
  hit, labelled and measured mirrors the plain curve — breaking one and
  not the other would draw a kink where the measuring still read a bow.

- **Reaching for a drawing tool closes an open label editor.** After
  placing a dimension, arming the marker meant the first stroke was
  spent putting the caret back into a label already walked away from —
  the toolbar is chrome, and a press on chrome is remembered as a trip
  to the menus. The stroke drew nothing. Typed words are kept, an empty
  box is dropped, and the stroke that follows is a stroke.

- **`Etcher.Raster` bakes a dot, and bakes strokes with round caps.** A
  click's dot vanished from the server-side render: ImageMagick refuses
  a degenerate polyline outright. It bakes as a filled disc of the
  stroke's own radius now, in both back ends. Baked strokes also wear
  the round caps and joins the canvas draws them with, which they never
  had — a baked stroke used to end square and spike at its corners
  beside the drawing it came from.

## [0.17.1] — 2026-09-23

### Changed

- **Fresco 0.13 is admitted.** Each fresco minor is a separate `~> 0.x.0`
  range here, so one that is not named caps every host at the previous
  one — with a failure that says nothing about which library did the
  capping. 0.13 is where a wheel event is read as the three gestures it
  can be (a notch zooms, two fingers on a trackpad move the view, a pinch
  zooms) and where deltas that arrive in LINES are converted to the pixels
  the zoom and pan rates are priced in; on the hardware that reports
  that way, a notch used to buy a fiftieth of the zoom it should. Nothing
  in Etcher changed: this release exists so hosts can take that one.

## [0.17.0] — 2026-09-21

The server renderer bakes what the canvas actually draws, a label you
are about to type survives a trip to the style panel, and a panel-docked
section waits to be asked for.

### Added

- **Baked dimensions look like dimensions.** `Etcher.Raster` gives a
  dimension the same pair of V-heads the canvas draws, one at each
  endpoint, opening back along the shaft — a baked one used to be a bare
  line with nothing to say it measured anything.

- **Every kind bakes its label, not just `text` and `callout`.** A board
  of named rectangles came out anonymous and a dimension lost the
  measurement that is its whole point. Labels are placed by the canvas's
  own rules and in its order of precedence: shaft-riding labels ride the
  line at `title_offset`, `title_align` places one inside the shape, a
  dragged `title_box` keeps its spot, the rest float above. Pass
  `:canvas_width` / `:canvas_height` and a label bakes at the size it is
  drawn at rather than at 16px on a 5000px photo.

- **`style.fill` is painted when baking** — the shape's own colour,
  damped to 18% unless solid and multiplied by its opacity, on the kinds
  the canvas lets you fill. Shapes used to bake hollow. The hatch has no
  counterpart at this scale and bakes as the tint it reads as anyway.

### Changed

- **A panel-docked section is shown by a click, never by a hover.** The
  section used to follow the cursor as well as the selection, so passing
  the pointer across a board on the way somewhere else made the panel
  grow a section, swap it for the next shape and hand it back — movement
  at the edge of vision for a shape nobody had asked about. Selection is
  the whole rule now: click a shape and its section stays for as long as
  it is selected, click away and it goes. Hover keeps what belongs to
  the drawing (the outline, the connector dots) and leaves the panel
  alone; the dwell clock went with the previews it was for. Anchored
  hosts are untouched — hover is how their tooltip has always been read.

- **Turning annotation mode on arms the cursor tool.** The board was
  always in cursor mode already, but it got there by setting the field
  rather than by selecting the tool, so the toolbar opened with nothing
  lit and the one behaviour you get for free was the one it never
  mentioned. The button now lights, the pointer wears the toolbar's own
  arrow, and leaving and re-entering comes back on the cursor rather
  than on the tool you left with.

- **A label sits closer to the line it rides.** The gap a dimension's or
  arrow's label cut out of its own line put each arrowhead a long step
  from the words, and the two halves stopped reading as one measurement.
  The margin is about a quarter of what it was, and its floor is
  measured from the edge of the line rather than being a flat number —
  half of a heavy shaft is already on the line before any margin counts,
  so a 14px line keeps more clearance than a hairline, which it needed
  and did not have.

### Fixed

- **A label you are about to type survives the style panel.** Place a
  dimension's two points, reach for the thickness or the label size
  before typing, and coming back cost you the label: the click back onto
  the canvas dismissed the editor, and a click on the label itself put
  the caret in AND started a second dimension from the middle of the
  label. A press on the editor now belongs to the words — no tool sees
  it, not even as a drag — and the trip to the menus is remembered, so
  the first canvas press after one puts the caret back and the next one
  dismisses, which is how a label is abandoned. Text already typed still
  commits on click-away, and a press on a different shape is still about
  that shape.

- **Zooming no longer jogs sideways when ink sits outside the picture.**
  Pan bounds were padded only on the sides ink had spilled past, so the
  rect was not centred on the picture and the clamp disagreed with
  Fresco's centring at the fit crossover — the board stepped a couple of
  hundred pixels across and back. The reach is now mirrored on each
  axis, and the two rules name the same point.

## [0.16.0] — 2026-09-20

A host can park shape actions in the style panel instead of over the
picture, each palette belongs to whatever is selected, and handles are
big enough to grab with a thumb.

### Added

- **`tooltip_dock={:panel}`** — a shape's tooltip becomes a section of
  the style panel, under the stroke and colour controls, instead of a
  box floating over the drawing. Nothing of the picture is covered, and
  the shape's own actions (label, comment, delete) sit with the rest of
  what you can do to what is selected. Hovering previews a shape there;
  clicking one keeps it until you click away. Docked hosts also make
  shapes inert while Etcher is off — no hover, no outline, not
  selectable — because with the panel gone there is nowhere for the
  actions to live, and a shape nobody can act on should read as part of
  the picture. `:anchor` is the default and is untouched.

- **A fingertip-sized grab zone on every edit handle.** A 5px dot is
  fair for a mouse and unfair for a thumb, so each one is now paired
  with an invisible disc that takes the press for it — the dot itself
  does not grow. Inert unless the pointer is coarse, so nothing about a
  mouse changes. Sized against the gap to the nearest handle (half of
  it, clamped), so crowded corners tighten instead of merging into one
  target, and recomputed as the handles move. Covers corner and vertex
  handles, midpoints, the pen editor's anchors and bezier dots, and a
  label's corner handles.

- **Each ink tool keeps its own weight.** A highlighter at the pen's
  weight was a thin line that happened to be see-through; it comes up
  three times thicker now. Both are ordinary panel weights you can dial
  from there, remembered per tool alongside the colour.

- **Dimension is on the default toolbar**, after the arrow it is drawn
  like. Measuring a photograph turns out to be common enough to meet
  without opening `⋯`.

### Changed

- **The bundled palette is full-strength, not pastel.** Tailwind's 300s
  look calm in a panel and washed out on a photograph, and a thin
  outline in one against a light background is close to invisible — the
  same complaint the marker was given ink colours of its own to answer.
  The seven hues move to their strong equivalents (the monochrome
  bookends are unchanged), so a new user's five slots are a red,
  orange, yellow, green and blue that carry over a picture. A stored
  palette is untouched: this is what a first run gets.
  `window.Etcher.colorSwatches` / `defaultColor` override it as before.

- **The five swatches belong to whatever the panel is describing.**
  Select a marker stroke and you get the marker's palette, a highlight
  the highlighter's, anything else the shapes' — so recolouring a
  highlight offers the colours it was drawn from, and editing a slot
  there persists under that palette. New ink strokes carry
  `style.ink` (`"marker"` / `"highlighter"`) so the two can be told
  apart after a reload; older strokes fall back to their opacity.

- **The colour wheel edits the slot it was opened from**, with a shape
  selected or not. A second click on a swatch is a deliberate "change
  this colour", and it used to reach only the selected shape, leaving
  the slot you aimed at as it was. An open picker now also follows
  swatch clicks instead of being dismissed by them.

- **Setting a label ends the shape's selection**, whichever way you set
  it — Enter, a click outside, or a click on Etcher's own chrome. They
  were not ending the same way. This also ends the shape's freshness,
  so the draw-tune-keep-drawing window from 0.15.0 now closes when you
  name the shape.

- **The click that sets a label no longer draws.** With a tool staying
  armed after a create, typing a dimension's measurement and clicking
  away to set it also started the next dimension. That press now draws
  only if it becomes a drag, anchored where it landed.

### Fixed

- **A crash when recolouring a freshly drawn shape.** Recolouring a
  fresh shape sets the colour to draw in next, and setting that colour
  applies it to what is selected — which was the same fresh shape. The
  two called each other until the tab died with "Maximum call stack size
  exceeded". Reported from drawing a dimension, labelling it, and
  picking a colour.

- **The docked section no longer flashes or outstays its shape.** It
  leaves the panel in the same frame the rows around it are rebuilt, a
  hover no longer rebuilds the markup it is already showing, and a show
  and a hide issued together can now cancel each other instead of both
  surviving the frame and leaving the element up with nothing behind it.

- **An ink tool that remembered a colour from outside its own palette**
  came up drawing in a colour none of its five swatches showed, with
  nothing selected. It falls back to the palette's lead colour and
  writes that through, so the tool heals for next time.

## [0.15.0] — 2026-09-18

Ink measured against the picture instead of its pixels, a toolbar that
stays out of your way, and labels that hold still.

### Changed

- **Thickness is relative to the canvas, not to its pixels.** A weight
  of 5 meant five document pixels, and a big image simply has more of
  them — the same 5 was a fat stroke on a 720px photo and a hairline on
  an 11384px panorama, so every drawing had to be re-tuned per image.
  Panel numbers are now quoted against a reference canvas
  (REFERENCE_CANVAS_PX, 1000) through `_inkScale`, the one conversion
  every panel read, panel write and new shape already went through, so
  strokes, markers, shafts and label sizes all follow. Rendering is
  untouched — stored document px × the current zoom — so zoom still
  thickens ink with the drawing and shapes already on a board render
  exactly as they did. Zoom-anchored ink measures the screen and is
  already resolution-proof, so it does not take the reference on top.
  The panel stops saying "px": the number is a weight, and the suffix
  promised a measure that never held.

- **The weight sliders spread over the weights people use.** A normal
  arrow is about 8, which on the old linear 1..40 track sat a fifth of
  the way along. Both sliders now travel 0-100 and curve onto the
  range: 8 lands mid-track, the first half covers 1 through 9, and the
  same ceiling is still reachable.

- **A tool stays armed after a create.** Picking the rectangle again
  for every rectangle in a row is most of what drawing is — the marker
  was already exempt, and now the rest are too. Cursor mode is asked
  for: the toolbar, V, or Escape. The just-drawn shape is still
  selected, so a panel edit still tunes both it and the tool's
  defaults.

- **The marker has a palette of its own** — black to write with, then
  strong contrasting hues — instead of seeding from the shapes'
  palette, which meant the pen came up in whatever the boxes were
  outlined in. Three palettes now (shapes, pen, highlighter), each
  arriving as itself whichever tool was armed before.

- **A new label starts at a real size.** An unset size meant
  box-driven sizing, and the editor and the commit measured different
  boxes — so the size felt random while typing and shrank at
  placement. It is a genuine default now (16, through the same
  ink-scaled pipeline as a hand-picked size), pinned when a new
  label's editor opens so typing and placement agree.

- **The tooltip is a peek.** It used to appear on contact and sit for
  five seconds wherever the cursor went. Now the cursor has to settle
  (350ms) before one appears at all, it fades in and out, moving on
  closes it — even over the same shape — and leaving closes it over a
  bridge short enough to feel immediate but long enough to reach the
  tooltip's own buttons. A 1600ms dwell remains as the backstop for a
  cursor that never moves. Pinned tooltips are unaffected.

### Fixed

- **Labels sit where they are drawn.** Their painted ink is centred on
  both axes from the box the engine actually laid out, rather than
  from the baseline and the advance width — those leftovers are a
  fixed fraction of a pixel, so they vanished on a big label and
  dominated a small one, which read as the words drifting right as the
  board zoomed out.

- **An open label editor follows its shape** through pan and zoom
  instead of staying where it opened (measured 269px adrift after one
  zoom step, snapping back only on commit), and the break it cuts in
  the shaft now matches the committed label's box exactly, so nothing
  settles when the label lands.

- **A dimension's old label no longer ghosts under its editor** — the
  editor's hide-while-editing was looking at the element the label
  stopped living in.

- **The shaft break keeps its clearance when zoomed out**, where the
  old floor left the line pressed against the words at exactly the
  size they were least legible.

## [0.14.1] — 2026-09-17

Shaft labels wear their line's colour, and the dimension asks for its
label again — politely.

### Changed

- **A label on an arrow or dimension defaults to the LINE's own
  colour** — a red arrow gets a red label. The dimension was the one
  kind that did not inherit (a hardcoded black default), and the
  remembered label colour stamped itself onto both shaft kinds at
  creation; both are gone. An explicit colour — the swatch, the chips —
  still wins everywhere, so any label can be given a colour of its own.

- **The dimension drops back into its label editor on release**,
  reversing half of 0.14's "just make the line" (and keeping the half
  that mattered): the editor opens focused for typing, but it is
  skippable — Enter on empty text or a click away keeps the line,
  label-less. A measurement usually wants its value written on it;
  lines and arrows stay promptless and take a label by double-click.

### Fixed

- **The shaft breaks under the label editor while typing.** The
  line-break mask synced only from the committed render, so while
  typing the shaft ran straight through the editor — the text is the
  line's colour now, so with the plate off that was red words on a red
  line — and the break popping in on Enter read as the line being
  deleted out from under the text at placement. The editor's fit
  engine now syncs the gap to its own box per keystroke (and the
  no-title render clear stands down while the editor is open, or every
  repaint erased the break until the next key). What you see while
  typing is what placement gives you.

- **A label-prompted shape stays fresh, so its label size becomes the
  tool's default.** _finalizeLabeled entered edit mode after
  _finalizeShape had already set the fresh flag — and that entry's
  teardown cleared it, so panel edits made while typing a dimension's
  or callout's label never mirrored to the defaults. Colour and
  thickness only appeared to survive (the open editor routes them
  through the global branch); the label size was the visible casualty,
  with every new label reverting small. The flag is re-set after
  entering edit mode, same as the callee's own discipline.

## [0.14.0] — 2026-09-16

The arrow and the highlighter join the toolbar, every ink tool gets
colours of its own, labels become WYSIWYG, and ink stops changing size
with the zoom.

### Added

- **A single-arrow tool** (`A`). A dimension is a measurement — two
  heads, and a label it drops you into writing. This is the other thing
  people reach for a line-with-an-end for — pointing — so it has one
  head and no label unless you ask for one (double-click, like any
  shape). It reuses the `arrow` kind connectors are made of: same
  render, same handles, same bend-dropping, with no bindings. Bent
  arrows draw as smooth centripetal Catmull-Rom curves — and are
  measured, hit and labelled along that same curve.

- **The highlighter** (`G`): the marker at a fixed half opacity, as its
  own tool. It commits `marker` shapes, so nothing downstream needs to
  learn a new kind — but it arms, remembers and colours as a tool of
  its own.

- **Per-tool ink colours and palettes.** The marker and the highlighter
  each keep their own colour AND their own five-slot palette
  (`marker_color(s)` / `highlighter_color(s)` prefs), swapped in while
  the tool is armed and swapped back out after — a yellow highlighting
  session never leaks into the next rectangle. First arms seed
  sensibly: the marker copies the shared palette, the highlighter
  starts on the classic highlight set, yellow first. The wheel edits
  whichever palette is on screen; the legacy colours-only host channel
  stays shared-only. While a pure-ink tool is armed the panel drops the
  label and fill rows — settings its stroke cannot wear.

- **Label size** — a font-size control for labels in the style panel
  (and the compact strip). A pinned size drives the box (text-drives-
  box); the row shows the label's REAL rendered size, says "custom"
  when a corner dot moved it, and the default makes the round trip to
  the host with the other line params.

- **A toggleable background plate for labels**, rounded, previewed on
  the colour chip pair (Text / Behind), togglable per label or as the
  default.

- **Pan and zoom out to ink beyond the picture.** Shapes drawn outside
  the image extend the pan bounds, and the zoom floor follows the ink
  so fully-out shows everything; Home still frames the picture.
  Engages on Fresco ≥ 0.12 (`isInfiniteCanvas` / `getZoomFloor`), and
  leaves boards it cannot classify untouched.

- **Hold Space to pan**, release to get your tool back; the scroll
  wheel zooms while a drawing tool is held.

- **Click-click drawing** for dimensions, lines, callouts and arrows —
  a click arms, a second click commits; too-close second clicks cancel
  instead of committing a speck.

### Changed

- **Ink is sized uniformly by default.** Strokes, text and labels keep
  one visual size across zoom levels, so lines drawn at different
  zooms match; the old zoom-anchored sizing became the "Zoom-anchored
  ink" opt-in in the ⋯ menu.

- **Labels are edited in place, WYSIWYG.** The editor is dressed as
  the label it edits, at the label's own size and colours, its box
  hugging the text live. Text drives the box: no font cap, no
  auto-wrap, newlines only where the author put them (Shift+Enter).
  Click-away commits instead of discarding; a styled-but-empty text
  box refocuses rather than vanishing.

- **Labels ride their shafts.** An arrow's label sticks to the shaft
  like a dimension's, slides along it, follows bends — and the shaft
  breaks around the label (a per-shape mask, honouring curves, dashes
  and arrowheads), the drafting convention.

- **A dimension can exist without a label** — the release-time prompt
  is gone; label it by double-click when you want one.

- **The just-drawn shape tunes its tool.** Panel edits on a shape you
  JUST drew (before clicking away) update the tool's defaults; edits
  after re-selecting touch only that shape. The style panel inspects a
  selection without moving the drawing defaults, hides stroke rows for
  strokeless focuses, and offers the label controls from the first
  keystroke of a new label.

- **The default toolbar was recomposed** — marker and eraser on the
  bar in place of the shape pair; the corner dots on labels (and the
  text/callout sizing dots) moved behind a ⋯ opt-in, off by default.

- **Cursor and tooltip polish**: the grabber shows a proper hand that
  curls while it holds the canvas, armed tools show a plain cross,
  hover tooltips belong to the cursor tool only and park beside a
  stroke's middle instead of on it, the marquee previews what it will
  take, and drafts draw in the exact style they will commit with.

### Fixed

- **Delete takes a focused label**, not just a selected shape.
- **The label colour chip recolours text and callout shapes** — they
  draw via `currentColor` and never saw the style write.
- **The editor stopped clipping glyph bottoms**, and fresh text
  commits left-anchored instead of jumping on commit.
- **Shaft-riding labels stopped snapping back** — a stale
  `title_align` stamp re-anchored them to the bbox centre every
  render, which read as the label being ungrabbable.
- **A label's hitbox matches its drawn size** at every font size.
- **The endpoint re-bind drag honours the connectors toggle** instead
  of resurrecting magnet dots the user turned off.
- **Wheel-zoom over a strip viewer no longer calls a `zoomAt` that
  isn't there** — the wheel is handed back to Fresco.
- **Hatched shapes select by their outline** — the perimeter, not
  every stripe inside it — and the stripe-ringing filter died with it.
- **Tooltips stay off the style panel and open popups.**
- **Dimension arrowheads are part of what you can click**, with the
  arrow's head treated the same.

### Requires

- Fresco `~> 0.12.0` for the out-of-bounds pan/zoom features (older
  Fresco: everything else works; those features quietly stand down).

## [0.13.2] — 2026-09-12

The style panel learns whose corner it's in and which tool is armed,
and labels get a visible colour of their own.

### Added

- **`panel_offset` on `<Etcher.layer>`** — hosts whose own chrome lives
  in the container's top-right corner (phoenix_kit's media viewer keeps
  its details-minimizer there) can anchor the style-panel cluster lower:
  `panel_offset={%{top: 56}}`. The minimize chevron sits at the anchor
  and the panel 40px below, moving as one; the values land as two CSS
  custom properties on the viewer container. Omitted keys keep their
  defaults.

- **A label-colour row at the bottom of the colour menu.** The
  label-colour memory existed (recolouring a focused label was
  remembered and stamped onto new labels) but was invisible. A
  full-width row under the palette — an "A" chip in the remembered
  colour beside the words "Label color" — shows it and opens the picker
  retargeted at it: picks land on the pref and leave the palette and
  active stroke colour alone.

### Fixed

- **New text shapes start in the label colour.** The creation stamp
  deliberately excluded text kinds (their text takes the shape's own
  colour), so the tool people call the label tool ignored the label
  colour entirely. Text shapes are now born in the remembered colour
  (stroke colour as fallback), and the drag preview draws in the same
  colour the commit will use.

- **The style panel hides while the grabber is armed.** The grabber
  pans and zooms — it takes no stroke or fill — yet the panel sat in
  the corner advertising swatches that applied to nothing. Tools carry
  a `styleless` flag now; the panel and its chevron follow it.

- **The pencil says whether annotation mode is on.** It toggled the
  whole editing surface with no state of its own; it now lights in the
  accent while active.

- **The grabber icon is a coherent hand.** The heroicons hand-raised
  path reads as a hand missing a finger; replaced with a five-digit
  open hand, in the toolbar and the cursor-glyph table both.

## [0.13.1] — 2026-08-18

### Fixed

- **The tooltip no longer opens on top of the label it describes.** Its
  anchor box is now the whole annotation — the shape element unioned
  with the label sibling (titleGroup) and the count badge — so "above
  the shape" means above everything the annotation draws, and the
  near-top flip below clears all of it too.

## [0.13.0] — 2026-08-15

Host-integration surface for annotation discussions.

### Added

- **Tooltip action buttons reach the host.** Slot HTML could always
  render buttons, but the tooltip's click handler stops propagation, so
  a host button was a dead click. Any `data-etcher-action` other than
  Etcher's own `"delete"` is now re-dispatched as a bubbling
  `etcher:tooltip-action` CustomEvent
  (`detail: {fresco_id, uuid, action}`) on the layer host — a consumer
  can wire "reply" / "resolve" / anything into its app without forking
  the tooltip.

- **`api.editLabel(uuid)`.** Opens the inline label editor on a shape —
  the same editor double-clicking opens — so a host can offer label
  editing from its own chrome (e.g. an "Edit" tooltip action). No-ops
  on unknown uuids and readonly shapes.

- **`metadata.badge` — a discussion-count bubble.** A number or short
  string renders as a small screen-sized bubble (blue, white count,
  capped at "99+"), refreshed by every render path and torn down with
  the shape. Absent / 0 / empty removes it. Hosts set it when hydrating
  metadata and keep it fresh through `patchShape`. Anchoring follows
  the annotation's face: the top-right corner of its LABEL when it has
  one, else a point ON the shape as close as possible to its bbox
  top-right — the 45° point on a circle, the nearest vertex/endpoint on
  point-built kinds — so the bubble touches the shape instead of
  floating in the empty corner of a round or scribbled one.

- **`window.Etcher.tooltipActions` — host buttons on the tooltip
  header.** `(shape) => [{action, title, icon}]` renders real buttons on
  the same row as the built-in trash (shared `.etcher-tooltip-btn`
  styling), whose clicks re-dispatch through `etcher:tooltip-action`
  like any host action. Reserved `"delete"` is refused so a host can't
  shadow the built-in.

## [0.12.2] — 2026-08-15

### Added

- **`connectors={:off}` — a host-declared hard off for connector
  anchors.** The saved connectors preference is shared across every
  Etcher surface in the browser, so a toggle flipped on a board followed
  the user into surfaces where the anchors point at nothing (a media
  viewer that doesn't even offer the arrow tool). The existing `false`
  default stays soft — the user's toggle wins in either direction — but
  `:off` (`data-connectors="off"`) now says the surface has no use for
  anchors at all: the preference is ignored and the toolbar toggle is
  hidden, because a switch that can't switch reads as broken, not as
  policy.

## [0.12.1] — 2026-08-14

Label rendering fixes, both halves of the same report ("why are there
squares around the labels?").

### Fixed

- **Text-rect fallback no longer paints a box.** Every `.etcher-text-rect`
  was created with a `stroke="currentColor"` presentation attribute. The
  injected stylesheet overrides it everywhere it is in effect, but any
  context that renders shapes without that stylesheet fell back to the
  attribute — a solid shape-coloured rectangle around every label. The
  attribute is now `"transparent"`, matching the at-rest look; the
  hover/draft/selected borders are class rules and behave exactly as
  before. Pinned by `test/text_rect_fallback_test.exs` across all five
  creation sites.

- **`Etcher.Raster` draws label text instead of an empty box.** A baked
  or SVG-overlaid render turned every text shape into a mystery
  rectangle (the bounding box, with the words missing) and every callout
  into a box on a stick. When the annotation carries its text
  (`metadata.title`, the same field the live canvas reads), Raster now
  renders real glyphs — filled, sized from the box height with the live
  canvas's ratios — for both backends, with quoting hardened so a title
  cannot escape the ImageMagick draw argument or inject SVG markup.
  Callouts keep their leader line and gain the live underline. Without a
  title the old box remains as the fallback marker.

## [0.12.0] — 2026-08-13

First round of user-testing feedback, aimed at the conventions every
comparable canvas tool has trained people to expect.

### Changed

- **Selecting a shape no longer restyles it.** The selected and editing
  states forced `stroke-dasharray` onto the shape, so selecting a solid
  line looked like it *changed* the line to a dashed one — testers read
  it as an accidental style edit, not as selection. (The orange stroke
  and fill overrides in the same rules were already dead: the shape's
  own paint is applied as inline styles, which beat class rules, so the
  dash was the entire visible effect.)

  Selection is now a blue outline traced around the vector, and the
  shape's own stroke, dash and fill are never touched. Shapes that can
  hold a fill use an SVG silhouette filter that draws the ring strictly
  *outside* the shape — the first cut used stacked drop-shadows, which
  paint behind the element, and a semi-transparent fill let the blue show
  through and visibly tinted a red shape's body. Fill-less kinds (shafts,
  markers) keep the cheap drop-shadow outline, which follows dashes,
  arrowheads and `<g>` children with no geometry to sync during drags.
  Hover is the same idea, softer, so "can select" and "is selected" read
  as one visual language. Text and callout boxes show the same blue on
  their border instead of outlining every glyph; the image ring turns
  blue to match. The dashed orange draft look is untouched — that dash
  means "still being drawn", which is a different statement from
  "selected".

### Added

- **Snap & alignment guides — off by default, togglable, saved.** While
  snapping is on and a shape's body is dragged, its
  edges and centers magnetize to the edges and centers of every other
  shape within 6 screen px, and cyan dashed guide lines show what
  aligned with what — spanning to the farthest shape sharing the line,
  so aligning a third card to a row reads as one guide through all
  three. ⌘/Ctrl held bypasses the snap ("no, I really want it 2px
  off"), a shift-locked axis is never nudged off its lock, locked
  shapes count as reference geometry (they can't move, which makes
  them the most reliable thing to align to), strip mode snaps within
  its own page only, and the guides vanish the moment the drag ends.
  Candidates are collected once at drag start, so a busy board pays
  nothing per frame beyond the comparison itself. The toggle sits next
  to the grid and connector switches in the customise menu and resolves
  like the connectors do: the user's saved choice wins in either
  direction, then the host's new `snap={true}` attr, then off — the
  pull is an acquired taste, so nobody gets it uninvited.

- **Shapes copy, cut and paste.** ⌘/Ctrl+C puts the selection on the
  real system clipboard as a JSON envelope (custom MIME type plus a
  text/plain fallback), ⌘X also deletes it, and ⌘V rebuilds the shapes
  — offset 16px so a same-board paste doesn't land invisibly under its
  source, with fresh identities so it can't collide with the original,
  each with its own undo entry, and selected on arrival (one shape
  straight into edit mode, several as a group). Because it rides the
  system clipboard, shapes travel between boards, between tabs, and
  through anything that can carry text. A real text selection or a
  focused form field always wins — ⌘C there copies words, as it should
  — and pasted content that isn't an etcher envelope falls through to
  the existing image and text handling.

- **Single-key tool shortcuts.** V cursor, H hand, D draw, M marker,
  E eraser, R rectangle, O circle, P polygon, L line, N dimension,
  C callout, T text — the tldraw/Figma dialect where the tools overlap.
  Bare keys only (a modifier means the keystroke is a chord that belongs
  to something else), consumed only when the key maps to a tool the
  board's `:tools` allowlist actually offers, and the image tool has no
  key on purpose: a keystroke opening the OS file picker is startling.

- **Alt-drag duplicates.** Holding alt when grabbing a shape drags a
  copy — the original stays put, the copy gets its own undo entry like
  ⌘D, and it conveniently snaps against the original when snapping is
  on. Alt is read at grab time: it decides what is dragged, which
  cannot change mid-gesture.

- **The keyboard basics.** Escape now steps down one rung per press —
  cancel the in-flight draft, then drop an armed tool back to the
  cursor, then release the selection — and falls through to the host
  page when there is nothing left to do. Arrow keys nudge the selection
  1 screen px (10 with shift) at any zoom, with a held key coalescing
  into a single undo entry and a single server round-trip. ⌘/Ctrl+D
  duplicates the selection (the button's tooltip has promised it since
  the button shipped) and only consumes the key when something was
  actually duplicated, so the browser keeps its bookmark shortcut
  otherwise. ⌘/Ctrl+A selects every editable shape in cursor mode.
  Holding shift constrains drawing — rectangles to squares, lines and
  dimensions to 45° steps, engaging and releasing mid-drag with the
  key — and locks a shape drag to its dominant axis.

- **Lines, arrows and dimensions take thickness, opacity and line type —
  not just color.** Selecting one and opening the params popup used to
  silently edit the *global default* while the shaft stayed 2px solid,
  because `_paramsTargetShapes` excluded the shaft kinds and their widths
  were recomputed from the board scale on every render frame — no styled
  width could have survived a pan. Now the render cases read the shape's
  style: widths live in canvas units like every other stroke (so a shaft
  thins with the drawing on zoom-out, floored so it can never vanish),
  arrowheads are sized off the shaft so a fattened line gets a
  proportionate V rather than a hairline one, and the dash pattern lands
  on the shaft only — heads stay solid, as in every comparable tool.
  Newly drawn shafts adopt the current global params, so setting the
  thickness once styles the next line, arrow and dimension alike. A shape
  with no styled width renders exactly as it always did, so untouched
  boards don't change. The popup also now hides the fill row when nothing
  in the selection can hold a fill, and converts canvas-anchored widths
  to on-screen px for display — previously a stroke drawn zoomed-in
  reported a width severalfold off.

- **A bare click places a usable shape, never a speck.** Clicking with the
  rectangle or circle tool used to either place nothing — which reads as
  the tool being broken — or, with a pixel or two of hand jitter, place a
  shape whose corners all sat within those pixels: visible as a speck,
  grabbable by nothing. A click now drops a default-sized shape centered
  on the cursor (and selected, per the item below), so click-drop-adjust
  works the way every comparable tool has trained people to expect.
  Freehand and marker taps cancel cleanly instead of committing a speck —
  a pen stroke has no default worth inventing. Both judgments happen in
  screen px, so a click is the same gesture at every zoom; the old
  image-px minimums also canceled deliberate small drags at high zoom
  (20 screen px of intent was "under 2 image px") — those create real
  shapes now. Line, dimension and callout already had their two-click
  flow; polygon stays click-per-vertex, and closing one degenerate
  (a double-click in place) still cancels cleanly.

- **Dimension and callout finish on release and ask for their label.**
  Both used a two-click flow — release armed the draft, and only the
  *next* click placed the far end. A mode with no visible affordance:
  testers read the first click as the tool doing nothing. Now pointerup
  ends the gesture like every other tool. A bare click places a
  default-length dimension centered on the point (or a callout with its
  anchor under the cursor and the text box a short hop away), and a
  press-drag-release places exactly what was dragged — dimension arrows
  from press to release, callout box centered where you let go. Either
  way the shape lands selected with its inline label editor already
  open, waiting for text — a dimension or callout without a label is a
  shape you'd only have to come back for. Lines share the machinery but
  deliberately stay label-silent: hosts that collect line titles through
  their own composer on `etcher:shape-drawn` keep their clean slate.

- **Connector anchors are off by default.** The eight bindable dots that
  appear on shape hover are an affordance for boards where people draw
  connectors — everywhere else they were eight dots appearing under the
  cursor on every shape passed over. Resolution is three layers, most
  specific wins: the user's own saved toggle (either direction, persisted
  through the prefs mechanism / usermeta), else the host's new
  `connectors={true}` attr on `<Etcher.Layer.layer>`, else off. Existing
  users who had already hidden them keep that answer; users who never
  touched the toggle get the new quiet default and can turn them on from
  the same button as before.

- **The callout placeholder's leader is a real diagonal.** A bare click
  used to park the text box a two-basePx hop from the anchor, drawing a
  leader too short to read as "a line pointing at something". The default
  box now sits up-and-right far enough that the leader rises at ≈40° —
  and it is rebuilt from the anchor at commit rather than read off the
  draft, because any pointermove between press and release (browsers
  synthesize one at the click point itself) runs the hover preview,
  which re-centers the draft box onto the cursor. Trusting the draft
  shipped every clicked callout with its box sitting exactly on the
  anchor.

- **A label's leader attaches to its facing edge.** The leader line's
  label end was pinned to the box's bottom-center — right for a label
  floating above its shape, and exactly wrong for one dragged below,
  where the leader left from the far side and crossed the text on its
  way to the shape. Each end now anchors at the point facing the other
  (the shape's nearest perimeter point, clamped onto the label's rect),
  so a label below connects from its top edge, one to the side from its
  side edge, and the classic float-above layout is pixel-for-pixel
  unchanged.

- **The label editor opens where the label will land.** Double-clicking
  a shape to name it popped the input ABOVE the shape while the typed
  label then landed centered inside it. For a shape with no label yet,
  the editor now opens centered in the shape — the same alignment the
  commit stamps — so what you see while typing is where the text stays.
  Existing labels keep their editor wherever the label actually is, and
  host-supplied labels keep their float-above default.

- **Dragging a callout label moves the label, not the whole callout.**
  A grab that lands on the text box slides only the box — the anchor
  stays pinned to what it points at and the leader stretches. Grabbing
  the leader line or the anchor dot still moves the whole shape. The
  grab region is the shrunk-to-text rendered box, so it matches what is
  drawn rather than the wider storage envelope. Selecting a callout also
  outlines its pointing parts — leader, underline, anchor dot — in the
  same blue as its box (applied per child, so the glyphs stay clean),
  and the selected box border renders solid even under the cursor
  instead of inheriting the hover dash.

- **The last label colour is remembered.** Recolouring a focused label
  (click a label, pick a swatch) now also saves that colour, and the
  next label created — on any shape, dimensions included — starts in
  it: labelling three parts of a drawing in blue no longer means
  recolouring each label by hand. Creation only, so re-editing text
  never repaints a label and an explicit colour is never overwritten;
  text and callout are untouched (their text is the shape). Persisted
  through the prefs mechanism, so it survives reloads wherever the host
  stores prefs.

- **A fresh shape is born selected.** Finishing a stroke used to drop
  back to the cursor and stop, so restyling what you just drew took a
  second click on it. `_finalizeShape` now enters edit mode on the shape
  it created: handles appear, and the thickness / opacity / line-type /
  fill controls and the color swatches target it immediately. The click
  a browser synthesizes from the drawing gesture's own release is
  swallowed by a short guard window so it cannot tear the fresh
  selection straight back down. Two carve-outs, both deliberate: the
  marker keeps its tool armed for the next stroke, and kinds with an
  `afterCreate` hook (text drops into inline typing; media inserts
  return to their dialog) keep their richer post-create state.

## [0.11.0] — 2026-08-08

### Added

- **The style controls are reachable from the `…` too.** Thickness, opacity,
  line type and fill now appear in the arrange menu on the auxiliary tier as
  well as in the style panel — so leaving them out of the compact strip hides
  them without putting them out of reach. Nobody has to turn a control back
  on in order to use it once.

- **The two toolbars meet as one control.** The auxiliary tier sits flush on
  the tool bar now, rounded only along its outer edge and a shade lighter
  than the bar below — so it reads as belonging to what is selected rather
  than as a second toolbar that happens to be nearby.

- **An edited colour sticks.** Changing a palette slot was lost on reload:
  the palette had its own persistence channel predating the preferences hook
  and nothing was wired to it. Colours save with the rest of your setup now,
  so a palette edited on one board is the palette on the next.

- **An audio card's outline scales with it.** Its 1.5px edge was the last
  fixed length left in the card, so on a zoomed-out board the outline came
  out heavier than the card it drew around.

- **Customise the toolbar and the compact panel.** A dialog under the `…`
  menu holding two trays laid out the way the toolbar is — one for the bar,
  one for the `…` menu. Drag tools between them and along the bar to order
  them, so what you are arranging looks like what you will get. Also choose
  what the narrow style strip keeps: colours, line types, fills, in any
  combination. Nothing is removed by any of it, and Reset puts it all back.

  Reordering uses SortableJS, the same drag library the rest of the site
  uses, loaded from the same pin. Etcher does not depend on it — the list
  falls back to the browser's own drag-and-drop if it cannot be fetched.

  Saved through the same hook as the rest, so a host can keep it against the
  user, the board, or both.

- **Preferences.** How you like the board set up — the background dots, the
  green connector anchors, how much of the style panel is open, your colours
  — now sticks between sessions. Saved in the browser on its own; hand etcher a
  `setPrefsAdapter` and the host stores them instead, which is the only way
  they can follow a user between devices. None of it is board content: two
  people looking at the same board can have different answers.

- **Turn the background dots and the connector anchors off.** Two switches in
  the `…` menu, beside Customise. The dots are a reading aid that reads as noise over a photo
  you are annotating; the green anchors are an affordance you only want on a
  board you are actually drawing connectors on.

- **Clicking a control no longer also hits the canvas underneath.** The style
  panel's chevron floats over the board, so pressing it while it sat over a
  pasted link opened the link as well as working the button.

- **A smaller style panel.** The chevron above it cycles three sizes: all of
  it, a narrow vertical strip of just the colours and the line types, and
  none of it. The sliders are set
  once and left, so they are the first thing to go; presenting wants the
  board and none of the chrome.

- **Red pointer.** A tool that turns your cursor into a red dot with a trail
  behind it, so you can point at things while presenting and everyone on the
  board sees where you are pointing. It draws nothing and saves nothing — let
  go of the tool and it's gone.

  The dot is held in canvas coordinates, so pointing at the corner of a photo
  is that corner for everyone whatever they have zoomed or panned to, and it
  stays the same size on every screen: it is someone's finger on the board,
  not part of the drawing.

  It sits in the toolbar proper rather than under "More tools" — it gets
  reached for mid-sentence, in front of people who are watching you look for
  it.

  Etcher owns what a pointer looks like; the host says who is pointing and
  carries the position. `etcher:pointer-moved` goes out while the tool is
  armed, and `applyRemotePointer` / `removeRemotePointer` bring everyone
  else's in.

- **Audio and video annotations.** Drop or paste an audio file and it lands as a player
  card — play/pause, title, timecode, scrub bar — drawn entirely in SVG, so it
  pans, zooms, moves, resizes and layers like any other shape. The `<audio>`
  element that plays it lives outside the overlay and is addressed by uuid;
  an `<audio>` inside a `<foreignObject>` behaves differently in every engine.

  Video shares the whole transport; only the picture differs. `<video>` can't
  be drawn into SVG except through a `<foreignObject>`, which is
  transform-buggy across engines, so frames render in a plain DOM layer
  positioned by the same transform the shapes use, under the SVG so
  annotations draw on top. Layering between the two is therefore
  all-or-nothing — no arrow can sit behind one video and in front of another.

  New `audio` and `video` kinds: `%{"x", "y", "w", "h", "href", "title",
  "duration"}`.
  Requires a host uploader — unlike images there is no embed fallback, because
  base64'd audio would put megabytes of JSON in the annotation payload on
  every save and every peer broadcast.

  **Shared playback** is a seam, not a policy. Local controls emit
  `etcher:media-command` `{uuid, action, position}`; the host broadcasts and
  hands state back via `applyMediaState(uuid, {playing, position})`, which
  corrects only past 250ms of drift and never re-broadcasts a correction.
  `etcher:media-blocked` fires when a browser's autoplay policy refuses
  `play()`, so the host can prompt for the interaction it needs.
  `mediaStates()` reports every shape's transport at once, so a host can
  answer a peer who joins mid-playback instead of leaving them silent until
  the next command.

  A dropped file **appears at once**, greyed out, labelled and with a
  progress bar, and fills in
  when the upload finishes — letting go of a file and watching nothing happen
  gave no way to tell a large file from a broken one. The placeholder stays
  out of the annotations payload until it has a source, so nothing persists
  or reaches a peer that they couldn't play, and a failed upload takes it
  away again rather than stranding a dead card.

  Both kinds resize by their corners. A video holds its proportions the way
  an image does, with Shift to stretch; an audio card doesn't, because it's a
  control rather than a picture and making it wider without making it taller
  is a reasonable thing to want.

  A video shows its controls only while pointed at (or selected) — the
  picture is the point of it, and a bar welded across the bottom permanently
  covers what you came to look at. The transport carries the current and
  total time, and hovering the scrub bar previews the moment you'd seek to.

  Files can also be **dragged onto the canvas** now, and land where they were
  dropped. Nothing handled `drop` before — not for images either — so
  dragging a file onto a board did what a browser does with an unhandled
  drop: navigated away to open the file.

  Files the browser can't play are refused *before* upload —
  `etcher:media-unsupported` — rather than transferring a large unplayable
  file in full and landing a card that never does anything. Volume and mute
  (`setMediaVolume`, `setMediaMuted`) are per-listener and emit nothing: in a
  room, turning it down for yourself is normal and turning it down for
  everyone is not.

- **Connectors — arrows that bind to shapes and follow them.** Hover a shape
  with the cursor tool and eight green dots appear on its bounding box (four
  corners, four side midpoints). Pull an arrow out of one; bring it near
  another shape and that shape's dots appear, with the nearest one
  highlighting as the arrow's head snaps onto it. Finish, and the two are
  connected — move or resize either shape and the arrow stays attached at the
  chosen points. Finished away from a shape, the end simply stays put.

  Two gestures, distinguished by what follows the press on a dot. **Drag** —
  press, move, release — commits where you let go, and is the quick way to
  join two shapes. **Route** — press and release without moving — leaves the
  arrow live and following the pointer, with each click dropping a bend so it
  can be snaked around obstacles; a click on another shape finishes it,
  double-click finishes with a free head, `Esc` or right-click abandons it.

  Selecting an arrow makes its whole path editable. The endpoints re-aim onto
  a different anchor (or off a shape, to detach). Every bend is a handle —
  drag to re-route, click to delete — and bringing the pointer near any
  segment raises a dot at that segment's middle which drags out into a new
  bend. The same pair of gestures polygons already use for vertices, and both
  are undoable. Proximity is measured to the whole segment rather than to its
  midpoint, so the dot is there before you reach a long leg's centre; it
  stays at the middle rather than tracking the pointer, which would drift it
  over the bend handles at either end.

  New `arrow` shape kind: `%{"a" => [x, y], "points" => [[x, y], …],
  "b" => [x, y], "from" => binding, "to" => binding}`, where a binding is
  `%{"uuid" => …, "anchor" => …}` or `null` and `points` holds the bends in
  order. The bindings are the source of truth and `a`/`b` are a cache
  rewritten on every render, which is what makes an arrow follow its
  endpoints through moves, resizes, undo and collab updates without any of
  those paths knowing connectors exist — and what lets `Etcher.Raster` bake
  one into a flattened image with no notion of what it's attached to.
  Deleting a bound shape leaves the arrow where it was rather than
  collapsing it.

  Connector dots are suppressed while a shape is selected, since the resize
  handles occupy the same eight points.

  Grabbing one doesn't take precision: the visible dot is small, but the
  press is accepted by a much larger invisible zone under it, which reaches
  past the shape's edge so an anchor can be approached from outside. However
  roughly you press, the arrow attaches to the exact anchor. The zone is
  clamped to a fraction of the shape's rendered size, so eight of them can't
  carpet a small or zoomed-out shape and leave nowhere to press for selecting
  or moving it.

- **A host can watch shapes while they are still being dragged.**
  `onShapesMoving(fn, onEnd)` calls `fn` once a frame with
  `[{uuid, geometry}, …]` for whatever is under the pointer, and
  `applyShapesMoving(list)` puts a peer's shapes where they have got to so
  far. Shapes are emitted for persistence when a gesture *ends*, which is
  right for storage and leaves anyone watching a collaborative board looking
  at nothing for the length of a drag and then a shape somewhere new.

  These are not edits: nothing is stored, no undo entry is made, and the
  authoritative `etcher:annotations-changed` still fires on release exactly
  as before. `onEnd` marks the gesture finished, so a host can drop what it
  was showing and wait for the real edit — an abandoned drag snaps back
  rather than leaving peers at a position nobody recorded. A host that never
  registers a handler pays one property check per render.

- **The glyph for a tool is available to draw with.** `toolBadge(key)` hands
  back the mark that already rides the local cursor while a tool is held,
  unstroked and uncoloured so a caller styles it to suit. A collaborative
  host draws it on a peer's cursor in that peer's colour, so everyone can
  see what the others are holding instead of a row of identical arrows.
  `null` for a tool with no mark, which reads as "just the arrow".

  The grabber gained a mark for this. It never needed one locally — panning
  gets the native `grab` hand — so it was the one tool that would have shown
  up on someone else's screen as anonymous.

### Fixed

- **Every shape was reseated whenever the z-order was imposed.**
  `_syncShapeOrder` called `insertBefore` on all of them, in place or not,
  and moving a node that is already where it belongs still detaches,
  re-attaches and repaints it — images re-decode. On a collaborative board,
  which re-imposes the sender's order after each remote edit, that flashed
  every shape every time anyone moved anything. Only what is out of place
  moves now, so a settled board touches the DOM not at all.

- **`patchShape` could not move a shape.** It reached style and metadata but
  not geometry, so a host applying a peer's move had to delete and re-add —
  which rebuilds the element, reloads media, and appends, scrambling the
  layering it then had to repair. Geometry is replaced rather than merged: it
  describes where a shape is as a whole, and merging would strand keys,
  keeping `from` on a re-pointed arrow or the bend points on a straightened
  line.

- **Dragging a multi-selection moved one shape and broke the group.** A
  selected shape has pointer events enabled, so a press on it lands on the
  shape's own handler and stops there — the doc-level handler that owns the
  group-move branch never saw it. The press fell through to a single-shape
  move: the rest of the group stayed put and the one pressed entered edit
  mode, which reads as the selection falling apart. That handler now runs the
  same three cases the doc-level one does — shift extends the selection, a
  press on a member drags the whole group, a press on a non-member abandons
  it. Releasing after a group drag keeps the selection, so it can be dragged
  again straight away.

- **Connector dots appeared while a group was selected.** They invite a drag
  that starts an arrow, but a press on those shapes means "move the group",
  and the two gestures begin identically. The dots are now suppressed
  whenever a multi-selection exists, and return on the next hover once it's
  dropped.

- **The style panel's fill icons were near-invisible.** Every chrome surface
  (tool bar, action bar, style panel, popups) paints on its own near-black
  background in both light and dark hosts, but none of them set a foreground
  colour — so an icon drawn in `currentColor` inherited the *host page's*
  text colour, which on a light page is near-black on near-black. Only the
  fill icons showed it; the dash icons had been hiding the problem by
  hardcoding `stroke="#fff"`. The chrome now pins `color: #fff` at the
  container, so icons are white regardless of the host's theme and anything
  added later inherits a sane colour.

- **Freehand loops lost their fill.** Adding the fill modes narrowed the
  fillable-element list to rect/circle/polygon, which quietly dropped the
  body from freehand — a `<path>` or `<polyline>` — so lassoing a region
  drew the outline and shaded nothing. Freehand is fillable again and honours
  all four modes (none / semi / solid / pattern) like every other shape.
  Markers stay hollow: a marker is a stroke, and filling one would blob a
  felt-tip scribble into a solid shape.

- **Selecting an image showed nothing — and could make it vanish.** The
  selected/hovered styles paint a stroke, a fill and a drop-shadow. None of
  the first two apply to an SVG `<image>`, and the shadow is drawn outside
  the element's box, which the rounded-corner `clip-path` added in 0.10.2
  then clipped straight off (clipping happens after filtering). So box-
  selecting an image gave no feedback at all, and left a `filter` fighting a
  `clip-path` on one element — a combination some engines fail to rasterize,
  dropping the image entirely.

  Images now opt out of those styles and get a stroked ring instead, drawn as
  a sibling that follows the image's box and corner radius. Orange when
  selected or being edited, blue on hover.

- **The colour picker opened off the top of the canvas.** Toolbar popups were
  positioned above their trigger unconditionally, which is right for the
  toolbars at the bottom of the canvas but not for the colour swatches, which
  live in the style panel pinned near the top — the picker was placed ~190px
  above the viewport's top edge and was effectively unreachable. Popups now
  open above when there's room and flip below when there isn't, clamping into
  view if neither side fits. Applies to all four (tools, colours, params,
  marker) in both canvas and strip mode.

### Fixed

- **A dimension's label is a normal label.** It was a bespoke line of text
  welded to the shaft: the words could be edited and nothing else — no
  resizing, and a colour hard-pinned to black whatever the dimension was. It
  is now the same label every other shape has, so it resizes by its corner
  handles, takes the shape's colour, and edits the same way. It stays
  magnetic to the dimension: centred on the line, and dragging it slides it
  along rather than pulling it off.

- **Text breaks the same way at every zoom.** A label that sat on one line
  zoomed in broke onto two zoomed out, on the same board, from the same text.
  Where a line breaks is a property of the label, not of how closely it is
  being looked at.

- **A label can be styled while it's focused.** Selecting a label and then
  reaching for the palette — the obvious way to recolour one — did nothing at
  all. Clicking a label puts you in label-edit mode, and from there the style
  panel had no target; worse, the click on the panel was itself read as
  clicking away, so the mode was torn down before the colour could land.

- **A label has a colour of its own.** Recolouring a shape used to drag its
  label along with it, so a dimension's line and its measurement could never
  be told apart. A label focused on its own now takes the colour itself and
  leaves its shape alone, and keeps that colour when the shape is recoloured
  later. A dimension's label defaults to black, as it always looked; every
  other label still follows its shape until given a colour.

  (Label colour had also been fixed at the moment the label was first drawn,
  so recolouring a shape left its label behind with no way to catch it up.)

- **Shapes no longer light up under a drag.** Dragging a dimension's label
  along its line, or moving anything across the board, lit up every shape the
  pointer crossed on the way — a hover outline and connector dots on each,
  drawn over the thing actually being dragged. Hover now waits until the
  button is released.

- **Connectors, play buttons and labels scale with the board.** Zooming out
  shrank the shapes but not the things drawn on and between them: arrows
  between blocks kept their weight and their arrowheads, a play button
  outgrew the card it sits in, and a shape's title held its size until it was
  the largest thing on screen.

  These were all lengths written as on-screen pixels — a padding, a font
  floor, an arrowhead — which are right at 1:1 and know nothing about zoom.
  The clamps mattered as much as the sizes: a floor like "no smaller than 7px"
  exists to keep a deliberately small card usable, and once the board is
  zoomed out it wins every comparison and the card stops shrinking.

  An audio or video card is now a single rigid design: every length in it —
  padding, corner radius, play disc, scrub bar, text — is a fixed proportion
  of the card, so at any size it is the same card scaled. It had been drawn
  with corners squared off and its scrub bar reduced to a hairline, because
  those clamps were held in screen pixels while the card around them grew.

  Dimensions scale with the board too, as one object: shaft, arrowheads,
  label and the halo behind it. A dimension had kept its full size on a
  zoomed-out board, so its measurement ended up the largest thing on screen.
  It is drawn at the same weight connectors are, so the two match side by
  side.

  Every connector on a board is drawn at the same weight. Nothing about an
  individual arrow — its length, how far apart its shapes are, which shapes
  they are, the zoom it was drawn at, or whether its head snapped to an
  anchor — can make two arrows look different from each other. The weight is
  taken from the board's own scale rather than a fixed number of canvas
  units, which would come out invisible on one board and enormous on another,
  since a board's coordinates depend on the zoom its content was added at.

  Two things deliberately do NOT scale. An audio card still drops its title
  and timecode below a fixed on-screen height, because that is a question of
  whether there is room to read them. And a connector's stroke keeps the same
  minimum width every other line has, so a zoomed-out board still shows its
  arrows.

- **The board no longer breaks when you rotate the canvas.** Rotating turned
  each shape's *position* correctly but left the shape itself facing the way
  it always had: pictures stayed upright inside sideways boxes, labels ran
  across the drawing rather than along it, and media players kept their bar
  welded to the screen's bottom edge instead of the picture's. Rotating now
  gives you the same picture, turned.

  Separately, every line on a rotated board rendered far too thick — around
  fourteen times, at the zoom this was found at. The overlay works out how
  much a canvas pixel is worth on screen by projecting a unit vector, and it
  was reading only one axis of the result. At 90° and 270° that axis is zero,
  and the guard behind it substituted a scale of 1, so stroke widths, hit
  tolerances and default text boxes were all computed in raw canvas units.
  The same probe had been copied into four places; there is now one.

### Changed

- **Stroke widths scale with the canvas.** A line was a fixed on-screen
  thickness at every zoom, so zooming out left every outline sitting on top of
  the shape it outlined — a 2px line around a 50px box reads very differently
  from a 2px line around a 500px one. Widths are now stored in canvas units
  like a marker's already were, so a line keeps the weight it was drawn with
  relative to the drawing.

  Widths saved before this are on-screen values authored at a zoom nobody
  recorded, so they're anchored to the zoom they're first painted at: the
  shape looks exactly as it did, and scales from there. Reading a stored `2`
  as 2 canvas units instead would render it at a fifth of a pixel on a
  zoomed-out board. The conversion is marked on the style, so it happens once
  and travels to peers on the next edit rather than being redone forever.

- **The marker draws a better line.** Three changes, none of which alter what
  a stroke stores:

  - **Every pointer reading is used, not one per frame.** A pointer is
    sampled far faster than frames are delivered and the extra readings are
    batched into the event that lands each frame; taking only that one turned
    a fast stroke into a polygon of frame-length straight segments — the
    faster you drew, the more angular it got. Coalesced events are now
    consumed in full.
  - **Input is filtered before it becomes a sample.** The spline passes
    exactly through what it's given, so hand tremor and a mouse's
    integer-pixel steps were drawn faithfully as wobble. An exponential
    filter (perfect-freehand's "streamline", at the same default) smooths
    them out, and the stroke is pinned to the real release position so the
    filter's lag can't leave it short.
  - **The spline no longer loops at sharp corners.** Catmull-Rom with uniform
    knot spacing overshoots wherever consecutive samples are unevenly spaced
    — which is what a hand decelerating into a turn produces — putting a
    small knot at every corner. It now uses centripetal spacing, which is
    provably free of cusps and self-intersections.

  Sampling is also keyed to screen distance rather than image distance, so a
  stroke has the same fidelity at every zoom, and stored coordinates keep one
  decimal instead of rounding to whole image px, which visibly stair-stepped
  strokes drawn while zoomed in.

- **Middle-button presses pass through to Fresco**, so its middle-drag pan
  (new in Fresco 0.11) works over annotations and their handles rather than
  only over blank canvas. The overlay swallowed every press to stop a drawing
  or handle drag from also panning the canvas underneath; that reasoning only
  ever applied to the left button. Every handle drag now ignores non-primary
  presses too.
- `Etcher.Raster` renders the new `arrow` kind — the routed path as a
  polyline plus a head at `b`, oriented along the final segment and clamped
  so a very short connector still reads as an arrow.
- The V-arrowhead maths behind `dimension` moved into a shared helper now
  that connectors draw one too. No visual change to dimensions.

## [0.10.2] — 2026-08-04

### Changed

- **Image shapes render with rounded corners**, matching the link preview
  cards a pasted URL turns into — a photo and a card sitting side by side on
  a board now round the same amount instead of one being square.

  The radius is a fraction of the image's shorter *rendered* side (4.5%,
  clamped to 2–16px) rather than a fixed number of pixels, because the
  overlay draws in container pixels and re-renders on every pan and zoom: a
  constant 8px reads as a rounded button on a board zoomed out far enough
  that an image is 56px across, and disappears entirely once you zoom in.
  Applied as a `clip-path: inset(… round …)` on the `<image>` element, so
  there's no per-shape `<clipPath>` rect to keep in step with the geometry.
  Covers every image on the layer — pasted, uploaded, and the local preview
  shown while an upload is still in flight.

## [0.10.1] — 2026-08-04

### Fixed

- **Strip-mode chrome was invisible once the reader scrolled.** In strip mode
  the layer's container *is* the scrolling element, so absolutely positioned
  chrome scrolls away with the content. 0.4.1 solved that for the tool bar
  with `.etcher-toolbar[data-strip] { position: fixed }`; 0.10.0 added the
  action bar, style panel and style trigger, stamped two of them `data-strip`
  and gave none of them the rule. They stayed `absolute`, so the action bar
  and panel drifted off the top of the viewport by exactly `scrollTop`, and
  the panel's `top: 12px` parked it at the top of the entire chapter.

  All four surfaces now carry both the marker and the rule. Positioning was
  the subtler half: `_positionActionBar` and `_positionStyleChrome` computed
  container-relative offsets, which are correct for `absolute` chrome but
  wrong for `fixed` chrome by however far the strip sits from the viewport
  origin — and right *by accident* when it sits at 0,0. Both now ask
  `_chromeOrigin/0` which space to emit, so canvas mode keeps its
  container-relative maths and strip mode gets viewport coordinates. The
  compact popup's `bottom` follows the viewport rather than the container
  height, and the docked panel's inset is measured from the container's rect
  so it pins to the strip's corner rather than the window's when the strip
  doesn't fill the screen.

  Covered by `test/js/strip_chrome_test.js`, in which every case places the
  strip away from the viewport origin — the arrangement that tells the right
  answer from the wrong one, and the one container-relative maths hides.

## [0.10.0] — 2026-08-04

### Added

- **`setImageUploader(fn)` — hand image files to the host instead of
  embedding them.** `fn(file, ctx)` returns a Promise of a URL, which becomes
  the shape's `href`. Covers every path that yields a file: paste,
  drag-drop, and the built-in picker. `window.Etcher.imageUploader` sets the
  same thing for every layer; the per-layer one wins.

  Worth setting whenever the annotation list is persisted over a socket.
  Without it a pasted screenshot lives in the shape as a base64 data URL,
  and since the whole list is re-emitted on every edit, that image is re-sent
  in full each time anything changes — two or three of them push ordinary
  edits past a socket frame limit, where they fail silently.

  A pasted image is now placed **immediately** and uploads behind it: the
  shape persists from the first frame with position, size and layering
  intact, drawing a local full-resolution preview while a reduced copy (up
  to 1600px, ~400KB budget) stands in as the saved `href`. So it survives a
  reload mid-upload, shows up for peers, and stays usable if the upload never
  completes. If the uploader rejects, throws, or resolves to a non-string,
  Etcher falls back to embedding: a failed upload should cost bytes, not the
  user's paste.
- **`setLinkUnfurler(fn)` — pasted URLs become preview cards.** `fn(url, ctx)`
  returns a Promise of `{svg, width, height}`; Etcher rasterises it and
  places it as an image shape carrying the URL in `metadata.link`. Etcher
  can't build one itself — reading a page's OpenGraph tags means fetching
  it, which the browser blocks cross-origin and which needs answering for
  anyway (SSRF, size caps, timeouts) somewhere with a server.

  A URL is settled *before* anything is drawn — nothing goes on the canvas
  while the unfurl runs, and a status line reads "Link detected — building
  preview…" until the card is ready. No unfurler, or a rejection, and the
  URL is pasted as text instead.

  Under the cursor tool a click selects the card and a **double-click**
  opens the link; under the grabber a single tap opens it. Dragging under
  either moves the card or pans the canvas and never opens anything.
  Selecting a card shows a `⋯` in its corner with **Open link** and **Edit
  link…**, the latter rebuilding the card in place so a mistyped address
  doesn't cost its position.
- **Text paste.** Pasting text inserts an ordinary text shape — double-click
  to edit, corners to resize, takes the active colour. Images win when the
  clipboard carries both, which is the usual case copying from a web page.
- **Shape labels.** Double-click any shape to add or edit a label
  (`metadata.title`); it starts centred inside the shape. The style panel
  gains alignment presets (`metadata.title_align`) giving the nine anchors
  inside the shape's box, plus a *float* control for the original
  above-with-a-leader placement. Dragging or resizing a label returns it to
  free positioning.
- **`"none"` line style and `"pattern"` fill.** Fill modes are now
  none / semi / solid / pattern (45° hatch) and line styles solid / dashed /
  dotted / none. "No line" only takes effect where the body is painted — a
  shape with neither stroke nor fill can't be seen, and an invisible shape
  can't be clicked back into existence.
- **Z-order actions** — bring to front / forward / backward / send to back,
  in the action bar's `⋮`, with tap-cycling to reach a shape underneath
  another.
- **Paste button** in the action bar, for touch devices with no ⌘V to press.
  Reading the clipboard on demand needs a secure context and permission;
  refused or unsupported, it says so rather than doing nothing.

### Changed

- **The toolbar is three surfaces instead of one.** A bottom bar of
  essentials (cursor, grabber, freehand, eraser, line, text, callout, image)
  plus a "last used" slot and a `[⋯]` grid for everything else; a floating
  **action bar** above it (undo / redo / delete / duplicate / paste, with
  arrange behind `⋮`); and a **style panel** docked right, which is where
  the colour swatches now live.

  On a narrow container the style panel collapses into a button beside the
  tool bar and opens as a popup — decided on the container's width, not the
  viewport's, since a layer can be embedded in a column on a wide page.
- **Resizing an image keeps its proportions.** A corner drag scales by
  whichever axis you pulled further and leaves the opposite corner fixed;
  hold **Shift** to stretch freely. The lock is against the aspect the shape
  had when the drag started, not the file's natural one, so a deliberately
  stretched image keeps the shape you gave it.
- **Text, callout and label glyphs no longer carry a white halo.** A 2–3px
  stroke under every letter was holding contrast over photographs; on a
  canvas it read as an outline on the type and thickened small text into
  mush. The dimension label keeps its halo, where it masks the shaft line
  running behind the number.
- **Anything pasted arrives selected with the cursor tool active**, ready to
  move or scale without another click and without putting down whatever tool
  was being held.

### Fixed

- **Dotted strokes were invisible on shapes.** A zero-length dash paints
  nothing under the default `butt` linecap; markers only looked right
  because their own CSS already rounded caps.
- **The toolbar collapsed a button late.** It measured itself with
  `scrollWidth`, which reports the client box for a flex row sized by its own
  content — 448 against a rendered 490 — and reset the `[⋯]` trigger to
  hidden just before measuring, though `_syncToolsPopup` turns it straight
  back on.
- **A shape whose fill was set to "none" could never get its colour back**:
  switching to none wrote `fill: none` onto the element and the params path
  never touched colour again.
- **A dragged label came back as two lines.** The width-fit font size is
  computed as if text width were linear in font size, and hinting makes it
  slightly not, so fitted text could land a hair over the available width and
  wrap.
- **Label resize handles didn't follow an alignment change**, leaving them
  behind until title-edit mode was toggled off and back on.

## [0.9.0] — 2026-07-21

### Added

- **`image` shape kind.** Annotations can now be images. An image shape is
  `{kind: "image", geometry: {x, y, w, h, href}}` where `href` is any image
  URL (a `data:` URL works, so a pasted/dropped image needs no upload). It
  renders as an SVG `<image>` positioned like a rectangle box
  (`preserveAspectRatio="none"`, so a corner-drag scales it freely) and
  reuses the rectangle's box geometry everywhere else — move, four-corner
  resize, hit-test, bounding box, and selection handles all work with no
  new interaction code. `href` rides inside `geometry`, so it travels with
  the shape through `addShape`, the `etcher:annotations-changed` emit, and
  the persisted extensions map. Add one via the layer API:
  `window.Etcher.layerFor(id).addShape({kind: "image", geometry: {x, y, w, h, href}})`.
  Images carry no stroke/fill styling.
- **`:image` toolbar tool.** Add `:image` to `<Etcher.layer tools={[...]}>` and
  the toolbar gains a photo button. It's a one-shot action, not a drawing
  mode: clicking it inserts an image without changing the current tool. Two
  ways to source the image, via the new `image_source` attr:
  - `:file_picker` (default) — opens the OS file picker and inserts the chosen
    file as a `data:` URL. Zero host code.
  - `:custom` — emits `etcher:image-insert-requested` (a LiveView hook event
    **and** a bubbling DOM `CustomEvent`) so the host opens its own uploader /
    media modal, then calls `layerFor(id).insertImage(href, opts)` with the
    result. Inserted images are auto-sized (longest side scaled to 800 canvas
    px) and centered on the viewport (or `opts.at`).
- **Paste-to-canvas, on by default.** Pasting an image (⌘/Ctrl-V) onto the
  canvas inserts it at the viewport center — no `:image` tool required.
  Pastes into a focused text field (including Etcher's own text editor) are
  left alone. Disable per-layer with `paste_images={false}`.
- **Layer API for image insertion + coordinates**
  (`window.Etcher.layerFor(id)`): `insertImage(href, opts)` places an image
  (`opts.at = {x, y}`, `opts.width`/`height`/`maxSide`), `openImagePicker()`
  runs the built-in file picker, and `screenToImage`/`imageToScreen`/
  `viewportCenterImage` expose the Fresco handle's screen ↔ image round-trip
  so hosts can place shapes under the cursor or at the viewport center.

## [0.8.2] — 2026-07-20

### Fixed

- **Circles were invisible when drawn on a rotated canvas.** The circle
  renderer computed its screen radius from only the x-component of the
  projected edge point (`rp.x - c.x`). At 90°/270° an image-x offset
  projects to a screen-*y* offset, so that difference collapsed to ~0 and
  the `<circle>` rendered with radius 0 — the shape existed and hit-tested
  correctly, it just didn't paint until you rotated back to 0°/180°. Now
  uses the full projected distance (`hypot(rp.x-c.x, rp.y-c.y)`), which
  equals `r × scale` at any rotation. Same fix applied to the circle
  edge-anchor helper (handle/title placement). Other shapes were already
  correct: strokes/polygons/lines/dimensions project every point, and
  rect/text/callout use axis-aligned corner bboxes that stay valid under
  90°-snapped rotation.

## [0.8.1] — 2026-07-19

### Changed

- **Allow fresco 0.10.x** (`~> 0.10.0` added to the version constraint).
  Fresco 0.10.0 adds a counter-clockwise rotate button + `rotateLeft` /
  `rotateRight` handle helpers; it's backward-compatible with the handle
  API Etcher uses.

## [0.8.0] — 2026-07-16

### Added

- **Fresh draws are undoable.** Committing a shape now pushes a `create` op
  onto the history stack — undo deletes the just-drawn shape, redo recreates
  it from a snapshot (same machinery as bulk-delete, inverted). Previously a
  draw left no history entry at all: the undo/redo buttons stayed disabled
  and ⌘Z did nothing until the first drag, edit, or delete.
- **Per-tool mouse cursors.** While a drawing tool is armed, the pointer is a
  small crosshair (the hotspot) with the tool's glyph badged bottom-right,
  double-stroked white/black so it stays legible over any imagery. Data-URI
  SVG cursors with plain `crosshair` as the fallback; applied in both canvas
  and strip modes. The grabber keeps `grab`.

### Changed

- **Tool icons redrawn to match what the tools do.** Marker is now a felt-tip
  marker leaving an ink trail (was a paint brush); Eraser is an eraser wedge
  (was a trash can — the trash stays on the tooltip's delete button, where
  deletion is what happens); Freehand is a hand-tilted half-circle stroke
  with node dots at both ends, a faint dashed closing edge, and a
  half-transparent fill — freeform draw, selection region, and editable
  nodes in one glyph. Freehand/marker tooltips now spell out the
  editable-curve vs ink-stroke distinction.
- **`etcher:shape-drawn` payload now carries `fresco_id`** like every other
  pushed event, so hosts rendering two viewers on one page can route it.
  Additive — existing `%{"uuid" => _, "kind" => _}` handler clauses still
  match.
- **Cursor tool shows the plain arrow while annotating.** Fresco's `grab`
  cursor leaked through even though Etcher locks drag-pan in cursor mode
  (drag means box-select / shape-move); `grab` returns when the toolbar
  closes.
- **Allow fresco 0.9.x** (`~> 0.9.0` added to the version constraint).
  Fresco 0.9.0 is backward-compatible with the handle API Etcher uses.

### Fixed

- **Marker strokes can be moved.** `_translateGeometry` had no `"marker"`
  case, so dragging a marker ran the whole move interaction but returned the
  geometry unchanged. Markers now translate their points like other strokes;
  covers single drags and multi-selection group moves.
- **Body-dragging a node-based freehand no longer destroys it.** The same
  translate path replaced `{nodes: …}` geometry with an empty points array;
  nodes now shift their anchors (`hIn`/`hOut` are anchor-relative and stay
  untouched).
- **Freehand strokes are selectable again.** The hit-test treated freehand as
  a closed polygon (ray-casting only) — a drawn line encloses near-zero
  area, so clicking directly on the stroke never hit: no edit handles, no
  move, no pen editor. Freehand now hits by proximity to the curve first
  (the marker's test, which already flattens node geometry), with the
  interior test kept so closed loops still respond to clicks inside.
- **Undo/redo of deletes keeps `image_idx` / `image_id`.** Bulk-delete
  snapshots dropped the image tags, so a redo-after-undo revived shapes
  untagged on strips and multi-image canvases (breaking per-page routing and
  visibility toggling).

## [0.7.2] — 2026-07-06

### Changed

- Allow **fresco 0.8.x** (`~> 0.8.0` added to the version constraint). Fresco
  0.8.0 is backward-compatible with the handle API Etcher uses — no code
  changes required; this only widens the dependency so consumers can adopt it.

## [0.7.1] — 2026-06-25

### Fixed

- **`Etcher.Raster` now renders marker and vector-freehand strokes.** `0.7.0`
  skipped the `marker` kind entirely and only matched legacy point-based
  `freehand`, so strokes from the marker tool — and from the current
  vector-freehand tool, which persists cubic-bezier `nodes` rather than raw
  `points` — were dropped from baked output (e.g. annotated thumbnails). Both
  now flatten to a polyline; node-based strokes are subdivided the same way the
  canvas does (mirrors `_freehandFlatten`), so a curved stroke reads as a curve,
  not a chord.

## [0.7.0] — 2026-06-25

### Added

- **`Etcher.Raster` — server-side rendering of annotations.** A pure,
  dependency-free counterpart to the browser overlay: turns persisted
  `extensions.etcher` geometry into either ImageMagick `convert -draw`
  arguments (`to_draw_args/2`, to bake shapes into a raster — e.g. an
  annotated thumbnail) or a standalone `<svg>` string (`to_svg/2`, an
  `object-cover`-aligned overlay). Single source of truth for "geometry →
  drawn shape" on the server, mirroring the README wire format; accepts
  string- or atom-keyed maps and skips unsupported/malformed shapes.
  `primitives/1` exposes the normalised primitive list for custom backends.

## [0.6.6] — 2026-06-06

### Added

- **Re-hydrate on Fresco `setSources`.** When a `<Fresco.canvas>` swaps its
  image set in place (Fresco 0.7's `handle.setSources`, which also fires a
  `sources-changed` event), the overlay now rebuilds from the new
  `extensions.etcher`: it tears down the current shapes + interaction state
  (edit mode, selection, tooltip, undo/redo), re-renders the new
  annotations, re-seeds the per-canvas palette from
  `extensions.etcher.colors` (the `:colors` attr still wins), and re-emits
  `etcher:annotations-changed` for consumer save handlers. Without this,
  chapter N's shapes lingered on chapter N+1's images. Per-shape `readonly`
  flows in naturally via the new annotations array. No-op on Fresco < 0.7
  (the event never fires) and in strip mode (the event is canvas-only).

### Changed

- Widen the Fresco dependency to
  `~> 0.5.9 or ~> 0.6.0 or ~> 0.7.0` so consumers can pull Fresco 0.7, where
  `handle.setSources` lives.

## [0.6.5] — 2026-06-05

### Added

- **`:line_params` attr + `etcher:line-params-changed` event.** Seeds the
  layer's global stroke defaults (`width` / `opacity` / `dash`) on mount —
  any missing key falls back to the built-in default (`2` / `1` / `solid`)
  — and echoes any change made via the Parameters popup *with no shape
  selected*, so consumers can persist per-user line defaults exactly the
  way `:colors` / `etcher:colors-changed` works. Editing a *selected*
  shape's style keeps flowing through `etcher:annotations-changed`
  (unchanged) and does not fire this event. New `getLineParams()` /
  `setLineParams(map)` layer-instance methods; like `setColors`,
  programmatic `setLineParams` does not fire the change event. New optional
  attr defaults to `nil` → identical to prior behavior.

## [0.6.4] — 2026-06-05

### Fixed

- **Strip mode: freehand / marker strokes that cross an image boundary no
  longer teleport.** Points captured while the cursor was over a later
  image came back in that image's local coordinates (y reset near 0) but
  were stored in the starting image's space, so the line snapped back to
  the top. Cross-image points are now translated into the starting image's
  coordinate space, so the stroke keeps drawing across the seam — it stays
  anchored to the starting image and extends over the following images via
  the overlays' `overflow: visible`. Bounded shapes (rectangle / circle /
  text / dimension / line) still clamp to their starting image.

## [0.6.3] — 2026-06-05

### Changed

- **Marker strokes are stored far more compactly.** A marker now keeps a
  sparse set of RDP-simplified, whole-pixel control points and renders as a
  Catmull-Rom spline through them, instead of a dense smoothed polyline. The
  spline supplies the smoothness, so the result looks the same (smooth,
  following the stroke) while the stored point set shrinks ~5–10× per stroke
  — meaningful for pages with many marker annotations. Markers from earlier
  versions still render. Control-point density is tunable via `SIMPLIFY_PX`
  in `_smoothStroke`.

## [0.6.2] — 2026-06-05

### Changed

- **Markers draw as smoothed point strokes instead of fitted bezier
  curves.** A marker now keeps the path you actually drew (pixel-accurate)
  and gets a light cleanup on release — a small RDP denoise plus Chaikin
  corner-cutting — so finger / mouse jitter reads as clean curves while
  still following the stroke. Markers stay fully styleable (color /
  thickness / opacity / dash) and selectable (click or box-select), but no
  longer expose the bezier pen editor; reshaping a marker by dragging
  anchors / handles isn't supported. Freehand keeps its fitted, node-
  editable vector curve. Markers drawn in 0.6.0–0.6.1 (stored as `nodes`)
  still render. Smoothing strength is tunable via `_smoothStroke`.

### Fixed

- `_shapeBBoxImagePx` flattens both stroke formats, fixing box-select and
  bounding-box math for point-based markers and legacy `{points}`
  freehand (it previously read `.x` / `.y` off `[x, y]` tuples → `NaN`).

## [0.6.1] — 2026-06-05

### Added

- **`readonly` annotation flag.** An annotation with `readonly: true` — a
  top-level field alongside `uuid` / `kind` / `geometry` / `style` /
  `metadata`, defaulting to `false` — still renders and responds to hover
  and tooltip-pin, but skips edit mode, drag-to-move, color pickup, the
  tooltip's delete button, the eraser, marquee + shift box-select, and the
  pen editor. Clicking a locked shape in annotation mode pins its tooltip
  (the browse-mode behavior) instead of selecting it.
  `setShapeReadonly(uuid, bool)` flips the lock at runtime. The flag is
  **render-only** — it's never echoed in `etcher:annotations-changed`, so
  consumers recompute it from their own ownership data each render — and
  the `.etcher-shape` element carries `data-readonly="true"` for styling.
  It's a generic per-shape lock: Etcher has no user/ownership model, and it
  is **not** a security boundary — keep your server-side filter on save.

## [0.6.0] — 2026-06-04

### Added

- **Freehand is now a vector curve tool with a pen editor.** A stroke is
  simplified (Ramer–Douglas–Peucker) and fitted (Schneider's algorithm,
  the one Paper.js uses) into a sparse run of cubic-bezier nodes on
  release, stored as `geometry.nodes` and rendered as an SVG `<path>`.
  Selecting a stroke opens the editor: drag **anchors** and their
  **bezier handles**, **double-click the curve** to insert a node, select
  a node and press **Delete** to remove it, **double-click an anchor** to
  toggle corner (independent handles) ⇄ smooth (mirrored, equal-length
  handles). Legacy `{points}` freehand still renders.
- **Marker tool** — a freeform stroke rendered thick, opaque, round-capped
  in the selected color, with the same simplify-and-fit pipeline and full
  pen-editor parity. Each stroke carries its appearance
  (`color` / `width` / `opacity` / `dash`) in `style`; thickness is
  zoom-anchored (scales with the image like ink). The tool stays armed for
  several strokes in a row.
- **Grabber (hand) tool** — pan-only navigation, like Photoshop/Affinity.
  The overlay stays click-through so a drag pans Fresco, and shape
  hover/selection is suppressed while it's active. Grouped beside the
  cursor.
- **Marquee box-select on the cursor tool.** Drag empty canvas to select
  every shape the marquee touches (Shift extends the group); the group
  feeds the existing multi-select move / delete. Drag-pan is locked in
  cursor mode (panning now lives on the grabber); wheel/pinch zoom still
  work.
- **Parameters button** (line thickness / opacity / dash) replaces the
  palette `[⋯]`. It sets the global default for every new stroke shape
  (rectangle, circle, polygon, freehand, marker); with a shape — or a
  multi-selection — selected it edits those live, with undo.
- **Multi-selection styling** — color and line params apply across a
  box/shift selection at once.
- **Color pickup on select** — selecting a shape switches the toolbar's
  active color to that shape's color (activating a matching swatch, or
  eyedropping into the active slot).

### Changed

- **The palette `[⋯]` is now the Parameters button; the hue picker opens
  from the swatches.** Click the active swatch again, or double-tap any
  swatch, to edit that color. The colors popup still holds the hue ring,
  presets, and overflowed slots.
- Shape tooltips are suppressed while the marker tool is active so they
  don't sit over what you're drawing.

### Fixed

- Markers no longer collapse to a 3px line on hover/select (thickness is
  applied as an inline style so the state-class rules can't override it).
- The pen editor's anchors, handles, and tethers recolor live when the
  shape's color changes, instead of waiting for a reselect.
- Clicks on Etcher's own toolbar / popups no longer clear the selection or
  drop a shape out of edit mode (an empty-canvas press was being read as a
  box-select).
- `_shapeBBoxImagePx` for polygons read `.x` / `.y` off `[x, y]` tuples and
  produced a `NaN` bbox — used by box-select and multi-image routing.

## [0.5.5] — 2026-06-03

### Changed

- **Toolbar overflow now splits space evenly between the tools and the
  color swatches.** The old lockstep collapse left the drawing tools
  with the lion's share (~70/30); the bar now sheds whichever group is
  currently wider, converging to a ~50/50 split as it narrows. Each
  group always keeps its selected item.
- **Undo / redo collapse as a single unit.** They sit inline whenever the
  bar fits, but the moment it runs short both fold into the tools `[⋯]`
  popup together — before any individual tool — and pop back out as a
  pair when there's room again.
- **The colors `[⋯]` wears a palette icon** instead of the generic
  overflow dots, so it reads as the picker.
- A 32px gutter is kept on each side: the bar collapses a control into
  the menus before reaching the viewer edges rather than touching them.

### Added

- **Overflowed color slots are reachable in the colors popup.** When the
  customizable swatches don't all fit on the toolbar, the collapsed ones
  appear in a row above the preset colors; picking one selects it (it
  pins back onto the bar) without closing the picker.

### Fixed

- **The colors popup stays open until an outside click.** Choosing a
  preset or an overflowed slot, or dragging the hue ring / lightness
  slider, no longer dismisses it — only clicking outside (or re-toggling
  the trigger / exiting annotation mode) closes it.

## [0.5.4] — 2026-06-03

### Added

- **Fixed editable color slots + `colors-changed` save hook.** Replaces
  the MRU recent-colors model with 5 fixed, editable slots: clicking a
  slot selects it; editing via the hue picker / popup presets overwrites
  that slot in place (no reordering, no localStorage). The palette seeds
  per-layer from the new `:colors` attr on `Etcher.layer`, then
  `extensions.etcher.colors`, then presets. Every committed edit fires
  `etcher:colors-changed` on two channels (LiveView `pushEvent` +
  bubbling `CustomEvent`) so the consumer owns persistence — Etcher
  stores nothing. Adds `getColors` / `setColors` / `setSlotColor` to the
  layer API.

### Fixed

- **The colors `[⋯]` is now always visible.** It's the permanent entry
  to the hue-wheel picker, not a swatch-overflow indicator, but it was
  gated on `.is-active` (overflow) — so when the palette fit inline it
  vanished, leaving hosts (e.g. PhoenixKit's media browser) with no way
  to open the picker. The tools `[⋯]` stays overflow-gated and now lights
  only when a tool is actually hidden (never for undo/redo alone), via a
  `_computeToolbarOverflow` / `_syncToolsPopup` split.

## [0.5.3] — 2026-05-28

### Fixed

- **Strip mode silently dropped shapes on pages appended after mount.**
  `_onResize` (the universal re-sync path wired to window `resize`,
  `orientationchange`, and the strip's `image-loaded` event) refreshed
  layout for existing overlays but bailed for pages added to the
  container after the initial `_buildStripOverlays` pass. Multi-
  chapter infinite-scroll readers that fetch the next chapter's
  `<img>`s on demand were the canonical break: drawing tools fell
  through (no overlay to receive the gesture) and `addShape` /
  `addShapes` for the appended pages rejected with
  `[Etcher] addShape: strip mode requires a valid image_idx. …`.
  `_onResize` now builds overlays for newly-discovered pages.
  Extracted a single `_buildStripOverlay(page)` helper shared by
  mount-time iteration and the post-mount resync.

### Added

- **`layer.refreshPages()`** — public strip-mode method to force the
  same re-sync the window-`resize` / `image-loaded` listeners use.
  Useful for consumers that hydrate the next chapter's annotations
  immediately after appending its `<img>`s and want overlays in place
  before the first `addShape` call, rather than leaning on the
  synthetic-resize side-channel. No-op on canvas hosts.

## [0.5.2] — 2026-05-28

### Fixed

- **Shape hover/click inside daisyUI `.modal-open` host.** When Etcher
  was rendered inside a `<div class="modal modal-open">`, the doc-level
  `isInputOwner` gate matched the surrounding modal and short-circuited
  hover, click, double-click, and outside-click for every shape kind
  that relies on the global doc-fallback (rectangle, circle, polygon,
  freehand, callout, line shaft). `text` and `dimension` were unaffected
  because their per-element listeners bypass the gate. The check now
  ignores input-owner ancestors that **contain** the layer's own overlay
  — only ancestors layered *over* the Etcher canvas still suppress
  interaction, restoring the original intent.

## [0.5.1] — 2026-05-25

### Added

- **`layer.shapeAt(pt)`** — public hit-test API. Returns the top-
  most shape descriptor (`{uuid, kind, geometry, image_idx?,
  image_id?, style, metadata}`) under `pt`, or `null`. Strip
  handles take `pt = {imageIdx, x, y}` in source-pixel space;
  canvas handles take `pt = {x, y}` in canvas-pixel space.
  Wraps the existing internal `_shapeAt` so consumers wiring
  custom tap-zone navigation (left-third = previous page,
  right-third = next page, sidebars, mini-maps) can defer to
  Etcher's per-kind hit-test instead of re-implementing one per
  shape kind (rectangle / circle / polygon / freehand / …).
  Pairs with `fresco 0.6.3`'s suppress-tap fix — most consumers
  don't need this if they rely on `data-fresco-suppress-tap`,
  but custom tap handlers that bypass Fresco's tap-bus do.

### Compatibility

- Pure additive — no existing API changed.

## [0.5.0] — 2026-05-24

Deep-linking release. Collapses the ~60 lines of consumer JS each
"find this annotation in context" flow used to need (poll for the
shape, scrape DOM data-attrs for the host image, translate coords,
call the right handle method, optionally flash the shape) down to
a single `layer.revealShape(uuid, { pulse: true })` Promise.

### Added

- **`layer.getShape(uuid)` / `layer.getShapes()` carry the host-
  image identifier.** The returned descriptor now includes
  `image_idx` (strip mode) or `image_id` (canvas multi-image)
  when applicable — either field is present iff that handle mode
  is in use; both omitted for single-image canvas. Consumers
  routing UI to a shape no longer need to scrape
  `data-image-idx` / `data-image-id` off the SVG. Fully additive
  to the existing `{ uuid, kind, geometry, style, metadata }`
  shape.
- **`layer.revealShape(uuid, opts)` is now Promise-returning** and
  polls for late-mounted shapes (chapters that hydrate on scroll,
  async annotation backfills) for up to `opts.timeout` ms
  (default `10000`). Resolves with
  `{ uuid, image_idx?, image_id?, scrollTop?, cameraBounds? }`
  as soon as the underlying scroll / `fitBounds` call has been
  issued; rejects with `{ reason }` on timeout or handle failure.
- **`align` option** on `revealShape` for strip mode:
  `"center" | "top" | "bottom"` (default `"center"`). Lets
  callers pin the shape to a specific edge of the viewport — e.g.
  align to top when a fixed bottom comment-modal would otherwise
  occlude the shape.
- **`pulse` option** on `revealShape`: a brief halo flash
  (`.etcher-shape--pulse` keyframe animation, 1.5s default,
  configurable via `pulseDuration`). Helps users spot the just-
  navigated-to shape against a busy page.
- **`etcher:shape-revealed` DOM event** fires on the layer host
  with the same payload as the resolved Promise. LiveView hooks /
  consumer event-bus listeners can react to reveals without
  owning the Promise — useful when the deep-link handler lives
  somewhere other than where `revealShape` was called.

### Docs

- New **Coordinate spaces** section in `Etcher.Layer` moduledoc
  explaining the strip-mode source-pixel vs canvas-mode canvas-
  pixel distinction. Consumers persisting shape positions outside
  of Etcher (mini-maps, server-side analytics, deep-link routes)
  need to know which space their geometry is in. The "Programmatic
  API" section now shows the descriptor shape with `image_idx` /
  `image_id` and the `revealShape` Promise + pulse pattern.

### Compatibility

- `layer.revealShape` returning a Promise instead of a boolean is
  the one consumer-visible change. Callers that did
  `if (handle.revealShape(uuid)) { ... }` will hit the truthy-
  Promise gotcha — a Promise is always truthy. In practice the
  only caller in the wild is consumer deep-link code, and the
  Promise return is the actual asked-for change. Migrate to
  `revealShape(uuid).then(...)` / `await revealShape(uuid)`.
- Fully back-compat for `getShape` / `getShapes` — added fields
  only.

## [0.4.12] — 2026-05-24

### Changed

- **`mix.exs` `:fresco` dep constraint relaxed** to
  `"~> 0.5.9 or ~> 0.6.0"` so Etcher resolves against both the
  current `fresco` 0.5.x and the strip-extracted `fresco` 0.6.0.
  No code changes — Etcher's strip-renderer detects handles at
  runtime via `"scrollTo" in handle` and works identically
  whether the strip handle was registered by `fresco <= 0.5.9` or
  by the new `fresco_strip` package.

### Note

Strip mode is moving to the standalone
[`fresco_strip`](https://hex.pm/packages/fresco_strip) package
in `fresco 0.6.0`. If you use `<Fresco.scroll_strip>` (now
`<FrescoStrip.viewer>`), add `{:fresco_strip, "~> 0.1.0"}` to
your deps alongside `{:fresco, "~> 0.6.0"}`. Both packages
contribute handles to the same `window.Fresco.viewerRegistry`,
so Etcher finds them uniformly.

## [0.4.11] — 2026-05-24

Polishes touch-and-tooltip UX on `<Fresco.scroll_strip>` hosts +
plumbs into Fresco 0.5.9's tap-suppression hooks so consumer tap-
zone navigation no longer races etcher's shape interactions.
Backwards-compatible — every fix is either purely additive (new
API surface) or scoped to the broken state.

### Requires Fresco ~> 0.5.9

The `data-fresco-suppress-tap` shape-attribute and
`handle.suppressNextTap(...)` call paths only engage when paired
with Fresco 0.5.9+. The etcher.js side guards the latter with
`typeof handle.suppressNextTap === "function"` so older Fresco
silently degrades (no crash, but the iOS tap-race fixes don't
activate). The dep constraint in `mix.exs` is bumped to make
the requirement explicit.

### Fixed

- **Strip-mode tooltip lands at the right position when the
  container is scrolled.** `_showTooltipFor` now adds the
  container's `scrollLeft` / `scrollTop` when computing the
  tooltip's `style.top` / `style.left`. The tooltip is
  `position: absolute` inside the relatively-positioned scroll
  container, so its coordinates are interpreted in CONTENT space
  — without the scroll offset, every tooltip past the first
  viewport-worth of content landed `scrollTop` px above the
  visible area. Canvas-mode containers don't scroll (they pan
  via CSS transform) so `scrollTop` stays 0 and the addition
  is a no-op there — no per-mode branching.
- **Tooltip hover-bridge race on first show.** After
  `_showTooltipFor`, a 250 ms grace window suppresses the next
  `_scheduleHideTooltip` call. Without it, iOS Safari's
  synthesized mousemove (which lands on the just-shown tooltip,
  not the originating shape) fires `_setHoveredShape(null)` →
  `_scheduleHideTooltip` before the tooltip's own `mouseenter`
  cancellation runs, so the tooltip flashed visible then hid in
  the same frame.
- **Touch-drag of vertex / midpoint handles + edit-mode shape
  body** no longer fights the strip container's native scroll
  on mobile. New CSS rule applies `touch-action: none` to
  `.etcher-handle`, `.etcher-handle-midpoint`, and
  `.etcher-shape.is-editing` / `.is-moving` — defers iOS's
  scroll-vs-app classification long enough for `setPointerCapture`
  to claim the gesture. Scoped to interactive states so static
  shapes don't block native scroll past them.

### Added

- **`handle.tooltip()`** on the public layer API. Returns the
  currently-shown tooltip's `{shape, pinned}` or `null`. The
  `shape` field is the same `{uuid, kind, geometry, style?,
  metadata?}` descriptor `getShape` returns. Lets consumers
  driving custom chrome react to "user opened the tooltip on
  shape X" without scraping the DOM. The raw `tooltipEl` is
  intentionally not exposed.
- **`handle.repositionTooltip()`** on the public layer API. Re-
  anchors the currently-shown tooltip to its shape. No-op when
  no tooltip is up. Useful after a consumer-driven layout
  change (toggling a side panel, adjusting strip padding) has
  drifted the tooltip from its anchor.
- **`data-fresco-suppress-tap`** on every `.etcher-shape`
  element (set by both `_finalizeShape` and `_renderAnnotation`).
  Fresco 0.5.9+ probes for this attribute under the tap point
  via `document.elementsFromPoint` and skips the `tap` emit, so
  tapping an existing annotation pins the tooltip without
  bubbling to consumer-side tap-zone navigation. Older Fresco
  versions ignore the attribute entirely (no behavior change).
- **`handle.suppressNextTap(250)` call after every shape-commit**
  (inside `_finalizeShape`). Closes the synthesized-tap-after-
  drag race that would fire a consumer's tap-zone navigation
  immediately after the user finished drawing a shape. Guards
  on `typeof handle.suppressNextTap === "function"` so older
  Fresco versions silently no-op.

## [0.4.10] — 2026-05-23

### Added

- **`handle.addShape(payload)` / `handle.addShapes(payloads)`** on
  the public layer API. Splices one or more shapes into a
  live-mounted layer without remounting — preserves the active
  tool, color selection, multi-selection, undo stack, and any
  pinned tooltip. Useful for multi-chapter strip readers that
  fetch the next chapter's annotations on scroll, or canvas
  hosts that grow with new images at runtime.

  The payload mirrors the persisted-annotation shape used by
  `etcher:annotations-changed`:

      {
        uuid?:      "01HXY...",          // optional; generated if omitted
        kind:       "rectangle",
        geometry:   { ... },
        image_idx?: 17,                  // strip mode (REQUIRED)
        image_id?:  "page-3",            // canvas multi-image (auto-resolved
                                          //  from centroid when omitted)
        style?:     %{ color: "..." },
        metadata?:  %{ ... }
      }

  `addShape` returns the shape's uuid (or `null` on validation
  failure — strip mode requires a valid `image_idx`).
  `addShapes` returns an array of uuids in input order with any
  rejected payloads filtered out.

  Multiple sibling `addShape` / `addShapes` calls scheduled in
  the same microtask batch into one
  `etcher:annotations-changed` emit, so the consumer's
  server-sync handler doesn't see a flurry of full-array
  replays.

## [0.4.9] — 2026-05-21

Lets consumers hide Etcher's built-in chrome and wire their own UI
to the same actions. Pure-additive — defaults preserve every
existing consumer's behavior. Pairs naturally with Fresco 0.5.7's
matching `:nav_buttons` empty-list semantics on the viewer side,
though no Fresco upgrade is required.

### Added

- **`:nav_buttons` attr** on `<Etcher.layer>`. Atom list controlling
  which buttons get appended to Fresco's nav column:
  `[:pencil, :visibility]`.

    - `nil` (default) — both enabled.
    - `[]` — both hidden. Consumers wire their own UI to
      `handle.toggleMode()` / `handle.toggleVisible()` (or
      `setMode(true|false)` / `setVisible(true|false)`).
    - A subset list — only those buttons render.

  Mirrors as `data-nav-buttons` on the layer host using the
  `"none"` sentinel for the empty case, matching Fresco's
  convention.
- **`:toolbar` attr** on `<Etcher.layer>` (boolean, default `true`).
  `false` skips building the bottom toolbar entirely. Annotation
  mode still works programmatically — consumers wire their own
  toolbar UI to `handle.selectTool(...)` / `handle.selectColor(...)` /
  `handle.undo()` / `handle.redo()` / `handle.setMode(false)`.

### Programmatic equivalents for every built-in button

The `window.Etcher.layerFor(id)` handle already exposes the
matching primitives — this release just clarifies the mapping so
consumers hiding a built-in button know exactly which method to
call from their replacement UI:

| Built-in button         | Programmatic equivalent                       |
|-------------------------|-----------------------------------------------|
| Pencil (annotation on)  | `handle.setMode(true)` / `toggleMode()`       |
| Visibility (eye)        | `handle.setVisible(true)` / `toggleVisible()` |
| Toolbar — cursor        | `handle.exitDrawing()` / `selectTool(null)`   |
| Toolbar — rectangle…    | `handle.selectTool("rectangle")` (etc.)       |
| Toolbar — undo / redo   | `handle.undo()` / `handle.redo()`             |
| Toolbar — color swatch  | `handle.setColor("#hex")`                     |
| Toolbar — close (×)     | `handle.setMode(false)`                       |

All seven were already on the API surface; this entry just gives
consumers building their own chrome a single place to find the
mapping.

## [0.4.8] — 2026-05-21

### Fixed

- **Pre-0.4.7 canvas shapes now get their `image_id` backfilled on
  hydration**, closing the gap where annotations persisted before
  0.4.7 still ghost-rendered into adjacent viewport bands on
  multi-image `<Fresco.canvas>` hosts. Older payloads had no
  `image_id` field, so 0.4.7's `_applyImageVisibility` filter
  couldn't tell which page they belonged to and left them
  unconditionally visible.

  `_renderAnnotation` now runs the same centroid hit-test that
  draw-time uses (`_resolveCanvasImageId`) for any canvas-mode
  annotation that hydrates without an `image_id`. The full
  hydration pass batches its work and `_renderInitial` emits one
  `etcher:annotations-changed` after the loop — so the consumer
  persists the new ids once, not per shape, and the next mount
  reads them straight from `ann.image_id` without re-running the
  lookup. Single-image canvases (where `getImages().length < 2`)
  and shapes that already carry an `image_id` skip the branch.

  Shapes that sit in empty canvas margin (not over any image)
  stay untagged — matching draw-time behavior. A freeform note
  between two pages isn't owned by any page, so it stays visible
  regardless of which image is hidden.

## [0.4.7] — 2026-05-21

### Requires Fresco ~> 0.5.5

The visibility-mirroring fix below relies on Fresco 0.5.5's new
`image-visibility-change` event + `getHiddenImageIds()` snapshot.
Older Fresco gracefully degrades (the wiring no-ops; shapes still
leak into hidden-image bands as before).

### Fixed

- **Shapes on a hidden image no longer leak into adjacent viewport
  bands on multi-image `<Fresco.canvas>` hosts.** Paged readers,
  spreads, and lookbooks lay every page out side-by-side on one
  canvas and call `handle.setImageVisible(id, false)` to hide the
  non-active pages. Before this release, the page imgs were
  hidden but their Etcher shapes stayed visible — ghost-rendering
  inside the surrounding canvas-space the host exposes via
  page-padding bands.

  Etcher now subscribes to Fresco's `image-visibility-change` and
  toggles `display: none` on shapes whose `image_id` is in the
  hidden set (plus their title satellites). Hidden shapes that
  were being edited drop out of edit mode; hidden shapes with a
  pinned tooltip unpin — both states would otherwise float with
  no visible anchor.

### Added

- **`image_id` field on canvas-mode annotations.** When a shape is
  finalized on a multi-image canvas (`handle.getImages().length > 1`),
  its centroid is hit-tested against every image rect and the
  matching id is recorded on `shape.image_id` + emitted in
  `etcher:annotations-changed`. Shapes that land in empty canvas
  space (between images, in an unallocated region) get no
  `image_id` and behave like always — visible regardless of any
  image's visibility. Single-image canvas consumers are
  unaffected: the `length > 1` gate skips the lookup entirely, so
  no `image_id` is emitted.

  Hydrated annotations with `image_id` round-trip cleanly through
  the LiveView — Etcher reads it from `ann.image_id` in
  `_renderAnnotation` and tags the new DOM element with
  `data-image-id` for consumer CSS hooks.

## [0.4.6] — 2026-05-21

### Fixed

- **Touch taps after a finger-move no longer re-grab the previously-
  moved shape.** `_docPointerDown` now hit-tests fresh on every
  `pointertype === "touch"` event instead of trusting
  `_hoveredShape`. iOS synthesizes a `mousemove` at the
  `touchend` point after every gesture, which fires
  `_docMouseMove` and leaves the hover cache pinned to the last-
  touched shape — making the *next* tap re-select that shape
  regardless of where the finger actually landed. Mouse / pen
  events still consult the cache (it's accurate there) and fall
  back to a fresh hit-test only when it's empty.

## [0.4.5] — 2026-05-21

### Fixed

- **Cursor-mode finger-drag on a shape in `<Fresco.scroll_strip>`
  now moves the shape instead of scrolling the page.** Strip
  `_wireStripPointerInput` adds a `touchstart` listener that
  hit-tests the touch point and calls `preventDefault()` only when
  the finger lands on an existing shape — defers iOS's
  scroll-vs-app classification long enough for `pointerdown` +
  `setPointerCapture` to claim the gesture for the move handler.
  Every other tap (empty area, between pages, etc.) still scrolls,
  so the reader can navigate the chapter without exiting
  annotation mode.

  Sibling to 0.4.4's `touch-action: none` fix, but scoped to
  cursor mode where blanket-disabling `touch-action` would break
  reader navigation. `{ passive: false }` on the listener so
  `preventDefault` actually overrides the scroll classification.

## [0.4.4] — 2026-05-21

### Fixed

- **Finger-drawing on iOS Safari in `<Fresco.scroll_strip>` mode no
  longer commits a single oversized shape spanning finger-down to
  finger-up.** The strip container now picks up
  `touch-action: none` while annotation mode is on AND a drawing
  tool is active, so iOS hands every `touchmove` to the app
  instead of classifying the gesture as scroll at `touchstart` —
  too early for `pointerdown`'s `preventDefault` to override.
  Cursor mode (no drawing tool) keeps `touch-action: auto` so the
  reader can still scroll the chapter to reach existing shapes.

  The `.etcher-strip-drawing` class was already toggled on the
  strip container in `_selectTool` for the crosshair cursor and a
  consumer-CSS hook; this release adds the matching
  `touch-action: none` rule to Etcher's injected stylesheet.

## [0.4.3] — 2026-05-20

**Mobile-friendly toolbar + custom color picker + multi-select +
polygon vertex deletion.** A round of UX features that turn the
annotation surface from "works on desktop" into "comfortable on a
phone with a real workflow." Backwards-compatible: no API breakage,
no consumer changes required.

### Added

- **Progressive-overflow toolbar.** A `ResizeObserver` on the viewer
  container drives a layout pass that walks tools and swatches in
  lockstep and collapses the rightmost non-active items into one of
  two new `[⋯]` overflow popups (`tools`, `colors`) as the
  container narrows. Tools and swatches shrink in alternation so
  the row stays visually balanced; once both groups are exhausted,
  `undo` / `redo` collapse together as the final step (still
  reachable from the bottom of the tools popup under a hairline).
  The active tool / swatch is pinned and never collapses.
- **Custom color picker.** The colors popup now hosts a 132 px hue
  ring + 120 px lightness slider + preview chip. Press + drag on
  either canvas commits live via `_selectColor` (in-flight drafts
  and edits update under the finger); the final color pushes to
  recents on `pointerup`. Saturation is fixed at 100 %.
- **Recent custom colors.** Up to 5 picks are persisted to
  `localStorage` under `etcher.recentColors` (MRU, dedup +
  move-to-front on re-pick). The toolbar's inline swatch row now
  reflects this list — new users see the static preset palette,
  and once they pick anything the row transitions to their actual
  usage. Presets backfill any unused slots so the toolbar is never
  empty.
- **Canvas-frequent bootstrap.** When `_recentColors` is empty but
  the canvas already has annotations (a hydrated `.fresco` file, a
  manga chapter with persisted comments), the inline toolbar
  derives from the top 5 most-used colors on existing shapes —
  inferred from `style.color` frequencies. Once the user picks any
  color, recents takes over and the inferred palette stops
  contributing.
- **Shift-click multi-select.** In annotation cursor mode,
  `Shift+click` toggles a shape in/out of `selectedShapes`. The
  group can be dragged together (image-px delta applied uniformly,
  title boxes translate too) or deleted with a single
  `Backspace`/`Delete` under one `bulk_delete` undo entry + one
  `etcher:annotations-changed` emit. Selection clears on empty-
  canvas click, drawing-tool select, or annotation-mode exit.
- **Polygon vertex deletion.** While a polygon is in edit mode,
  clicking a vertex (no drag) highlights it red; `Backspace`/
  `Delete` splices the selected vertices out of `geometry.points`
  and re-renders. `Shift+click` extends the vertex selection.
  Falls through to whole-shape delete if the removal would leave
  fewer than 3 vertices.
- **`Etcher.registerInputOwnerSelector(selector)`** on the global
  `window.Etcher`. Append a CSS selector to the input-owner escape
  list for non-conventional overlays that don't match the built-in
  modal / dialog / tooltip / handle defaults. Idempotent.

### Changed

- **Default active color** now snaps to whatever lands as the
  leftmost toolbar swatch on first paint, not the legacy preset
  blue. Once the user picks anything, `_pushRecentColor`'s
  move-to-front keeps `activeColor` in agreement with the leftmost
  slot — so "what's highlighted" always matches "what will draw."
- **`etcher:annotations-changed` payload** carries a `fresco_id`
  key alongside `annotations` so a LiveView hosting multiple
  `<Etcher.layer>` instances can pattern-match the source.
- **Doc-level hit-test handlers** (`_docPointerDown`,
  `_docDblClick`, `_outsideClickHandler`,
  `_titleOutsideClickHandler`, `_tooltipOutsideClick`,
  `_docMouseMove`) route through a shared `isInputOwner(target)`
  helper instead of inline selector lists. Adding `.etcher-popup`
  to the input-owner set means the new picker popups don't tear
  down their own state.

## [0.4.2] — 2026-05-20

### Fixed

- **Clicks inside consumer-owned modals no longer fall through to
  shapes behind them.** Etcher's doc-level hit-test handlers
  (`_docPointerDown`, `_docDblClick`, `_outsideClickHandler`,
  `_titleOutsideClickHandler`, `_tooltipOutsideClick`, and the
  hover-tracker `_docMouseMove`) now skip events whose target is
  inside a standard modal / dialog. Three selectors are recognized
  out of the box:

  - `dialog[open]` — native HTML5 `<dialog>` shown via `.showModal()`
    or `.show()`
  - `.modal-open` — daisyUI / Bootstrap convention
  - `[role='dialog']` — ARIA-compliant custom modals

  Previously, tapping a button inside a modal that sat over the
  viewer would shadow the button's own handler and pin / move /
  select the shape underneath instead. Consumers shipping a comment
  composer, settings sheet, share dialog, or confirmation prompt
  layered over a Fresco viewer can now drop their per-modal
  `pointerdown` / `stopPropagation` shims.

### Added

- **`Etcher.registerInputOwnerSelector(selector)`** on the global
  `window.Etcher`. Append a CSS selector to the input-owner escape
  list for non-conventional overlays that don't match the three
  defaults. Idempotent — re-registering the same selector is a
  no-op. Affects every doc-level Etcher handler immediately on the
  next event.

  ```js
  window.Etcher.registerInputOwnerSelector(".my-custom-overlay");
  ```

## [0.4.1] — 2026-05-20

Closes strip-mode parity gaps flagged by the consumer reader on top of
0.4.0. Most issues collapsed to two missing wires; a couple needed
small fresco-side help (`getImages()` now reports horizontal layout +
prefers live natural dims — see Fresco 0.5.4).

### Requires Fresco ~> 0.5.4

The overlay-positioning fix below relies on Fresco 0.5.4's enriched
`getImages()` (added `left` / `width`, switched `naturalWidth` /
`naturalHeight` to prefer loaded bitmap dims over consumer-passed
`sources` hints). Older Fresco gracefully falls back to the 0.4.0
behavior (overlay pinned to container width).

### Fixed

- **Shape hover + tap now work on strip.** `_initStripRenderer` was
  missing the `_wireGlobalShapeListeners()` call canvas mode has. The
  doc-level listeners already understand strip's `{imageIdx, x, y}`
  coords (since `_shapeAt` filters by `pt.imageIdx`), so wiring them
  in unlocks: tooltip on hover, `.is-hovered` styling, `_onShapeTap`
  in browse mode (pin tooltip → fires `etcher:tooltip-pin`), and
  `_enterEditMode` on shape click in annotation cursor mode (no
  drawing tool active). No consumer-side hover/tap workarounds
  needed.
- **Toolbar stays in view while scrolling.** Strip-mode toolbar gets
  a `data-strip` attribute and a `position: fixed` CSS rule so it
  anchors to the viewport instead of the scroll container (which IS
  the scrolling element in strip mode and was carrying the toolbar
  off-screen).
- **Overlays size to each image, not to the container.**
  `_buildStripOverlays` and `_onResize` now read `left` / `width`
  from `getImages()` per image, so consumer-side horizontal padding
  or centered narrow pages render correctly. Previously every
  overlay was hardcoded to `left: 0; width: 100%`, stretching shapes
  to fill the container width.
- **viewBox refreshes on resize / image-load.** `_onResize` (which
  also fires on Fresco's `image-loaded` event) now refreshes each
  overlay's `viewBox` from the current `naturalWidth` /
  `naturalHeight`. Combined with Fresco 0.5.4 preferring loaded
  bitmap dims, consumers who patch `sources[i]` after the bitmap
  arrives no longer end up with stale-ratio viewBoxes that distort
  geometry.
- **No more momentary stretch on layout mismatches.** The overlay
  SVG's `preserveAspectRatio` is now the default (`xMidYMid meet`),
  which letterboxes if there's a brief mismatch between the
  element's box and the viewBox (during load / aspect-ratio
  correction / padding changes). Previously `"none"` would stretch
  shapes during those windows as a user-visible flash of distorted
  geometry. Trade-off: shapes don't perfectly fill the element
  during the mismatch — but a momentary letterbox is strictly
  better UX than a momentary stretch.

### Added

- **`_applyStripOverlayLayout(svg, page)`** internal helper: shared
  by mount + resize paths so viewBox / position / size always
  refresh together. Universal re-sync entrypoint is still
  `window.dispatchEvent(new Event("resize"))` — same hook the
  browser uses on its own. Consumers who mutate `<img>` layout via
  CSS (toggling a padding slider, swapping an aspect-ratio class)
  should dispatch a resize event to nudge etcher to re-query.

## [0.4.0] — 2026-05-20

**`<Fresco.scroll_strip>` support.** Etcher now renders on strip-format
viewers (vertical-scroll manga/manhwa, long-form web comics) with the
same UX surface canvas mode has — pencil button, toolbar, hover
tooltips, undo/redo, hydration from `extensions.etcher`. Pure-additive
on the consumer side: the existing `<Etcher.layer>` mounts unchanged
and dispatches strip vs canvas internally based on the Fresco handle
shape.

### Requires Fresco ~> 0.5.3

Strip mode relies on `handle.getExtension("etcher")` and
`handle.getImages()` (both added in Fresco 0.5.3). Mixing Etcher 0.4
with an older Fresco prints a console warning and skips hydration but
otherwise no-ops cleanly.

### Added

- **Strip renderer.** `<Etcher.layer>` inspects the Fresco handle at
  mount and picks between two renderers: the existing canvas renderer
  (one SVG overlay spanning the whole canvas) and a new strip renderer
  (one SVG sibling per image, sized to each image's `offsetTop` /
  `offsetHeight`, with `viewBox` set to natural pixel dimensions so
  geometry stored in image-px renders 1:1 without any per-frame coord
  math). Native browser scroll moves overlays with their images for
  free.
- **Per-image annotations.** Strip shapes carry an `image_idx` field
  (the page they live on), pushed in the `etcher:annotations-changed`
  payload and round-tripped through `extensions.etcher`. Canvas-mode
  payloads are unchanged — `image_idx` is strip-only.
- **`handle.revealShape(uuid, opts)` on the layer API.** Scroll a
  strip to center a shape's bbox in the viewport (or call
  `handle.fitBounds` on the shape's bbox in canvas mode). `opts`:
  `{behavior: "smooth" | "instant", padding: <natural-px>}`. Returns
  `true` if the shape was found and a reveal action was issued.
  Useful for "click a comment thread → jump to the page it's on"
  flows.
- **Touch-native tap-to-select.** `_docPointerDown` now hit-tests
  directly on pointerdown when no shape is currently hovered.
  Previously, devices without hover (mobile Safari / Chrome on
  Android) never populated `_hoveredShape`, so finger-tapping a shape
  never pinned its tooltip — fixed for canvas and strip alike.
- **Per-page click + drag locking.** When the user starts drawing on
  image #3, a `pointermove` that wanders into image #4 is clamped to
  image #3's screen rect — the resulting shape stays anchored to the
  page it was started on. Polygon and callout multi-click flows lock
  the same way: clicks outside the starting page are ignored.
- **Strip-mode `crosshair` cursor** on the scroll container while a
  drawing tool is active, plus an `etcher-strip-drawing` class hook
  for consumer CSS that wants to restyle native scrollbars or hide
  page chrome while drawing.

### Changed

- **`_init` dispatch.** The mount-time init split into
  `_initCanvasRenderer(handle)` and `_initStripRenderer(handle)`.
  Detection: `"scrollTo" in handle && typeof handle.scrollTo === "function"`
  → strip; `typeof handle.getCanvasSize === "function"` → canvas;
  anything else logs a warning and bails. Consumers driving the layer
  via `window.Etcher.layerFor(...)` see the same `api` either way.
- **`_shapeAt(pt)`** filters hit-tests by `pt.imageIdx` in strip mode.
  Without the filter, a shape on image 2 with bbox
  `{x: 100, y: 200, w: 50, h: 50}` would falsely match a click at
  the same image-px coordinates on image 5. Canvas mode is
  unaffected.
- **`_finalizeShape` / `_renderAnnotation`** stamp `data-image-idx`
  on the shape's `<g>` / `<rect>` / `<polygon>` element in strip mode
  for DOM-level debugging + consumer CSS hooks.
- **`mix.exs`** dep pinned to `{:fresco, "~> 0.5.3"}` (was `~> 0.5`).

### Why now

The consumer reader was migrating their long-form manhwa chapters
from `<Fresco.canvas>` (paged, one image at a time) to
`<Fresco.scroll_strip>` (vertical scroll, all pages stitched) but
couldn't bring Etcher with them — strip's handle missed the surface
canvas had, and Etcher's geometry model assumed a single canvas-pixel
coord space. Fresco 0.5.3 closed the handle-side gap; this release
closes the Etcher-side gap.

## [0.3.0] — 2026-05-19

**Major rewrite.** Etcher now plugs into `<Fresco.canvas>`'s
`extensions.etcher` blob instead of a separate Ecto table. Annotations
live in the `.fresco` file alongside the image layout, so a single
`Fresco.Canvas.write!/2` saves the entire scene — no more scattered
DB rows.

### Requires Fresco ~> 0.5

Etcher 0.2 was OpenSeadragon-coupled (through Fresco 0.3.x). Fresco 0.5
dropped OSD entirely; Etcher's coord transforms (`pointFromPixel`,
`pixelFromPoint`, `world.getItemAt`) port to Fresco 0.5's stable
`handle.screenToImage` / `handle.imageToScreen` / `handle.getCanvasSize`.
The "tile-source axis shift" and "modal-traversal drift" problems that
motivated Etcher's custom OSD-viewport math are gone in Fresco 0.5, so
the bridge math is now four lines instead of a forty-line workaround
with footnotes.

### Removed

- **`Etcher.Annotation` Ecto schema.** Annotations are plain maps inside
  `extensions.etcher`, not DB rows.
- **`Etcher.Storage` behaviour** + `Etcher.Storage.Default` adapter. No
  adapter pattern — one storage path: `Fresco.Canvas.put_extension/3`
  and `Fresco.Canvas.write!/2`.
- **`mix etcher.gen.migration`** task + the `etcher_annotations` table.
- **`:target_type`, `:target_uuid`, `:initial_annotations` attrs** on
  `<Etcher.layer>`. The canvas IS the target; hydration comes from
  `handle.getExtension("etcher")` at mount.
- **`Etcher.create_annotation` / `list_annotations_for` /
  `update_annotation` / `delete_annotation`** defdelegates on the
  `Etcher` module.
- **`etcher:created` / `etcher:updated` / `etcher:deleted` /
  `etcher:selected`** events and the matching `etcher:annotation-saved`
  / `:annotation-removed` / `:annotation-added` /
  `:annotation-updated` / `:exit-drawing` push-events. Replaced by a
  single bulk `etcher:annotations-changed` event.
- **tmp_id ⇄ real-uuid round-trip.** UUIDv7 is generated client-side
  via `crypto.getRandomValues` at draw time; the server never assigns
  ids. The `_pendingTitle` / `_discardOnSave` / `syncLiveUuid`
  deferred-action plumbing all goes away.
- **`OpenSeadragon.Point` references** and the `handle.on("fast-pan")`
  listener. Fresco 0.5's CSS-transform engine doesn't need either.

### Added

- **Hydration from `handle.getExtension("etcher")`** on mount. Initial
  annotations come from the canvas's `extensions` map — the consumer
  loads a `.fresco` file via `Fresco.Canvas.read!/1` and stashes it in
  assigns; Etcher reads it through Fresco's handle.
- **Single bulk event** `etcher:annotations-changed`, payload
  `%{"annotations" => [%{uuid, kind, geometry, style, metadata}, …]}`.
  Consumer's LiveView pipes through `Fresco.Canvas.put_extension(canvas,
  "etcher", %{"version" => "1", "annotations" => annotations})`.
- **`etcher:shape-drawn` event**, payload `%{"uuid", "kind"}`. Fires
  once per `_finalizeShape` call — i.e. on actual user-draw intent.
  Distinct from `annotations-changed` (which fires on every mutation
  including undo/redo of deletes, drags, color picks). Use this when
  a consumer wants to open a composer / inspector keyed on "the user
  just drew a new shape" without false positives.
- **`patchShape(uuid, {metadata, style})` API** on the layer handle.
  Merges the supplied fields into the in-memory shape and re-renders
  so DOM that derives from metadata (dimension labels, callout text,
  title siblings) reflects the patch. Designed for consumers hosting
  the canvas with `phx-update="ignore"` — `handle.getExtension("etcher")`
  freezes at mount, so a full layer remount used to be the only way
  to push server-side state updates.
- **`deleteShape(uuid)` API** on the layer handle. Removes the shape
  from local state + DOM, pushes the deletion onto Etcher's undo
  stack (Cmd+Z restores), and fires `annotations-changed` so the
  consumer's persistence layer catches up automatically.
- **Line annotation tool** — eighth drawing kind. Two-endpoint stroke,
  no arrows, no inline label. Geometry (`{a: [x,y], b: [x,y]}`) and
  edit-handle mechanics shared with `dimension`. Title rides the
  standard sibling-above-shape path (the same movable label group
  rectangle / circle / polygon use).
- **Direct shape drag in annotation cursor mode** — pointerdown on
  any shape's body now immediately starts the move gesture. Stationary
  clicks still select via the no-drag fallback. Doc-level pointer
  routing was extended so shapes with `.etcher-shape { pointer-events:
  none }` wrappers (rectangle, circle, polygon, line, dimension,
  freehand) participate; callout and text were already covered via
  their inner `pointer-events: all` rects.
- **Select-on-grab** — shape enters edit mode the moment the user
  starts a move gesture, not on release. Handles appear immediately
  so drag feels like "select and move" instead of "move then select."
- **Backspace / Delete keyboard shortcut** removes the
  currently-selected shape. Routes through the same `_deleteShape`
  path as the eraser tool, so undo + sync behavior is identical.

### Changed

- **Callout commit flow.** Second-click no longer auto-opens Etcher's
  inline text editor and no longer seeds `metadata.title` with an
  `"Add a title…"` placeholder. Consumers wiring their own composer
  (taking the title via a UI field + creating a linked comment in
  one flow) now get a clean draft to work with — the composer is the
  single edit surface for the title. Re-editing the title later via
  double-click is unchanged.
- **Tooltip placement** flips below the shape when sitting above
  would clip the container's top edge, and clamps horizontally so
  the tooltip stays inside the container near the left/right edges.
  Previously a shape near the top of the viewport had its tooltip
  rendered partially off-screen above the container.

### Unchanged (drawing UX)

The eight drawing tools (rectangle, circle, polygon, freehand,
callout, text, dimension, line) plus the eraser keep their existing
draw + edit mechanics. Hit-testing, undo/redo (⌘Z / ⌘⇧Z / Ctrl+Y),
inline text editor for text shapes, color swatches, tooltips, the
bottom toolbar, the pencil + visibility nav buttons — all preserved.
The new drag-without-tap + select-on-grab + keyboard-delete layers
above these without changing the per-shape draw paths. The ~5000
lines of shape drawing code are substantially unchanged; only the
~200-line Fresco bridge was rewritten.

### Migration from 0.2.x

Consumers on Etcher 0.2 with persisted annotations in
`etcher_annotations` need to migrate. Export the rows you care about:

```sql
SELECT uuid, kind, geometry, style, metadata
FROM etcher_annotations
WHERE target_type = ? AND target_uuid = ?
ORDER BY position;
```

Marshal them into the new `extensions.etcher.annotations` array shape
and stash into the canvas struct:

```elixir
canvas =
  Fresco.Canvas.new(width: 4000, height: 3000)
  |> Fresco.Canvas.add_image(%{src: image_url, x: 0, y: 0, width: 4000})
  |> Fresco.Canvas.put_extension("etcher", %{
    "version" => "1",
    "annotations" => exported_rows
  })

Fresco.Canvas.write!("/path/to/scene.fresco", canvas)
```

Drop the `etcher_annotations` table once migrated. `<Etcher.layer>`
loses its `:target_type` / `:target_uuid` / `:initial_annotations`
attrs in the template — pass just `fresco_id="..."` and optionally
`tools={...}`. The handle_event clauses for `etcher:created`,
`etcher:updated`, `etcher:deleted` collapse into a single
`etcher:annotations-changed` clause.

`<Fresco.viewer>` users need to switch to `<Fresco.canvas>` (use a
canvas with a single image for the same effect) — Etcher 0.3 only
attaches to canvases.

## [0.2.8] — 2026-05-17

Coordinate with Fresco's new CSS-transform pan fast path so
annotations stay anchored to the canvas during the pan window. No
behavior change for consumers on Fresco `< 0.3.0` or for viewers
not opted into `:pan_optimized` — the new subscription is inert
when the event never fires.

### Added

- Subscribe to Fresco's `fast-pan` event (introduced in fresco
  `0.3.0` for the `:pan_optimized` viewer mode). When Fresco emits
  `fast-pan {phase, x, y}` during a fast-path pan, the EtcherLayer
  hook applies the same `translate3d(x, y, 0)` CSS transform to
  its SVG overlay wrapper so annotations, tooltips, and
  foreignObject editors glide in lockstep with the canvas. CSS
  transform propagates to descendants automatically; hit-testing
  follows the visual transform so clicks during fast-pan still
  register on the correct annotation. On `phase: "end"`, the
  transform is cleared — Fresco has restored OSD's drawer and the
  next `animation` tick re-renders the overlay from the committed
  viewport.

### Notes

- Backwards compatible. Older Fresco (`< 0.3.0`) never emits the
  `fast-pan` event, so the new subscription is dead code with no
  overhead. Etcher 0.2.8 works identically against any Fresco
  version it was previously compatible with.
- The subscription is added to the existing `_unsubViewport`
  array, so `destroyed()` cleans it up like the other viewport
  bridges.

## [0.2.7] — 2026-05-15

Documentation + comment cleanup release. No runtime behavior changes
— every existing call site behaves exactly as in 0.2.6. The goal is
to make Etcher visibly **decoupled from any specific consumer** so
that a third-party Phoenix dev reading the source or docs sees a
clean, drop-in library rather than an obvious satellite.

### Changed

- `Etcher.Storage` moduledoc: replaced the "PhoenixKit, for example"
  paragraph with a generic "consumer that pairs every annotation
  with a comment thread" example. The behaviour itself is unchanged
  — only the explanatory prose.
- `lib/etcher.ex` moduledoc: corrected the install snippet
  (`{:fresco, "~> 0.1"}, {:etcher, "~> 0.2"}` — the old version pins
  pointed at non-existent fresco 0.2 / outdated etcher 0.1) and
  expanded the shape list to include `callout, text, dimension`
  rather than only the original four.
- `Etcher.Layer` moduledoc: tools example and "Tools" section now
  include `:eraser`, matching the actual default. Added one line
  explaining how to opt out.
- `priv/static/etcher.js`: four inline comments that named PhoenixKit
  / PhoenixKitComments now describe the generic contract instead
  (any element with `data-annotation-uuid` for cross-component
  highlight; "consumer's annotation-creation UI" / "host apps" for
  extension-point comments). The contracts themselves were already
  generic — only the prose changed.
- `README.md`: corrected the Installation version pins, expanded the
  bottom-toolbar ASCII diagram to show all eight buttons, replaced
  "the four drawing tools" with "seven drawing tools (rectangle,
  circle, polygon, freehand, callout, text, dimension) plus an
  eraser," documented the `EtcherLayer` hook name for explicit
  hook-map wiring, and rewrote the Out-of-scope section to drop a
  stale "v0.1 is draw-and-commit" claim (editing has been supported
  for several releases) and the "four built-ins" reference.
- `CHANGELOG.md`: reworded the 0.2.6 entry to drop the two PhoenixKit
  name-drops; the same fix applies to any consumer that opens its
  own composer popup on `etcher:created`.

## [0.2.6] — 2026-05-15

Single fix to the dimension-creation flow so consumer apps that open
their own composer popup on `etcher:created` can attach a comment to
a freshly-drawn dimension without fighting an auto-opened inline
editor.

### Fixed

- **Dimension creation no longer auto-opens the inline label editor.**
  0.2.5 fired `_startTextEdit` in the `_finalizeShape` afterCreate
  for dimensions (mirroring the callout flow), which stacked a
  foreignObject input over the label position. Consumers that pop a
  separate composer popup on `etcher:created` (for setting an
  annotation title + comment in one flow) lost the composer behind
  the inline editor — users would dismiss the composer they hadn't
  noticed and lose the comment, sometimes the whole shape (such
  composers typically treat cancel as "discard the annotation").
  Dimensions now spawn empty; the consumer's UI sets the label via
  whatever path it normally uses for non-text shapes (typically the
  `etcher:created` → composer-popup → `etcher:updated` chain). Re-
  editing the label after creation still works via double-click on
  the dimension — that path was wired in 0.2.5 and is unchanged.

## [0.2.5] — 2026-05-15

New annotation kind — `dimension` — for measurement-style labeling.
A horizontal-or-angled shaft with V-arrows on both ends and a
black, slidable label. Arrow color follows the active swatch; label
stays black with a white halo so it's legible on any color.

### Added

- **Dimension tool** (`kind: "dimension"`). Two endpoints
  (`geometry: {a: [x,y], b: [x,y]}`); label text + position along
  the shaft live in `metadata.title` and `metadata.title_offset`
  (0–1, default 0.5 = midpoint). Drawn either by click-drag (commit
  on release) or by two-click rubberband (first click locks endpoint
  A, the line follows the cursor, second click commits endpoint B).
  After commit, drops straight into inline-edit mode for the label.
- **Slidable label** — in cursor mode, click and drag the label to
  slide it along the shaft. Persists as `metadata.title_offset`.
- Endpoint corner handles + body-drag translate, double-click to
  re-edit the label, eraser supports the new kind.
- `Etcher.Annotation`'s `@kinds` widened to include `"callout"`,
  `"text"`, and `"dimension"` (the schema docs were also out of date
  for callout/text — fixed in passing).

### Changed

- The bundled `Etcher.Annotation` schema now accepts the same kinds
  the JS toolbar exposes. Consumers using the bundled storage need
  no migration if their CHECK constraint was already widened for
  callout/text — add `'dimension'` to the same allow-list.
- Inline text editor input pinned to black so the typed text stays
  readable on the white-ish input background regardless of the
  shape's stroke color (light pastels were nearly invisible).

## [0.2.4] — 2026-05-15

Cross-browser fixes + a callout stability sweep — mostly fallout from
the 0.2.3 title fix not being symmetric across the rendering paths.

### Fixed

- **Title / callout / text-shape labels render at the same vertical
  position in Firefox as in Safari.** The text elements were created
  with `dominant-baseline: hanging`, which Safari and Firefox
  interpret differently for Latin text — Safari renders glyphs ABOVE
  the hanging baseline while Firefox renders them BELOW per spec.
  Combined with the wrap helper's `dy="1em"` on the first tspan,
  callout text rendered correctly in Safari but floated below the
  rect in Firefox. All three render paths (`_renderTitleSibling`,
  the `case "text"` branch, and the callout branch in `_renderShape`)
  now override `dominant-baseline` to `alphabetic` on the text
  element each render. Both browsers honor alphabetic identically:
  the alphabetic baseline lands at `text.y + 1em`, putting the text
  cleanly inside the rect with the underline / leader attaching at
  the rect's bottom edge.
- **Callouts no longer grow exponentially when text overflows.** The
  width-fit font cap that 0.2.3 added to `_renderTitleSibling` was
  missing from the callout render path, so a long callout label
  triggered the same multi-line wrap → grow → wider font → more wraps
  feedback loop the title fix originally addressed. Same cap applied
  to callouts.
- **Click on a title or callout/text-shape handle no longer triggers
  a phantom resize.** `_startTitleHandleDrag` and `_startHandleDrag`
  unconditionally fired `etcher:updated` and snapped geometry to the
  rendered (shrunk) box on `pointerup`, even when the user just
  clicked without dragging. Both now use a 3-px screen-space dead
  zone (matching the body-drag and title-drag handlers) so a bare
  click is a no-op.
- **Callout corner drags no longer shrink the box on every
  interaction.** Drag math used `_renderedBox` (shrink-fit visual)
  as the start reference, so each drag computed a new geometry of
  `(visual + delta)` instead of `(geometry + delta)`. With shrink-fit
  on, that baked the shrink offset back into storage every drag —
  the callout visibly shrunk a bit each time, then converged. Drag
  math now uses pointer DELTA (`pt - startPt`) against the full
  `geometry.text_box`, so dragging a handle by Δpx grows or shrinks
  geometry by exactly Δpx; the visual continues to shrink-fit
  independently. Anchor drag (idx 0) still uses absolute pt — no
  visual/storage offset there.
- The `_startHandleDrag` `onUp` snap-to-`_renderedBox` is skipped for
  callouts (delta math already keeps geometry consistent with the
  visible drag). Text shapes still snap on release — same 0.2.x
  behavior, no regression.

## [0.2.3] — 2026-05-14

Single bug fix — stops the runaway growth of shape titles on drag /
click. No API change, no behavior change for code that doesn't hit
the bug.

### Fixed

- **Shape title text no longer balloons on every interaction.** When
  a title's content overflowed the default box width at the
  height-derived font-size, `_fillTextWithWrappedTspans` wrapped it
  onto multiple lines. `actualH = measured.height + pad·2` then
  exceeded the input `th`, that taller height got persisted back
  into `metadata.title_box` on release, the next render derived an
  even larger font, more lines wrapped, and the title grew
  exponentially per interaction (`title_box.h` going
  22 → 54 → 273 → … in three drags). `_renderTitleSibling` now
  caps the font-size so the title fits the box width on a single
  line (floor of 10 px), bounding `actualH` to one line of text.
  The shrink-to-text rendering + handle-drag commit are unchanged;
  with the cap in place the system has a fixed point instead of a
  feedback loop.

## [0.2.2] — 2026-05-14

Follow-up patch to 0.2.1: restore body-grab on the editing shape,
keep the tooltip from blocking the satellite title label, and make
edit-mode survive a click on a sibling shape now that shapes are
`pointer-events: none`.

### Fixed

- **Body-grab restored on the editing shape.** With 0.2.1 flipping
  every shape to `pointer-events: none`, the click-drag-the-body-
  to-move-the-shape gesture stopped firing because the shape's
  own pointerdown listener no longer saw any events. The
  currently-edit-mode shape now re-enables `pointer-events:
  visiblePainted` via a `.etcher-shape.is-editing` rule — only
  THAT shape catches its own pointerdown; the rest of the shapes
  stay invisible to events so pan/zoom still passes through them.
- **Tooltip no longer covers the title satellite.** When the cursor
  was over a shape's movable title label, the hover tooltip
  rendered above the parent shape — directly on top of the title
  the user was trying to grab. The doc-level hover hit-test now
  detects when the cursor is inside a title's bbox and suppresses
  the tooltip for that hit; hover styling on the parent shape
  stays applied so it's still clear which annotation is targeted.
- **Edit-mode and tooltip-pin survive a click on a sibling shape.**
  Both outside-click handlers (the edit-mode tear-down and the
  tooltip-pin tear-down) used `e.target.closest(".etcher-shape")`
  to detect "is this click on a shape?" — but since 0.2.1 shapes
  are `pointer-events: none`, the click's DOM target is OSD's
  canvas, not the shape. The handlers now fall back to an
  image-px hit-test via `_shapeAt(pt)` so clicking a different
  shape switches edit mode or the pin instead of tearing down to
  empty.

### Internal

- `_setHoveredShape/2` (was /1) gains an `onTitle` flag.
- New helper `_pointOnTitleOf/2` for the title-bbox hit-test.

## [0.2.1] — 2026-05-14

Patch release: pan / zoom now work over shapes.

### Fixed

- Scroll-wheel zoom and click-drag pan on the underlying viewer
  stopped working whenever the cursor was over an annotation
  (rectangle, circle, polygon, freehand, callout, text). Root
  cause: shapes had `pointer-events: visiblePainted` so they
  caught wheel + pointerdown before OSD's MouseTracker on the
  canvas sibling could see them — pointer events bubble UP the
  DOM, not sideways. Shapes are now `pointer-events: none`, and
  hover + click are re-detected at the document level via
  image-px hit-testing (reuses the eraser's per-kind point-in-
  shape check). Hover styling, tooltips, click-to-pin, click-to-
  edit, and dblclick-inline-edit all continue to work; pan and
  zoom now pass through every annotation cleanly.

### Internal

- Renamed `_eraserHit/2` to a shared `_shapeContainsPoint/2`
  helper. The eraser keeps a thin alias for readability at its
  call sites.
- New helpers: `_shapeAt/1` (topmost-shape lookup), `_onShapeTap/1`
  (shared tap-handling entry), `_wireGlobalShapeListeners/0` +
  `_unwireGlobalShapeListeners/0`, `_setHoveredShape/1`.
- Tap-vs-drag disambiguation with a 5px dead-zone keeps a quick
  click-without-drag firing the shape's selection / pin / edit
  flow, while any drag-with-movement passes through to OSD's
  pan unchanged.

## [0.2.0] — 2026-05-14

A backwards-compatible second release: two new shape kinds, an eraser
tool, undo/redo with full history, satellite titles, edge-resize
grabbers, polygon midpoint insertion, a visibility toggle, and a
complete programmatic API so consumers can drive the layer without
rendering its built-in toolbar.

### Added

- **Callout tool** (`kind: "callout"`) — blueprint-style leader-line
  annotation: an anchor dot pointing at the image, a thin line to a
  resizable text bbox (with a horizontal underline spanning the bbox
  bottom). Text inside scales to fit the bbox.
- **Text tool** (`kind: "text"`) — freestanding text label drawn as
  a click-drag bbox. Inline editor (`<foreignObject>` + `<input>`)
  opens on commit and on double-click for re-edit. Font scales with
  bbox height; bbox shrink-wraps to the text on release.
- **Eraser tool** — press-and-drag wipes shapes by sweep. Each shape
  the cursor crosses dims (`.is-erasing`) for preview; release
  flushes them all as a single compound delete. Idle hover (eraser
  selected, no button held) previews the single shape under the
  cursor.
- **Optional title field per annotation** — every kind can carry a
  short label (`title varchar(200)`). On rect/circle/polygon/freehand
  the title renders as a movable, resizable satellite group with a
  dashed leader line back to the parent's nearest perimeter point
  (leader auto-hides when the title is inside the parent). On
  callouts the title is the in-bbox content. Drag to move (persisted
  as `metadata.title_box`), 4 corner handles to resize, double-click
  to inline-edit.
- **Edge-midpoint resize grabbers on rectangles** — small rounded
  rect handles on each side; drag a side to slide one edge while
  the opposite edge stays anchored. Distinct visual + `ns-resize` /
  `ew-resize` cursors so they don't conflate with polygon midpoints.
- **Polygon midpoint vertex insertion** — every polygon edge now
  carries a "ghost" midpoint handle that lights up when the cursor
  is near. Grab it to insert a new vertex at that midpoint and place
  it via a vertex-style drag.
- **Undo / Redo** — toolbar buttons + ⌘Z / ⌘⇧Z / Ctrl+Y keyboard
  shortcuts. 50-op session history covers geometry, style, metadata,
  title text, and deletes (including bulk-delete from the eraser).
  Delete recreation honors a new `restore: true` flag so the consumer
  can suppress its create-time UI (e.g. comment composer) on undo.
- **Visibility toggle** — eye / eye-slash button above the pencil in
  Fresco's nav column. Hides/shows the entire SVG overlay with one
  click.
- **Color picker** — bottom-toolbar swatches; persisted as
  `style.color` on each annotation; vertex + title handles inherit
  the shape's color via `currentColor` (no more always-orange dots).
  Override the palette via `window.Etcher.colorSwatches`; initial
  color via `window.Etcher.defaultColor`.
- **Tooltip slot extension API** — `window.Etcher.tooltipSlots = {
  header, body, footer }` lets consumers replace the tooltip content
  per-slot while keeping the wrapper (trash button, pin/unpin, hover
  bridge) under Etcher's control. Default slots read generic
  `metadata.{title,body,subtitle}` keys.
- **Complete programmatic control surface** on
  `window.Etcher.layerFor(frescoId)` so every built-in button is
  callable from outside. Methods grouped by mode, visibility, tool,
  color, history, and shape selection/edit. Consumers can render
  their own toolbar and drive the layer headlessly.
- **CustomEvents** for state changes:
  `etcher:mode-changed`, `etcher:tool-changed`, `etcher:color-changed`,
  `etcher:visibility-changed`, `etcher:history-changed`,
  `etcher:tooltip-show / -hide / -pin / -unpin`.
- **Restored comment threads on undo-of-delete** — the etcher:created
  payload for a restore carries `restore_from_uuid` so consumers can
  re-link soft-deleted child rows (e.g. comments) to the new uuid the
  server assigns to the recreated annotation.
- **`appendNavButton` mutable handle (Fresco 0.1.2+)** — Etcher's nav
  buttons can now update their icon / title in place (used by the
  visibility toggle to flip eye ↔ eye-slash).

### Changed

- Default `:tools` list on `Etcher.Layer.layer/1` is now
  `[:rectangle, :circle, :polygon, :freehand, :callout, :text,
  :eraser]` (all seven). Pass an explicit list to subset.
- Text + title + callout bboxes shrink-wrap to the rendered text on
  every render; the stored geometry is rewritten to the shrunk
  dimensions on release so storage always matches what's visible.
- Vertex handles now inherit the shape's color (`currentColor`)
  instead of hard-coded orange. CSS hover / drag fills use
  `fill-opacity` so they tint correctly with whichever color the
  shape carries.
- Single-shape deletes now flow through the same compound
  `bulk_delete` undo op the eraser uses, so the tooltip trash button
  also gets redo support.

### Fixed

- Tooltip stops hijacking hover state on a different shape while
  another shape's tooltip is pinned.
- Pinned shape keeps its `.is-selected` outline when the cursor
  leaves it (was getting stuck visually deselected).
- Tooltip `.is-hovered` no longer sticks after the cursor leaves a
  pinned shape.

## [0.1.0] — 2026-05-06

Initial release.

### Added

- `Etcher.Layer` Phoenix LiveView function component — attaches an
  annotation overlay to a named Fresco viewer and adds a pencil button
  to its nav column.
- `Etcher.Storage` behaviour — pluggable storage adapter contract with
  four callbacks (`create/1`, `list_for/2`, `update/2`, `delete/1`).
- `Etcher.Storage.Default` — bundled implementation backed by the
  `etcher_annotations` table. Reads the consumer's Repo from
  `config :etcher, repo: …`.
- `Etcher.Annotation` Ecto schema for the bundled table (UUIDv7 primary
  key, `target_type` / `target_uuid`, four geometry kinds: rectangle,
  circle, polygon, freehand).
- `mix etcher.gen.migration` — generates the `etcher_annotations` table
  migration into the consumer's `priv/repo/migrations/`.
- JS engine at `priv/static/etcher.js` — registers the `EtcherLayer`
  LiveView hook, draws shapes as SVG overlays anchored to image
  coordinates, emits `etcher:created` / `:updated` / `:deleted` /
  `:selected` events.
- Bottom drawing toolbar with rectangle / circle / polygon / freehand
  tools; pencil-button toggle integrated with Fresco's nav column via
  `handle.appendNavButton/3` (Fresco 0.2+).

[0.2.2]: https://github.com/alexdont/etcher/releases/tag/v0.2.2
[0.2.1]: https://github.com/alexdont/etcher/releases/tag/v0.2.1
[0.2.0]: https://github.com/alexdont/etcher/releases/tag/v0.2.0
[0.1.0]: https://github.com/alexdont/etcher/releases/tag/v0.1.0
