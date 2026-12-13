# SmallVillage 2.0: developer handoff

Updated 13 December 2026, at commit `e64691b`. This handoff is for a developer joining to help **optimise the app**: its speed on phones, load time and the overall experience. Please read **section 2** before you change anything.

- **Live:** <https://small-village-eta.vercel.app/>. Vercel builds and deploys every push to `main`.
- **Repository:** <https://github.com/mendal2377-droid/SmallVillage>. It is public. Ask the owner for collaborator access, or send pull requests from a fork.
- **Stack:** static Vite multi-page site with three.js 0.186. There is no backend, no accounts and no secrets. Saved progress lives in the visitor's `localStorage`.
- **Classic app:** the original app is still served at `/classic.html`. Its old handoff is now [docs/HANDOFF_CLASSIC.md](docs/HANDOFF_CLASSIC.md), and the other files in `docs/` describe it too. Everything below is about the rebuilt app (2.0).

---

## 1. What the app is

A walkable, painterly toon-style 3D version of a small village in northern China, as the owner remembers it from childhood. The visitor plays **BaoDan**, a village boy (with a small dog), across all twelve months, with weather and a day/night cycle.

| Page | Entry | What it is |
| --- | --- | --- |
| `/` (`index.html`) | `src/v2/main.js` | The village. It opens on an illustrated map. Choosing a pin glides BaoDan down by paraglider, and from there he walks. |
| `/coast.html` | `src/coast/main.js` | The **dream coast**: an FFT ocean, palms, loungers with a sunset rest, and lagoon swimming over a reef. It is deliberately not part of the real village. |
| `/dive.html` | `public/dive.html` (served raw) | **Abyssal Garden**, a WebGPU deep-dive demo (MIT, vendored) with an added "back to the coast" link. |
| `/classic.html` | `src/entry.js` and friends | The original app, kept but no longer developed. |

**Things to do in the village:**
- talk to villagers, and run errands for Mum (money, 24 hidden toys);
- fishing (F), with a fishing journal;
- kites, catching dragonflies or fireflies, gleaning wheat, roasting sweet potatoes, sliding on ice, the tricycle and firecrackers;
- the vegetable garden (watering, picking, and 静心 "sit still");
- the bamboo island in the north pond;
- the bus stop at 村口 (it links to a separate city site);
- the New Year festival;
- a photo camera (P);
- the guide: a first-visit tour plus a "things to do" page in the journal (J).

**Controls**

| Device | Controls |
| --- | --- |
| Desktop | WASD to walk, Shift to run, Space to jump, drag to look, V switches 1st/3rd person, E to interact |
| Touch | thumb stick (a full push runs), 跳 jump button, drag to look, dock up the right edge |

---

## 2. Ground rules (please keep these)

1. **Deploying is the owner's call.** `main` is production. Work on a branch and open a PR or show the owner, and push to `main` only once they have said yes.
2. **No real personal information** in the app, commits, screenshots or clips:
   - no real names of people or of the village;
   - no real photos of the village, and no maps traced from them;
   - no personal contact details of the owner.

   The one exception is the city link at the bus stop, which names a real city because the owner asked for it.
3. **One person from the owner's past is intentionally never shown.** Don't add characters "based on" real people.
4. **Keep the look:** a painterly toon style, warm and quiet, with a glass-style HUD and few words on screen. Chinese comes first with English beside it, as it is now.
5. **Third-party code keeps its licence files:**
   - `src/coast/ocean/` is Ultra-Water (MIT);
   - `public/dive.html` is Abyssal Garden (MIT);
   - their notices are in `public/licenses/`.
6. Commit messages so far explain *what changed for the player*, in plain sentences. Please do the same.

---

## 3. Getting started

Use Node 22.12+ or 24 (the owner uses 24 on Windows), plus npm and git.

```sh
npm ci
npm run dev          # http://127.0.0.1:5173 (add -- --port 4173 to match the owner's setup)
npm run build        # dist/
npm run preview      # serves dist/ on 4173; use this when measuring speed, since dev mode is much slower
```

**Useful URL parameters** (on `/`):

| Parameter | Values |
| --- | --- |
| `quality` | `auto` (default), `low`, `high` |
| `month` | 1–12 |
| `hour` | 0–24 |
| `weather` | `clear`, `cloudy`, `overcast`, `rain`, `storm`, `snow`, `fog` |
| `sky` | a sky preset name |
| `view` | a named camera view |
| `mode` | `map` or `3d` |

Example: `/?quality=low&month=1&hour=17`.

**Saved state (`localStorage`):** clear it to get a "first visit" again.

