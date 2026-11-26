# Flow camera: one continuous ride instead of a cut every second

Flow is the default camera grammar for every short (SKILL.md "Camera grammar"; hard cuts only when asked for). The
tested code is in the project starter at `src/videos/_starter/flow/` (see its README). The shot-plan checklist is in
SKILL.md.

Units: **px = pixels at 720x1280** (×1.5 for 1080x1920), **f** = frame at 30 fps.

## 1. Transition toolkit (what replaces the cut)

| # | Move | How it works |
|---|---|---|
| T1 | **Dissolve in motion** | A 6-10 f cross-dissolve. At least one side is moving (usually a push-in or truck), and the incoming flight is already moving when it starts. Use it for most place changes. |
| T2 | **Sky bridge** | Tilt up off the subject into empty sky, hold the sky ~10 f, dissolve (the shared sky hides the swap), then tilt or dive down into the new place. |
| T3 | **Foreground wipe** | A big object (vehicle, pole, pillar) crosses the lens at speed with blur. Cut on the frame where it covers ≥ 80 % of the picture. |
| T4 | **Push-through** | Dolly fast into an opening (window, doorway, tunnel) until its frame or a dark wall fills the lens, then dissolve or cut to the inside, still moving forward. |
| T5 | **Pan-off reveal** | The camera keeps moving past the character, who leaves the frame, and the next subject slides in from the other side. Same place, new idea, no edit. |
| T6 | **Rail cam / swoop** | A very low camera skimming along a line (rail, plank, rope) at 50-150 px/f with blur, easing out onto a character who pops in at the edge. Also a swoop down from a character to a detail. |
| T7 | **Flash cut** | A 3-4 f white flash on the biggest impact, the only hard cut you can see (`FLASH_AT`). |

Rules that hold across all of them:
- Never let both sides of a transition be static. A dissolve between two still frames reads as a slideshow.
- Keep the momentum. If the outgoing move pushes in, the incoming one keeps pushing in (or moves the same way on
  screen) for at least 10 f.
- Hide changes behind uniform things: sky, a wall, a dark interior, an object filling the lens, blur.

## 2. What makes it feel fluid
1. **It almost never cuts.** Two or three visible hard cuts per minute at most. Every other place change is a short
   dissolve that happens while the camera is moving.
2. **The camera never stops.** Aim for under 3 % still frames (< 0.3 px/f). Between moves the base speed is about
   8 px/f, so one move flows into the next.
3. **The beat rate comes from moves, not cuts.** About 7 camera moves per 10 s: every new idea in the voice gets a new
   framing, delivered as a move.
4. **Moves are fast and short, and they blur.** Ease in and out over about 6 f. Anything over ~30 px/f needs the
   camera motion-blur pass, which is what makes fast moves look smooth instead of jumpy.
5. **It is always pushing in.** True fly-throughs (the camera travels through the set, so parallax grows) beat zooms.
6. **Low, close, wide lenses.** The speed you see comes from near objects. A fast move with nothing near the lens looks slow.

## 3. Recipe (story.ts + the composition .tsx)

### 3a. Shot plan: "flights" instead of shots
- Group the script into **flights** of 3-8 s, one per place (8-14 per minute).
- Inside a flight, every voice beat gets a **camera key** (every 20-45 f, on the word): a new framing reached by a
  6-14 f glide, never `cut: true`.
- Between flights, pick a transition from §1 and write it in SHOTPLAN.md next to the flight (e.g. `F3→F4: T4
  push-through the window`).
- Plan the **exit direction** of each flight and the **entry direction** of the next one together.

### 3b. Camera keys: carrier motion, never a hold
A **carrier** is a framing that keeps travelling at 4-12 px/f (a slow dolly, truck or orbit) plus a push-in. Keys
glide between carriers, so the motion never drops to zero. The carrier is `KC` in `flow/camera.ts`:
`KC(f0, pos, look, fov = 40, roll = 0, drift = 6, rate = 0.006)`. `drift` is the sideways orbit in px/f at 720p
(negative = the other way), `rate` is the dolly-in per frame. Time is signed, so the carrier is already moving before
`f0`, which is what a dissolve needs.

```ts
// a flight: keys every 20-45 f on the words, 6-14 f glides, carriers between, no cuts
// key(400, KC(400, w(3, 1.2, -6), w(0, 1.4, 0), 38, 0, 6), 8),
// key(432, KC(432, w(-2, 0.4, -3), w(0, 1.1, 0), 46, 0.06, -5, 0.007), 10),  // low camera, roll on the comic beat
```

### 3c. Camera motion blur
A deterministic camera-only blur (`flow/motionblur.ts`). It rebuilds each pixel's world position from depth, projects
it with the camera from half a frame earlier (a 180° shutter) and smears along the difference. Put it after the lens
blur and before bloom. `FlowShot` wires it.

```ts
placeCamera(prevCam, rig.camBase(id, f - 0.5), cam.aspect); // camBase = camAt WITHOUT kicks: kicks must not smear
camBlur.set(cam, prevCam, blurOn(rig, timeline.flights, timeline.xfade, id, f)); // off across hard cuts
```
- `maxLen` 0.12 caps the smear at 12 % of the frame.
- Measure the smear in frame heights: `length(vel * vec2(9.0/16.0, 1.0))`.
- Character cards that do not write depth smear with whatever is behind them. Check a close-up during a fast move; if
  it looks wrong, give the cards `depthWrite: true` with `alphaTest: 0.5`.

### 3d. Dissolves in motion
`XFADE[id] = n` renders both flights' canvases with `layersAt`.
- Use `n` = 8 (6-10); 10-12 for a sky bridge.
- The outgoing flight's last key must still be moving at `a + n/2`: extend its carrier past its `b`.
- The incoming flight's first key must already be moving at `a - n/2`: start its carrier early, `KC(a - 4, ...)`.

### 3e. Hidden cuts (T3, T4)
- **Foreground wipe:** a FOREGROUND prop crosses the lens fast at the end of the flight. Put the flight boundary on the
  first frame it covers ≥ 80 %, and start the next flight on a matching dark or blurred frame, or a 4 f XFADE.
- **Push-through:** end the flight with a glide into an opening fast enough to blur (≥ 40 px/f), with the frame or the
  dark interior filling the lens. The next flight starts inside, still dollying forward, through a 4-6 f XFADE.

## 4. Flow-only gotchas (fix every one when building or converting a short)
1. **Per-shot state shows at every old shot boundary.** A continuous camera reveals state that hard cuts used to hide:
   - Cast: one state by time across the whole flight, never per shot.
   - Lighting: freeze the sun per flight (`FlightLighting.sunFor`), or the light jumps mid-move.
   - World props keyed by `id ===`: check each one.
2. **Routes need clearance.** A glide sweeps a straight line through the set. Keep ≥ 0.3 m from every prop box, and add
   a mid key to go over or around. A prop within ~0.5 m of the lens reads as a flat blob unless it is a recognisable wipe.
3. **Interiors move 2-3× too fast with outdoor-sized keys.** In a small room every metre of travel is huge on screen:
   - at most one big move per ~40 f, and each big move takes ≥ 24 f;
   - let carriers (drift ≤ 4) carry the in-between beats;
   - send big reframes (close-up → wide) through a dissolve in motion, not a fly across the room.
4. **Measure, don't guess.** `python scripts/camspeed.py clip.mp4` reports still frames, median and peak speeds and
   hard cuts. `python scripts/vsheet.py clip.mp4 out.jpg --first <film frame> --frames 0:188:3` makes a contact sheet.
