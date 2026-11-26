# Flow starter

The tested flow-camera pieces that every new cartoon short starts from. The camera grammar (flights, carriers, dissolves,
blur) is described in the skill: `SKILL.md` ("Camera grammar") and
`references/CAMERA_FLOW.md`. This folder holds the code only. It has no story, assets, text or timings.

| File | What it is |
|---|---|
| `flow/camera.ts` | Camera keys and the drifting carrier `KC`, `glide`, `makeCameraRig` (camAt / camBase / cutBetween / keyEnd, impact kicks), `placeCamera`. `cutKey` and `K` are for hard-cuts mode only. |
| `flow/timeline.ts` | `makeTimeline(FLIGHTS, XFADE)`: `flightAt`, `layersAt` (dissolve layering: outgoing opaque underneath, incoming fading in on top). Checks that flights are back to back. |
| `flow/motionblur.ts` | `CamBlur`, the camera motion-blur post effect (depth + half-frame-earlier camera, 24 taps), and `blurOn` (off across hard cuts). |
| `flow/lighting.ts` | `FlightLighting`: sun frozen per flight (mean view direction of the whole flight), every light value re-applied every frame. |
| `flow/FlowShot.tsx` | `FlowStack` (canvases stacked for dissolves, overlays on top) and `FlowShot` (one flight's canvas: places the cameras, calls your world, wires the blur between your `before` and `after` passes). |
| `test/StarterTest.tsx` | 4 s smoke test, composition `StarterTest`: two block sets, a blurred whip, a moving dissolve, a light change, a kick. |

## Start a new short
1. Copy the look and the flow pieces:
   ```bash
   cp -R src/videos/_starter src/videos/<name> && rm -rf src/videos/<name>/test
   ```
   Then copy the look files from the latest delivered short (or the skill's `templates/bridge/`) into `src/videos/<name>/`:
   world.ts, build.ts, paint.ts, lights.ts, shade.ts, toon.ts, cast.ts, cardshade.ts, ink.ts, lensblur.ts, grade.ts,
   CaptionLayer.tsx. Leave out that short's story.ts and composition .tsx, which you replace with the steps below.
   Leave out its old motionblur.ts too: `flow/motionblur.ts` replaces it.
2. **story.ts:** write `FLIGHTS` (`{id, a, b, light, place, ...}`, ids 1..n, back to back), `XFADE`, `FLASH_AT`, the
   camera keys per flight, kicks, and the DOF table. Export
   `timeline = makeTimeline(FLIGHTS, XFADE)` and `rig = makeCameraRig(CAMS, KICKS)`.
   Every reaction lands 0-3 f before its word.
   - one key per voice beat, on the word: `key(f, KC(f, pos, look, fov, roll, drift, rate), dur)`.
   - the first key of a flight that is entered by a dissolve starts at `a - n/2` or earlier.
   - the last carrier of a flight that dissolves out has to keep moving until `b + n/2`. KC does this unless another
     key follows.
3. **world.ts:** make the World match `FlowWorld` (`root` plus `update(id, f, cam, scene)` that returns the focus point).
   FlowShot places the camera before it calls `update`, so delete the camera block in world.ts. Replace the per-shot
   `shotSun` with `FlightLighting.sunFor`, and set every light, tone and fog value every frame in `update` (call
   `untone` on the fog colour after `apply` if the look uses it). Key cast and props by **time within the flight**, not
   by old shot ids.
4. **Composition (`<Name>.tsx`):** load the kit with delayRender as before, then render
   ```tsx
   <FlowStack layers={timeline.layersAt(f)} background="#cfe3f2"
     render={(l) => <FlowShot id={l.id} alpha={l.alpha} rig={rig} timeline={timeline} makeWorld={makeWorld} makePost={makePost} />}>
     {flash}{captionsOn() && <Captions />}
   </FlowStack>
   ```
   `makePost(scene, cam)` returns `{ before: [ink, lens.pre, lens.main], after: [bloom, tone, grade], frame, dispose }`.
   Build it from the effects in the latest short's composition (bloom with its 1920-high MIP chain, NEUTRAL tone
   mapping, grade). In `frame`, set the lens focus from the focus point plus `dofAt(f)`, and the grade from the flight's
   light. `makeWorld` and `makePost` must be module-level functions (or useCallback), never new on every render.
5. Register the composition in `src/Root.tsx`, run `npx tsc --noEmit`, then render a low-res preview and check it on
   **video frames**:
   ```bash
   python scripts/camspeed.py clip.mp4
   ```
   ```bash
   python scripts/vsheet.py clip.mp4 out.jpg --first <film frame> --frames 0:188:3
   ```
   Compare the speed figures with the shot-plan checklist in SKILL.md.

## Hard cuts (only when the user asks for "hard cuts")
Use the same files. Make each shot its own flight. Inside a flight, use `cutKey(f, K(...))` for the cuts on the word
and `K` holds that push in (0.3-0.5 %/f). Leave `XFADE` empty except at changes of place or time. The blur stays on and
turns itself off across every cut (`blurOn`).

## Smoke test
```bash
npx remotion render src/index.ts StarterTest out/_startertest.mp4 --scale 0.5 --public-dir <an empty folder>
```
It takes about 12 s. Check frame ~34 (whip, streaks), 57-63 (dissolve with both cameras moving), and 64+ (golden light,
not day), then delete the mp4.
