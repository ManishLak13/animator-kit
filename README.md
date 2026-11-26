# Animated Story Shorts — Claude skill + project starter

Make 55-70 s vertical animated story shorts with Claude Code: flat cartoon characters in a lit 3D world, a continuous
flowing camera with motion blur, lip sync, burned-in captions, synthesized sound effects and music. Everything renders
with three.js inside Remotion on your own computer. No AI video generator.

## What's inside
| Folder | What it is |
|---|---|
| `skill/` | The Claude skill. `SKILL.md` is what Claude reads; `templates/` holds the worked examples and code; `references/` holds the look targets and the camera recipe. |
| `project-starter/` | A ready Remotion project: dependencies, the tested flow-camera starter (`src/videos/_starter/`), a smoke test and all helper scripts. |

## Install
1. **Skill:** copy the `skill/` folder into your Claude skills folder (e.g. `~/.claude/skills/animated-story-shorts/`),
   or upload it as a skill in Claude.
2. **Project:** put `project-starter/` somewhere with plenty of free disk space (renders cache several GB), then:
   ```bash
   cd project-starter
   npm install
   python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
   source env.sh
   npx remotion render src/index.ts StarterTest out/_startertest.mp4 --scale 0.5
   ```
   If the smoke test renders, you're ready. Ask Claude: "Use the animated shorts skill to make a short about …".
3. **Caption font:** add a heavy rounded font as `project-starter/public/captions/caption.ttf` (for example a free
   OFL font such as Nunito Black). No font is bundled.

You need Node 18+, Python 3.10+, ffmpeg, and Claude Code (a paid Claude plan).

## What this edition adds to the original skill
- **Lit-world pipeline** (`skill/templates/lit/`, now the default): physically based materials, Poly Haven CC0
  textures/models/HDRIs, soft shadows, ambient occlusion, light shafts, lamps, screens, bloom, and lit character cards
  with lip sync. Worked example: "Hacker Gold".
- **Flow camera:** continuous drifting camera keys, dissolves in motion, camera motion blur, per-flight lighting, and
  the transition toolkit (`skill/references/CAMERA_FLOW.md`, code in `project-starter/src/videos/_starter/`).
- **The 2026-11 standard:** updated script, camera, character and world-quality targets in `SKILL.md`.
- **Burned-in captions** (`CaptionLayer.tsx` + `make_captions.py`).
- **Project starter** with a smoke test and measuring tools (`camspeed.py`, `vsheet.py`, storyboard sheets).

## Credit and licence
Built on **claude-animated-shorts** by **Mr omi**, released free under the MIT licence:
https://github.com/mromidev/claude-animated-shorts. His original engine (`templates/bridge/`, `templates/audio/`)
and look reports (`references/`) are included under that licence. See `LICENSE`.

The original's reference frames are not included (they come from third-party videos). The look reports still mention
image paths from that study; they are not needed to use the skill. To match a new look, collect your own reference
frames and keep them private.

Results vary. The skill gives Claude a proven method; your story, script and voice decide how a short performs.