| Key | Holds |
| --- | --- |
| `sv2-story` | money, errands, found toys |
| `sv2-diary` | the activity records |
| `sv2-fish-journal` | the fishing journal |
| `sv2-album` | photos taken with the camera |
| `sv2-found` | the guide's things-to-do ticks |
| `sv2-tour` | the guide's first-visit tour |
| `sv2-glides` | the paraglider landings |
| `sv2-sound` | the sound setting |
| `sv2-coast-visited` | whether the coast has been visited |

**Tests.** The `npm run test:*` scripts in `package.json` belong to the **classic** app. The 2.0 app is checked with ad-hoc headless Playwright scripts (see section 7). A small 2.0 smoke test would be a welcome addition.

---

## 4. How the village page works

### 4.1 Files (`src/v2/`, about 10k lines)

| Area | Files |
| --- | --- |
| Boot, loop, HUD wiring, quality | `main.js` (the hub; start here) |
| World assembly | `village.js`: loads `public/models/v2/*`, places the kit as **InstancedMesh** tiles plus a far **BatchedMesh**, handles LOD by distance and swaps the seasonal palette |
| Shading | `toon.js`: `makeToon()`, the one material family used everywhere; shared `toonUniforms` (sun, wind, rain, night glow, player position, build wave) |
| Sky, weather, time | `climate.js` (sky dome, fog, clouds, rain/snow, calendar), `ambience.js` (sound beds), `nightlights.js` |
| Ground cover | `crops.js` (fields by month), `flora.js` (flowers, shrubs), `grass.js` (grass tufts on 8 m tiles, wind and trampling in the shader), `nature.js` (willows, drifting petals and leaves, butterflies and dragonflies) |
| Water | `water.js` (stones, ripples, wakes); the shore shading lives in `toon.js` (`SV_SHORE`) and `village.js` (`shoreOf`) |
| Places | `garden.js` (vegetable garden), `island.js` (bamboo island and bridge), `entrance.js` (bus stop and bus), `festival.js` (New Year: couplets, lanterns, market) |
| Life | `creatures.js` (child rig, dog, poultry, cats, the follow camera), `people.js` (villagers with schedules: washing, carrying, chatting), `traffic.js` |
| Player | `../walk.js` (walking controller and collisions, shared with classic), `baodan.js` (the BaoDan model worn over the old child rig, see 4.4), `glide.js` and `landing.js` (map → paraglider → walking) |
| Play | `activities.js` (the activity framework, offers, toasts, diary) and `acts/*.js` (one file per activity), `fishing.js`, `story.js` (errands, money, toys, the radar), `photo.js`, `guide.js` (first visit and things to do) |
| Look | `post.js` (bloom, grade, vignette, tilt-shift; **high tier only**), `build.js` (the "build wave" when the village first appears), `v2.css` |

### 4.2 Boot order (`main.js`)

1. **Renderer, camera and map UI.** `village.js` loads `village.json` plus `static.glb` and `assets.glb` (Draco, decoder in `public/draco/`).
2. In order: sky, crops, garden, island, entrance, nature, creatures and the dog, villagers, people, traffic, story, guide, activities.
   - Each step calls `bootMark(name)`; the timings are in `__sv2.boot`.
3. **The map shows.** Then `loadLater()` runs when the browser is idle (`requestIdleCallback`):
   - `warm()` compiles every shader with `renderer.compileAsync`, while the map is up and the loop is paused;
   - it then builds `water`, `flora`, `grass` and `festival`, and runs `warm()` again;
   - finally it sets `#v2-canvas[data-full="true"]`. Capture scripts wait for that attribute.
4. **The frame loop** (`tick`): each system's `update` runs in turn (see the code around `renderer.setAnimationLoop`). Then `village.updateLod(camera)` and the crop updates run, BaoDan is synced, and the frame is drawn, through `post.render` on high or `renderer.render` on low.

### 4.3 Quality tiers

`QUALITY.high` and `QUALITY.low` are defined at the top of `main.js`.

- **`auto`** picks `low` on touch screens, small screens, or 4 cores / 4 GB of memory or less.
- A device on `auto` that keeps averaging **more than 42 ms per frame** after the first 12 s drops once to `low`, with a toast.

The tier controls:
- pixel ratio (1.5 / 1.0);
- shadow map size (4096 / 1024) and shadow extent;
- LOD and cull distances (`near`, `lod1`, `smallCull`, `viewDist`);
- crop, flora and grass radii and density;
- fog and clouds;
- whether post effects run (high only).

### 4.4 BaoDan (the player character)

- **Model:** `public/models/v2/baodan.glb` (3.3k vertices, 22 bones, 9 face shape keys). It is built by script in Blender (section 6).
- **How it is used:** `baodan.js` keeps the old procedural **child rig** from `creatures.js` as an invisible puppet, because every activity animates that rig.
- **Free walking:** BaoDan plays his own clips (Idle, Walk, Run, Jump), blended by speed.
- **During activities:** the puppet's part rotations are copied onto his bones instead ("puppet" mode), with a 0.25 s crossfade between the two modes.
- **Face:** blinks, smiles and moods come from shape keys.

### 4.5 Data and caching

- **Village data:** `village.json` holds the layout, roads, ponds, nav boxes and instance lists.
- **Models:** `static.glb`, `assets.glb`, `creatures.glb`, `villagers.glb` and `baodan.glb`.
- **Caching:** Vercel caches `/models/*` for a day (see `vercel.json`). **Whenever you re-export a model, bump `MODELS_V` in `village.js`**, or browsers keep the old file.
- `public/textures/painted` (8 MB) is used only by the classic app.

### 4.6 Coast page

`src/coast/main.js` uses a separate WebGL2 HDR pipeline (MSAA) with the vendored Ultra-Water parts:
- the FFT ocean;
- the planar reflection;
- the underwater pass;
- PostFX.

`beach.js` holds the palms, loungers and sunset rest; `sealife.js` holds the reef 140–320 m out. The debug handle is `window.__coast`.

---

## 5. Debug handles

Open the console on `/`. `window.__sv2` exposes most of the app:

```js
__sv2.boot                       // boot timings per step (ms)
__sv2.renderer.info.render       // calls / triangles of the last frame
__sv2.setQuality('low')          // switch tier
__sv2.land(x, z, {id, zh, en})   // glide down at a spot (e.g. __sv2.land(-50, 96, {id:'home', zh:'家', en:'Home'}))
__sv2.setMonth(1); __sv2.setHour(18); __sv2.setWeather('snow')
__sv2.player.position            // BaoDan's eye camera; set x/z to move him
__sv2.step(1/60)                 // advance one frame by hand (useful when the tab is hidden or headless)
__sv2.guide().found              // what the visitor has found
```

There are also getters for most systems: `flora`, `grass`, `water()`, `people()`, `story()`, `acts()`, `festival()`, `avatar()` and others.

**Map coordinates:** home's gate is at about (−38.5, 97.5), the shop at (−117, 98.8), the bus stop at (50, −45), the bamboo island at (−226, −205) and the school at (−37, −173). In three.js, Y is up.

---

## 6. Assets: the Blender pipeline

Everything in `public/models/v2/` is generated by script; nothing is hand-modelled. Blender 4.x runs headless. On the owner's machine it is at `D:/soft/blender/blender.exe`.

| Step | Script | Output |
| --- | --- | --- |
| Asset kit (≈300 low-poly assets, one palette material, seasonal palettes) | `blender/rebuild/kit/build_kit.py` (+ `kit_*.py`, `palette.py`, `sky.py`; see `KIT.md`) | `sv_kit.blend` |
| Animals, villagers | `kit/build_creatures.py`, `kit/build_villagers.py` | `creatures.glb`, `villagers.glb` |
| Village layout | `blender/rebuild/layout/build_layout.py` (data in `layout_data.py`, geometry in `layout_geo.py`) | `village_layout.blend` |
| Web export | `blender/rebuild/export/export_web.py` (instructions at the top) | `village.json`, `static.glb`, `assets.glb` |
| BaoDan | `blender/rebuild/character/paint_baodan.py` (texture atlas), then `build_baodan.py` (mesh, rig, weights, shape keys, clips) | `baodan.glb` |

Notes:
- `.blend` files under `blender/rebuild/` are **git-ignored**: run the scripts to regenerate them.
- The fuller build history is in [blender/rebuild/PROGRESS.md](blender/rebuild/PROGRESS.md). Its top section is from October; later sections are appended below it.
- Blender works in Z-up and three.js in Y-up: `(x, y, z)` in Blender becomes `(x, z, −y)` in three.js.

---

## 7. Performance

### 7.1 Where it stands

Measured on 6 Dec 2026 with headless Edge on a desktop GPU, using the phone profile (`low` tier, 390×844, touch). These are desktop-hardware numbers, so expect several times longer on a mid-range phone.

| Metric | Before (`8631275`) | Now (`d3503f9`) |
| --- | --- | --- |
| Village ready (map usable) | 5.0 s | 3.9 s |
| First 3D frame after landing | 2.45 s | 1.16 s |
| Triangles in view (village lane) | 1.62 M | 1.21 M |
| Frame time | ~11–12 ms | ~11–12 ms |

The production JavaScript plus models come to about 4 MB to download. The models are Draco-compressed and the JavaScript is one main bundle.

### 7.2 What has already been done

- Flora, grass, festival and water extras are deferred until after the first frame.
- Shaders are compiled ahead of time (`compileAsync`) while the map shows, and production skips the shader-error readback (`renderer.debug.checkShaderErrors` is on in dev only).
- Waterside stones are lighter (184k → 46k triangles).
- Garden plants are culled beyond 120 m, and bamboo beyond 320 m (220 m on low).
- The insects are drawn in 4 instanced draws instead of 27.
- Post effects run on the high tier only.
- `auto` drops to `low` when frames lag.

### 7.3 Where the cost is now, and suggestions (most promising first)

1. **Distant geometry on `low`.** The home quarter is about 104k triangles and the far BatchedMesh about 87k; poplars and broadleaf trees dominate the rest. Options:
   - a cheaper far-tree LOD (cards or impostors);
   - a shorter `viewDist` on low;
   - fewer far houses.
2. **First-time tile placement.** The rest of the first-frame cost is tiles, flora and grass being placed the first time they come into range. Options:
   - spread the placement over several frames (a time-sliced queue);
   - precompute the placement in `village.json`.
3. **Shadows.** One directional shadow map covers a 110 m (low) or 220 m (high) extent. Options:
   - on low, render the shadow map less often (every 2nd or 3rd frame), or only near the player;
   - static baked ground shadow for the buildings.
4. **Draw calls.** Tiles are InstancedMesh per asset per tile, so call counts climb in dense views. Check `__sv2.renderer.info.render.calls` at home and over the fields. BatchedMesh could replace more per-tile instancing.
5. **Download and start.** Options:
   - split the bundle per feature (festival, fishing, activities could be dynamic imports);
   - KTX2 or meshopt instead of Draco for faster decoding on phones;
   - check the order and caching of `village.json` (700 kB) and the GLBs.
6. **Per-frame JavaScript.** About 20 systems update every frame (people, creatures, story radar, nature, guide…). Many could update at a lower rate when far away or off-screen. The radar canvas redraws every frame.
7. **Coast page.** The FFT ocean plus reflection plus HDR post is heavy on phones. Touch screens already get a lighter setting near the top of `src/coast/main.js`: 0.6 resolution, MSAA 2, reflection at 0.35 scale. A lower FFT resolution and no planar reflection on phones are the next steps.
8. **Real-device profiling.** Real-device profiling has not been done yet. Chrome remote debugging (Android) or Safari Web Inspector (iOS) will tell more than any desktop number.

### 7.4 How it was measured (please keep measurements comparable)

- **Build first:** run `npm run build && npm run preview`, never dev mode.
- **Browser:** Playwright with `channel: 'msedge'` or Chrome, headless, with `--enable-gpu --ignore-gpu-blocklist` (`--use-angle=d3d11` on Windows).
- **Phone profile:** `{viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}`. Add CPU throttling through CDP (`Emulation.setCPUThrottlingRate`) if you want, but throttled numbers were noisy.
- **When the village is ready:** wait for `document.querySelector('[data-full]')`, read `__sv2.boot`, then `__sv2.land(...)`, and time until walking starts (`[data-navigation-mode="walk"]`).
- **Frame cost:** sample `__sv2.renderer.info.render` and the frame times over about 10 s of walking.
- **Model:** `scripts/clips/capture.mjs` is a fuller example of driving the app headlessly. It is used to film the social clips.
- A hidden browser tab throttles `requestAnimationFrame`. Use `__sv2.step()` to advance frames by hand when needed.

---

## 8. Gotchas

- **Shader variants:** `makeToon` builds them from defines (`SV_GRASS`, `SV_SHORE`, …) and uses `customProgramCacheKey`. When you add a variant, give it a distinct cache key, or three.js will reuse the wrong program.
- **Shader errors are invisible in production builds** (the check is off). Test shader changes in `npm run dev`.
- **The build wave** (`uBuild`) raises instanced pieces from below ground when the village first appears. If the village looks empty in a test, call `__sv2.build.skip()`.
- **Collisions** come from nav boxes and surfaces in `village.json`, plus the extra ones added in `garden.js` and `island.js`. Water has collision boxes too, which once blocked the island ramp.
- **Map pins and links:** the map's `pointerdown` handler ignores `.v2-pin`, `.v2-mode` and `a` elements. Keep that when adding links to the map, or clicks get swallowed.
- **The old child rig:** BaoDan hides it, but activities still animate it. Don't remove it.
- **The guide** checks what has been found every 0.6 s by reading diary records and positions. New activities should call `api.record('<id>', …)` and can get a line in `THINGS` in `guide.js`.
- **Windows line endings:** git converts CRLF to LF. That is expected.

---

## 9. Ideas the owner has heard but not chosen yet

Ask the owner before starting any of these:
- quick travel (tap a place on the map);
- remembering the last place and time between visits;
- a loading screen that shows the village building itself;
- separate music and ambience volume, and a Chinese/English switch;
- BaoDan's face reacting to events (geese, fish bites, chats).
