# SmallVillage 2.0 — progress checkpoint

Saved 21 October 2026: Phases 1–9 done and live. Since 21 Oct 2026 the rebuilt village is the front page, https://small-village-eta.vercel.app/ (`index.html`, formerly `village-2027.html`, whose old address redirects to `/`). The original app is at https://small-village-eta.vercel.app/classic.html (`classic.html`), linked from the new page. Work continues on `main`. Resume from here.

- **Plan:** `D:/blender/hometown/REBUILD_PLAN.md` (phases, research, decisions)
- **Repo:** `D:/blender/test0910/SmallVillage`, branch **`rebuild-2027`**. It is local only and not pushed. `main` is untouched, and the live site still runs the old version.

## Decisions (all settled)

- The coast, beach and forest lakes stay only as a separate "dream area", never visible from the real village.
- Ponds follow the satellite map (3 ponds). The 文化大院 in the north-east is the school.
- The old friend is not shown.
- The avatar is a typical village child with a small cute dog.
- Detail: the home quarter is fully detailed, the rest of the village is medium detail, and the horizon uses painted strips.

## Done

| Phase | Result | Where |
| --- | --- | --- |
| 1 Art direction | Approved painterly toon look: two-tone warm/cool shading, no outlines on landscapes, painted sky dome | `blender/rebuild/build_style_lab.py`, `STYLE_FRAMES.md`, `renders/*.jpg` |
| 2 Asset kit | 304 assets, all within triangle budgets. One palette material with seasonal palette swap | `blender/rebuild/kit/` (see `KIT.md`) |

Kit batches:

1. Trees, crops and ground cover
2. Buildings: 8 courtyard plots, house blocks, gates, walls, sheds, the school
3. Roads, ditches, river, bridges and utilities
4. Props and vehicles
5. Animals — **deferred to Phase 6**, together with the avatar and dog
6. Clouds, horizon strips, and 10 sky and light presets (`sky.py`)

Regenerate the kit (`sv_kit.blend` is ignored by git):

```sh
"D:/soft/blender/blender.exe" -b --factory-startup --python blender/rebuild/kit/build_kit.py -- --sheet --preview
```

Use `--groups <name,...>` to render only some review sheets. `presets` renders the sky preset scene.

## Phase 3, village layout — first pass done (20 Oct 2026)

`blender/rebuild/layout/` builds `village_layout.blend` (ignored by git) from the kit and the authoritative house:

```sh
"D:/soft/blender/blender.exe" -b --factory-startup --python blender/rebuild/layout/build_layout.py -- --month 8 --preset "summer afternoon" --render overview,plan --preview
```

Cameras: `overview`, `plan`, `satellite`, `main road`, `north pond`, `avenue`, `home aerial`, `home courtyard`. Underscores also work in names.

- **`layout_data.py`:** the satellite trace in map metres, with scale bar 86 px = 50 m. `to_world()` puts the star (map 565, 400) on the existing house origin (−37, −109), so the old house and walk coordinates still hold. It covers roads and lanes, three ponds, ditches, the south canal, bridges, housing regions, exclusions, tree belts and the field extent.
- **`build_layout.py`:**
  - appends the kit;
  - builds the terrain as an adaptive quadtree with holes for water (21k cells merged to about 400 faces), replacing the earlier boolean approach, which failed;
  - chains road, ditch and canal modules;
  - generates courtyard rows facing south onto lanes (515 plots, 46 gardens) and places the school;
  - brings in the toon-converted home quarter (house plus photographed neighbours), with the plots kept clear of it;
  - adds poplar avenues, pond willows, the west shelterbelt, field parcels by month, well huts and stakes, poles with catenary wires, solar lamps and the transformer;
  - adds the horizon ring and clouds from the sky preset.
- **Review images:** `layout/renders/*.jpg`.

### Phase 3 second pass — done (20 Oct 2026)

- **Fit check:**
  - The `satellite` camera renders an orthographic top view exactly matching the traced crop. `renders/satellite_overlay.jpg` blends it 50/50 with the gridded satellite image.
  - Roads, ponds and house rows line up. The block between the north pond and the school is now fields, as on the satellite.
  - Four `GROVES` traced from the satellite canopy are planted with trees instead of plots.
- **Home quarter:**
  - 18 photo-based props in the courtyard, alley and terrace, at real positions on the courtyard slab. They are seasonal: corn drying in September–October and chillies in September–February.
  - 15 standalone house blocks fill the spots next to the house, ponds and groves where a full courtyard plot does not fit.
- **Near the views** (avenue, home, main road, north pond):
  - Kit crops at the month's growth stage: full detail within 60 m, LOD1 to 110 m, kept clear of road corridors.
  - Verge grass, plus wildflowers in April–September.
- **Current counts:** 432 plots, 51 gardens, 15 infill blocks, 459 grove trees, about 11.9k objects. A build takes about 1.5 minutes plus renders.

### Phase 3 closed (20 Oct 2026)

- **Season check:** `renders/seasons_*.jpg` compare May (golden sunset, ripe wheat), August, October (golden poplars, sown wheat) and January (bare poplars over green winter wheat in haze) for the avenue, overview, home aerial and courtyard.
- **Fixes from that check:**
  - September now uses the summer palette; poplars turn only in October–November.
  - The winter-haze exposure is lowered so white walls don't clip.
- **Dream area:** the `DREAM AREA anchor` empty sits 6 km east of the village centre, far beyond the horizon ring. It marks where the web build loads the coast, beach and forest lakes after a deliberate transition.

## Phase 4, web export — first version done (20 Oct 2026)

```sh
"D:/soft/blender/blender.exe" -b --factory-startup --python blender/rebuild/layout/build_layout.py -- --export --month 8
"D:/soft/blender/blender.exe" -b blender/rebuild/layout/village_layout.blend --python blender/rebuild/export/export_web.py
npm run dev   # then open http://127.0.0.1:4173/village-2027.html  (?view=avenue&month=1&sky=winter%20haze%20morning)
```

- **Export** (`blender/rebuild/export/export_web.py`) → `public/models/v2/`, 2.6 MB in total, Draco-compressed:
  - `assets.glb` (1.3 MB): every kit mesh once, with no materials.
  - `static.glb` (0.85 MB): terrain, ponds, fields and the merged home quarter (104k triangles, materials named).
  - `village.json` (0.45 MB): 7,994 instances under 63 asset keys with leafy/bare states and LODs, seasonal props with their months, the palette, the crop calendar, sky presets, wires, viewpoints, and the home and dream anchors.
- **Web preview** (`village-2027.html`, `src/v2/`). The original app is unchanged; `vite.config.js` builds both pages.
  - `toon.js` ports the painted toon shader onto `MeshLambertMaterial`, giving matching light, ramp and tints.
    - Lighting matches Blender: three.js light intensity equals the Blender sun strength, ambient is π × world strength, and there's no tone mapping.
    - The palette's water cell, the ponds and the fields have their own shader branches: animated water with algae, and crop stripes coloured from the crop calendar.
  - `village.js` builds `InstancedMesh` tiles of 300 m. Full detail is per instance within 70 m of the camera (re-split every 10 m), with LOD1 to 450 m and LOD2 beyond. Distant tiles cast no shadows.
  - Seasons swap the palette texture, leafy/bare geometry, crop colours and seasonal props.
  - Sky dome, sun, ambient light and fog come from `sky.py`; clouds come per preset.
  - `main.js` has orbit and simple eye-height walking (no collisions yet), plus month, sky and viewpoint selectors.
  - `window.__sv2` is a test hook that renders one frame on demand and returns draw calls and triangles.
- **Measured** (hidden pane, shadow pass included): 1.4–3.0 M triangles and 200–400 draw calls per view, 8–14 ms per frame. The build passes.

### Phase 4 completed (20 Oct 2026)

- **Walking with collisions:** the preview reuses the app's `src/walk.js` (sliding, stairs, drag-to-look, touch input).
  - `export_web.py` writes `village.json.nav` with 5,743 oriented boxes:
    - one per courtyard plot and house block, plus the school;
    - trunks, poles and huts;
    - water as boxes along the ditches, canal and pond interiors, with gaps wherever a road or bridge crosses.
  - It also includes the original house boxes and stair/floor surfaces inside the home quarter (same coordinates), so the house walk and stairs work as before.
  - **Tested:**
    - from the main road, walking north stops at the first row of courtyard plots;
    - on the pond bank, the player stops at the water;
    - in the courtyard, the player stops at the house front and at the laundry line.
- **Run-time crops** (`src/v2/crops.js`):
  - Kit crops at the month's stage around the player, from the exported field parcels, kept off road corridors.
  - Placement is stable (world grid with hash jitter) and refreshes every 6 m.
  - Ranges: full detail within 25 m and LOD1 to 60 m on high; 12 m and 30 m on phones.
  - Crops are hidden when the camera is above 40 m.
- **Quality tiers:** `high` / `low` ("Phone"), with `auto` picking low for touch devices, small screens or weak CPUs. A selector and `?quality=` set it by hand.
  - The phone tier lowers pixel ratio, shadow map size and extent, near-detail and LOD distances, and crop radius.
  - It sets a 900 m view distance with stronger fog, casts shadows only from full-detail tiles, and shows fewer clouds.
  - Small field details (stakes, well huts, wellheads) are distance-culled on both tiers.
  - Phone layout: the touch D-pad appears while walking, and the control panel folds to its title.
- **Measured** (shadow pass included):
  - high: 310–390 draw calls, 1.4–4.1 M triangles;
  - phone: 230–290 calls (207 at phone size on the avenue), 0.7–2.0 M triangles.
- **Remaining performance work (Phase 9):** merge per-tile variants with `BatchedMesh`, and atlas the 89 home-quarter materials. Rideable vehicles (splitting `wheels`) wait for the activities phase.

## Phase 5, main page — done (21 Oct 2026)

`village-2027.html` opens on the **painted map**, with **Map / 3D** modes. Choosing a place starts a **paraglider landing**, which hands over to walking.

- **Map sheets:**
  - Blender's `mapsheet` camera renders orthographic views of `MAP_SHEET` (an 1100 m square, 4096 px) for April, August, October and January.
  - `blender/rebuild/layout/paint_map.py` (Pillow + numpy) paints them: mode-filter brush patches, warmer colour, light ink edges, paper grain and wash, and an irregular paper-fade border.
  - Output: `public/images/v2/map_{spring,summer,autumn,winter}.webp`, 2048 px, 165–220 KB each.
- **Places:** `layout_data.PLACES` has ten spots with Chinese and English names, a landing point and a "look toward" point. The exporter writes `places` and `mapSheet` into `village.json`. Home is the house lane start, looking north toward the gate.
- **`src/v2/landing.js`:**
  - 2D map with pan, wheel zoom and pinch.
  - Pins stay readable when zoomed.
  - Tapping anywhere lands "here".
  - The dream coast is a faded inset marked as coming later.
  - The 3D mode projects the same pins over the orbit overview.
  - Map images follow the selected season.
- **`src/v2/glide.js`:**
  - A cubic Bezier from about 300 m up, with the final approach along the place's view direction.
  - Banking from the path's turn and a gentle sway.
  - A flare, after which the canopy folds away.
  - The glide lasts 11 s the first time and 6.5 s on repeat visits (localStorage `sv2-glides`). Any key or tap skips it.
  - A flat-celled red, yellow and white wing with lines frames the top of the view.
  - Landing calls `startWalking`. "↩ 地图 Map" returns to the chosen map mode.
- **UI:** The title is bilingual (小村 · SmallVillage). The developer panel (month, sky, view, quality) starts folded and hides while gliding. `?view=` still jumps straight to a view for tests. The test hook `window.__sv2` adds `land`, `glider`, `landing` and `backToMap`.
- **Regenerate:** render the map sheets (`build_layout.py -- --export --month N --render mapsheet`), then run `python blender/rebuild/layout/paint_map.py`. For data, run the export layout (`--export --month 8`) and then `export_web.py`.

## Phase 6, child, dog and animals — done (21 Oct 2026)

- **Kit batch 5** (`blender/rebuild/kit/build_creatures.py` → `public/models/v2/creatures.glb`, 86 KB):
  - Ten part rigs: a generic village child, a yellow village dog, a cat, a goat, brown and white hens, a duck, a goose, a magpie and a sparrow.
  - Each rig is an empty `RIG <name>` with rigid parts parented at their joints (`<name>:<part>`), 530–890 triangles per creature, using the shared palette.
  - The child's shirt and trousers are seasonal palette slots: a striped shirt in summer, a red top in winter.
  - Review sheets: `kit/renders/creatures_people.png` and `creatures_birds.png`.
- **`src/v2/creatures.js`:**
  - Procedural gaits (biped, quadruped with sit, wag and sniff; birds with walk, peck, flap and swim).
  - `createLife` handles the avatar, the dog and the animals; `createFollowCamera` handles the third-person view.
  - **Avatar:** the walk controller now drives an invisible `player` camera, so collisions and stairs are unchanged.
    - The visible camera follows the child (52° FOV) with a boom that shortens against walls.
    - In tight spots it switches to the child's eyes. V or the button switches first/third person.
  - **Dog:** follows at heel with steering around obstacles, and catches up when more than 28 m away. When placed, it starts somewhere with a clear line to the child (never behind a courtyard wall) and runs to meet you. It wags while you walk, sits when you stop, and sniffs about.
  - **Animals near the player** (refreshed every 25 m, removed beyond 140 m):
    - hens at plot gates (some in the family courtyard);
    - ducks and geese on the ponds (half as many in winter);
    - goats tethered beside the field roads;
    - cats near gates;
    - magpies and sparrow flocks, which fly off when the child comes near.
  - Each species draws each body part as one `InstancedMesh`, so draw calls don't grow with the number of animals.
- **Tested:**
  - the dog keeps heel at 1.6 m on the avenue and in the house lane;
  - 34 animals spawned around the home, 17 on the avenue;
  - about 390 draw calls with everything in view;
  - no console errors, and the build passes.
- **Regenerate:**
  - `blender -b --factory-startup --python blender/rebuild/kit/build_creatures.py -- --sheet`;
  - after palette changes, refresh `village.json` (re-run `export_web.py`, or rewrite its `palette` from `palette.py`).

## Phase 7, activities — fishing done (21 Oct 2026)

- **`src/v2/fishing.js`**: pond fishing the way village children do it, with a bamboo hand pole (手竿) and a float, and no reel.
  - **Spots:** `export_web.py` now writes `pondShapes` (water outlines and the water height) into `village.json`. Within 4.5 m of a pond edge, a "🎣 钓鱼 Fish · F" button appears. The child steps to the nearest standing room on the bank (the bank collider keeps walkers about 3 m from the water) and faces the water.
  - **Cast:** hold to swing the rod back, release to cast 3.5–8 m. The float arcs out with a plop, rings and spray. Bait is a worm (蚯蚓) or dough (面团); each changes the species odds.
  - **Watch:** the float bobs on the water. Nibbles are small dips with rings, and sometimes a small fish teases first. The real bite depends on the species: a crucian lifts the float until it lies flat (顶漂); a carp sinks it (黑漂); a grass carp drags it away; a loach or gudgeon makes it jitter. Each species has its own strike window (0.55–1.5 s).
  - **Miss:** striking too early sends the float flying back over the child's head, and the child scratches their head. Striking too late means "the fish stole the bait". Either way, one tap casts again.
  - **The fight:** hold to pull while the fish rests. When it runs left or right, let go and lean the other way (A/D or the ◀ ▶ buttons). Pulling against a run, or leaning the wrong way, raises tension. The tension bar goes green, then yellow, then red, then the line snaps. A big fish that isn't yet tired bolts when it sees the bank. The rod bends towards the pull and the line sags less as tension rises. Far out, the fish shows as a dark shadow with wake rings; near the bank it thrashes at the surface. The species stays a surprise until it is landed.
  - **The jump:** carp and especially grass carp may leap during a run. It plays in slow motion (the scene's time scale drops to 0.3 near the top), with spray and splash. Pulling during the leap throws the hook.
  - **Landing:** the fish swings out of the water into the child's hands. The camera turns to a front "photo" shot, the child hops, and the dog comes over.
  - **Catch card:** species (zh/en), length, weight (a·L³), number of jumps, pond, month, sky and bait, with "new species" and "biggest yet" flags. You choose Keep (into the red bucket beside the child) or Release (the fish splashes back).
  - **Journal (鱼谱, J or the 📖 button):** five species cards (unknown ones are silhouettes) with count and biggest length, plus the last 8 catches. Stored in localStorage under `sv2-fish-journal`.
  - **Conditions:**
    - The sky preset sets the bite rate: dusk, golden sunset, overcast and stormy skies are good; a summer afternoon is slow.
    - Ponds have their own species mix; grass carp and loach feed mainly in the warm months.
    - December to February the pond is frozen.
  - **Feel:**
    - Synthesised sounds: whoosh, plop, nibble tick, splash, rod creak, snap, chime.
    - Phone vibration on bites, runs, jumps and snaps (only after the first touch).
    - Slow motion for the rest of the scene too (`fishing.timeScale` scales the life update and the toon time).
  - **Controls:**
    - Space, F or the mouse on the view to act; A/D or the arrow keys to lean; B for bait; Esc to stop.
    - On phones, a panel replaces the walking arrows.
    - The camera stands over the shoulder, closer while watching the float, and further back on portrait screens.
  - **Pacing tested** with a scripted "good player":
    - an 18 cm crucian lands in about 6 s, a 45 cm carp in 19 s, and a 68 cm grass carp in 38 s (two jumps);
    - pulling the whole time snaps the line within a few seconds.
- **Hooks:**
  - `creatures.js` `life.setPosture(fn)` applies an activity pose after the walking pose.
  - `__sv2.fishing()` gives `start`, `press`, `release`, `setLean`, `forceBite`, `forceJump`, `state` and `clearJournal`.

### Next

- Phase 7, continued: the other activities in the new village (the old app's toys and adventures: kites, the swing, catching dragonflies, the tricycle ride, harvest work), with seasonal activities (sliding on the frozen pond in winter, wheat harvest in May). Ice fishing could also be added.
- Phase 8: climate and seasons (monthly calendar, weather, wetness, snow cover as a shader, wind, ambient sound).
- Phase 9: performance (BatchedMesh, home-quarter material atlas) and deploy. Switch `index.html` to the new page only when the owner agrees.

## Phase 7, other activities — first pass (21 Oct 2026, saved at the usage limit)

- `src/v2/activities.js`: a framework that offers activities by place, month and sky (a row of buttons; E starts the first one). Activities share the fishing panel and record their bests in a diary (`sv2-diary`), shown as "童年小事" in the journal. Sounds live in `src/v2/sounds.js`; helpers in `src/v2/acts/common.js`.
- `src/v2/acts/`:
  - **kite**: a swallow kite (沙燕), Mar–May and Sep–Nov on fields or roads. Pull in lulls, let go in gusts; the goal is 80 m of line. Tested.
  - **bugs**: dragonflies by the ponds on summer days, fireflies at dusk or night; catch with the bamboo net. Tested.
  - **roast**: sweet potatoes on autumn fields or in the winter courtyard. Tested.
  - **glean**: May–June. A combine harvester cuts swaths and leaves stubble (`crops.setCut`); pick up ears into a basket. Tested.
  - **ice**: the ponds freeze Dec–Feb (ice sheets); run-up, slide, steer and fall. Fishing is not offered on frozen ponds. Tested after a slide-length fix; the fall is not re-tested.
  - **firecrackers**: Jan–Feb near home; a string of crackers, red paper that stays on the ground, and a fountain (B). Tested.
  - **tricycle**: the electric tricycle with the dog in the cargo bed. The layout stores it inside the gatehouse room (too narrow to drive out), so it waits in the lane east of the courtyard at (−22.5, 108) and the static instance is hidden. The chase camera boom shortens against walls; if it is boxed in, the child turns it toward the longest open run. It parks where you get off, with a collider. Tested.
- **Checked:** the ice fall (a slide is about 10 m), gleaning visuals (stubble, basket, ears), the phone layout of the walking-activity panel (top), and no console errors.
- **Next:** Phase 8 (climate and seasons: monthly calendar, weather, wetness, snow cover as a shader, wind, ambient sound), then Phase 9 (performance and deploy).

## Phase 8, climate and seasons — done (21 Oct 2026)

- **`src/v2/climate.js`:**
  - A monthly calendar for the North China Plain: weather weights per month (fog and some snow in winter, windy springs, July–August thunderstorms, clear autumns).
  - Base wind per month.
  - The sun computed for the month and hour at 35° N.
  - The sky blended from the painted presets by sun height (night → dusk → golden → clear → afternoon, with a winter tint), with a weather overlay (overcast, storm, snow, fog) and cloud sets per weather.
  - "Auto" weather is seeded by the real date, so it is the same all day.
  - Effects around the camera: rain streaks (2600 or 1200 by tier), snowflakes, lightning with thunder, and clouds drifting with the wind.
  - The developer sky presets still override everything (the panel's "calendar" entry returns to the climate).
- **Calendar card** (top left): month ◀ ▶, an hour slider, weather chips (impossible ones are greyed out: no snow in summer, no storms in winter), "time runs" (one village hour per 40 s), and the sound toggle.
  - The default month is the real month and the default hour is 15:00.
  - URL parameters: `month`, `hour`, `weather`, `sky`.
- **Shader (`toon.js`):**
  - `uWet`: darker ground and puddles that mirror the sky, with rain drops.
  - `uSnow`: lying snow on upward faces, patchy when thin. It lingers in January and February.
  - `uRain`: drop rings on the ponds.
  - `uWind`: `SV_SWAY` bends trees and crops (`village.kitMatSway`).
  - Creatures use `kitMatDry`, so the child and animals stay free of snow and puddles.
  - Wetness rises quickly and dries more slowly; the ground snaps to the new state when the month changes.
- **`src/v2/ambience.js`:** a synthesised soundscape.
  - Wind follows the wind strength; rain and thunder.
  - Cicadas on summer afternoons; sparrows, songbirds and magpies by day; crows in winter.
  - Crickets on late-summer and autumn nights; frogs on warm nights, louder near the ponds.
  - A rooster at dawn and a distant dog.
  - Sound starts on the first touch or key, and the on/off setting is saved in `sv2-sound`.
- Activities and fishing read `climate.skyName()`, which adds `dawn` and `rain` to the preset names.
- Empty particle pools are hidden, so they cost no draw calls.
- **Tested:** rain, storm, snow (lane and roofs), fog, dusk and night views; the calendar card; no console errors. About 500 draw calls in the home courtyard (high tier, shadows included), to be reduced in Phase 9.
- **Next:** Phase 9: BatchedMesh and a material atlas for the home quarter, draw-call budget, mobile checks, then deploy (ask the owner before switching `index.html` or pushing).

## Phase 9, performance and deploy preparation — done locally (21 Oct 2026)

- **Far tiles batched** (`village.js`): LOD 1 and LOD 2 instances go into four `THREE.BatchedMesh` objects (LOD 1 or 2, plain or sway material) instead of one InstancedMesh per key and tile. Only the near (LOD 0) tiles and clouds stay instanced. Geometries with an odd attribute layout stay on the instanced path. The toon shader supports `USE_BATCHING`.
- **Home quarter merged:** about 70 plain-coloured static meshes became one merged mesh per opacity, with vertex colours.
- **No calls for empty things:** empty herds, crop pools and particle pools are hidden. Only goats and geese cast shadows (small birds and cats do not).
- **Collision grid** (`src/walk.js`, shared with the original app): an 8 m grid over the 5,743 boxes. `solidAt` takes 0.01 ms; life update 3.9 → 0.27 ms; a whole step 5.1 → 0.5 ms. The original app's checks pass (`test:walk`, `test:stairs`, `test:comfort`, `test:game`).
- **Draw calls (high tier, shadows included):** home 501 → 191, avenue 396 → 91, pond 266 → 157, overview 354 → 92. Phone tier: home 179, avenue 88, pond 150.
- **Production build:** `npm run build` makes both pages. `village-2027.html` transfers about 2.6 MB (assets.glb 1.3 MB, static.glb 0.8 MB, village.json 150 KB compressed, map 0.2 MB) and is ready in 0.8 s locally, with no console errors. The launch entry `smallvillage-dist` serves `dist` on port 4174.
- **Deploy (waits for the owner):**
  - Vercel builds `dist/` from GitHub `main`. Pushing `rebuild-2027` should give a Vercel preview URL for that branch, leaving the live site unchanged.
  - Making the new village the main page means merging into `main`, plus either renaming `village-2027.html` to `index.html` or adding a link or redirect. This needs the owner's agreement.
- **Possible later:** a smaller assets.glb (texture-free already, so geometry quantisation), one shared Draco loader, and code-splitting the 700 KB three.js chunk.

### Vercel preview (21 Oct 2026)

- The branch `rebuild-2027` is pushed to GitHub (`origin/rebuild-2027`), and Vercel built it: "Deployment has completed".
- **Preview page:** https://small-village-git-rebuild-2027-mendal2377-2948s-projects.vercel.app/village-2027.html
  - It asks for a Vercel login (Vercel's default protection for previews): open it while signed in to Vercel.
  - To share it without a login, turn off Deployment Protection for previews, or make a shareable link in the Vercel project settings.
- The live site (https://small-village-eta.vercel.app/) still serves `main` unchanged.

### Production deploy (21 Oct 2026)

- On the owner's instruction, `main` was fast-forwarded to `rebuild-2027` and pushed; Vercel deployed it to production.
- **Live:** https://small-village-eta.vercel.app/village-2027.html. Ready in 5.8 s over the network, no console errors.
- The root `/` is still the original app. Making the new village the front page means switching `index.html`, which needs the owner's word.

### Front page switched (21 Oct 2026)

- On the owner's instruction, `index.html` is now the rebuilt village and the original app moved to `classic.html`. `vercel.json` redirects `/village-2027.html` to `/` (307). Vite builds `index.html` and `classic.html`.
- The original app's browser tests now default to `http://127.0.0.1:4173/classic.html` (`BASE_URL` must point at the classic page).
- `npm run test` (world-browser) fails on the animal count ('25' vs '24'). This happens with the old `walk.js` too, so it is not caused by this work; the classic app's test expectation is out of date.
- Live checks: `/` has the title "SmallVillage · 小村", is ready in 0.8 s and has no console errors; `/classic.html` serves the original app.

## After launch: owner's suggestions (21 Oct 2026)

- **Sky and night:**
  - The dome draws a sun disc and glow that follow the real sun for the month and hour, a moon about half a day behind it, and twinkling stars on clear nights; cloud cover dims all three. After dark the light comes from the moon.
  - Windows light up pane by pane from dusk. The share rises to about 80 % in the evening and falls to a few before dawn (`climate.js` LIT table). The kit's palette glass cells and the home quarter's glass both glow.
  - Street lamps: 63 solar lamps along the village lanes and lamp arms on 10 power poles near the houses (`nightlights.js` adds them before grouping). Their heads glow with a halo and a pool of light on the ground.
- **Flowers** (`flora.js`): about 45,000 sites along walls, house fronts, road shoulders, under the poplars, in the home courtyard, and for trees among the houses. 27 kinds, each with the months it is there and the months it blooms; plants grow in patches and sway in the wind. Wall sites use every face of the ground boxes. `crops.onRoad(x, z, margin)` now takes a margin.
- **Yard and stairs:**
  - The follow camera on stairs and upstairs comes in closer and higher, with an eased boom: the largest per-frame jump fell from 1.18 m to 0.15 m. A hysteresis stops the view flickering into the child's eyes.
  - The sun umbrella is gone (it is not in the photos).
  - The tricycle lives in the blue shed again. A ride wheels it out to the lane, and it is wheeled back when you get off nearby.
  - The courtyard concrete has moss stains.
- **Names:** only general names are used (小村 SmallVillage, 邻村 Next village). Docs and references no longer name the real village or its location; internal `.blend` filenames are unchanged.
- **Creatures:** the child (3.8k triangles) and the dog (2.8k) were rebuilt with more detail; same part names and joints, so the gaits are unchanged. See `kit/renders/creatures_people.png`.

## Film "Into the photo" (first cut done 22 Oct 2026)

A short film (mp4, about 75–80 s), rendered in Blender in the village's painted style. Scripts are in `blender/rebuild/film/`; frames go to `renders/film/` (not in Git). The owner's choices:
- a video file;
- Claude is the Claude Code mascot (a salmon block creature with two eye slits, side nubs and four legs, a faint pixel grid), from the owner's reference;
- no captions;
- the yard is where it begins;
- the boy and the dog are in the village;
- no real place names anywhere.

**Story:**
1. A study at dusk: a laptop types "> claude", and the cursor jumps out and becomes Claude on the desk. Claude toddles to an old photo (the older sister, the little boy and the older brother in the courtyard, with the dog), lifts it, and the camera pushes into the glowing photo. (`film_study.py`)
2. Time twists: a tunnel of plum and cream light, clock rings and tumbling photos. (`film_swirl.py`; done: 144 frames)
3. The yard, on a golden evening: Claude's eyes open to the sky; Claude lies on its side, wakes and rolls up. The boy runs from the house door to the gate, waves, and Claude hops after him. The camera rises out of the yard over the roofs to the village and fields, then the poplar avenue with the boy, the dog and Claude running. (`film_village.py`, run on `layout/village_layout.blend`)
4. Seasons montage: a spring kite, summer fishing (a carp leaps), a summer shower, sweet potatoes in autumn, sliding on the ice in winter, fireflies on a summer night. (`film_seasons.py`; test stills rendered, not yet reviewed)
5. To do: the ending at the desk, where the photo now shows Claude with the children (re-render `film_photo.py` with Claude, age it, a slow shot on the desk); the edit in Blender's VSE with white fades, blinks, the title "小村 · SmallVillage" and synthesised music; encode H.264.

**Other pieces:**
- `film_photo.py` + `film_photo_age.py` make `photo_old.png` (the date stamp '98 7 15 is a placeholder).
- `film_lib.py` has the people rigs, the creature (`claude_creature`, `creature` gait), `Posed` (parts use rotation mode YZX: Y sideways, Z twist, X forward), `refresh_palette` (old scenes carry an older palette image) and camera helpers.

**Lessons:**
- Hidden objects still catch floor ray casts, so remove them.
- The floor ray must skip the characters themselves.
- Lower emission strengths; with the Standard view transform, strong emission turns white.

**Status at pause:** full renders of the study (360 frames) and the village (624 frames) were running in the background. Check `renders/film/study` and `renders/film/village` for complete frame counts, then review `renders/film/seasons_test`.

### First cut (22 Oct 2026)

- `renders/film/into_the_photo.mp4`: 1280×720, 24 fps, 80 s, H.264 with AAC. A copy is in `D:/blender/hometown/film/` together with both photos.
- Pipeline, in order:
  1. `film_photo.py` (+ `--with-claude`), then `film_photo_age.py` (+ `--with-claude`);
  2. `film_study.py`, `film_swirl.py`, `film_village.py`, `film_seasons.py`;
  3. `film_ending.py` (run on `film_study.blend`);
  4. `film_music.py`, then `film_edit.py`.
- Notes:
  - Montage cameras are set directly per frame (no keys), so vignettes don't mix.
  - Floor heights are cached; montage frames take about 5 s each.
  - Blender 5 needs `image_settings.media_type = "VIDEO"` for FFMPEG output.
  - When checking frames, use the Standard view transform (AgX washes them out).

## Chapter 02 "欢哥 · My Brother" (started 23 Oct 2026)

The second film of the Old Memory Series, about the owner's older brother (three years older). The approved script is in `D:/blender/hometown/film/chapter02_script.md`. It runs about 3:15, with a few short bilingual captions, and the debt is shown only through symbols. It reuses Chapter 01's pipeline; Chapter 02 scripts are named `film02_*.py`, and frames go to `renders/film/ch02/`.

**Done:**
- New people in `film_lib.py`, built with the same `person()` rig:
  - `huan`: 欢哥 grown up, in a blue work shirt with a close crop and dark rectangular glasses (`glasses="rect"`; Claude's are round);
  - `me`: the little brother grown up, in a teal jacket;
  - `wife`: in a pink blouse with a low ponytail;
  - `son` (about eight) and `daughter` (about five, with pigtails).
  
  Adults use the grown-up face (`face="adult"`); only Claude and 欢哥 wear glasses. `_scaled()` derives a body from another one. Review sheet: `renders/film/ch02/lineup.png`.
- `film02_photo.py` (run on `layout/village_layout.blend`):
  - default: the old photo of young 欢哥 with his arm over the little one's shoulders, the dog at their feet;
  - `--grown`: the ending photo with the two grown brothers in the same pose and Claude at their feet;
  - `--lineup`: the review sheet.
- `film_photo_age.py --ch02 [--grown] [--date "'96 8 2"]`: the grown photo is a recent print, lightly faded, with no crease or stamp. The date '96 8 2 is a placeholder. Copies are in `D:/blender/hometown/film/ch02/`.

- The opening: `film_study.py --ch02` and `film_swirl.py --ch02`. They use the brothers' photo, and the swirl's colours are terracotta, maize green, straw gold and cream. Frames go to `renders/film/ch02/study`, and the scene is saved as `film02_study.blend`. Chapter 01's `film_study.blend` is not touched.
- `film02_childhood.py` (run on `layout/village_layout.blend`): beats 1–3, 14 shots, 1632 frames (68 s), in `renders/film/ch02/childhood/`.
  - Beat 1 (following him): 1A the field ridge, 1B the mud wall, 1C the kite, 1D sitting on the pond bank.
  - Beat 2 (the fight, in the yard): 2A play-fighting, 2B the big stick, 2C 欢哥 hurt, 2D a freeze on the little one.
  - Beat 3 (the hiding): 3A out of the gate, 3B into the maize, 3C sneaking out with the lunch bowl, 3D eating, 3E the ruffle and laughter, 3F Claude and the dog keeping watch.
  - The maize is a patch of `KIT maize tasselled` plants scaled to about 2 m. It stands at the west edge of the field east of the houses (x 10.3, y −108), with east–west rows, a furrow and a clearing. The wound is two red strokes on 欢哥's left forehead; it darkens and shortens from shot to shot. `--test` renders three stills per shot, and `--only 2C,3D` renders only those shots.
- Pose lesson: rotation mode YZX. +X on an arm swings it forward, but +X on the torso or head tilts it back. For the arms, +Y moves the hand towards −X.

- Full renders are done: study 360, swirl 144, childhood 1632. `film02_preview.py` cuts them into `renders/film/ch02/preview_beats1-3.mp4` (89 s, no music), with the first three captions in Noto Serif SC with a dark outline. `-- --stills` renders a few frames of the edit as PNGs. A copy of the preview is in `D:/blender/hometown/film/ch02/`.

- Owner's choice for the later scenes (23 Oct): use the real village where the story happened there; small stage sets with painted backdrop cards for the new places (the city office, the events stage, the print shop, the wedding, the family table, the plane window); and a dreamlike **memory space** for the symbolic moments (two roads, the debt, the covid year). The memory space is "how it felt", not "where it happened".
- `film02_lib.py`: shared helpers for the later Chapter 02 scripts: `Props` (props shown shot by shot), `floor` (skips anything with ':' in its name, which covers the rig parts and the props), `environment`, `person`/`place`/`hand`, `render_shots`.
- New people in `film_lib.py`:
  - `teen_huan`: about 16, in the white-and-blue school tracksuit;
  - `teen_huan_work`: the same build in a cream vest and work trousers;
  - `teen_me`: about 13, in the same tracksuit;
  - `bully`: an older boy in a dark shirt;
  - `girl`: the girl from the little brother's university years, in a yellow top and jeans, with a ponytail.
- `film02_school.py` (village layout), beat 4, 504 frames:
  - 4A: the old black bicycle on the poplar avenue (x −1.6). 欢哥 pedals, the little one rides on the rack, Claude sits in the front basket.
  - 4B: the school gate at (−37, 211.5). The older boy shoves the little one, and 欢哥 steps in between.
  - 4C: the summer job, carrying sacks across a brick yard at (−60, 192), sweating.
  - 4D: watermelon on the home doorstep.
- `film02_roads.py` (empty scene), beat 5, 408 frames, in the memory space: a cream void and a path of glowing tiles that forks at the origin.
  - 5A: the brothers part at the fork while Claude stays at the fork, looking from one to the other.
  - 5B: 欢哥's road is night blue: books stack up beside the path and red certificates rise like lanterns.
  - 5C: the little one's road is pink: the notes on a job board blow away unread, and he walks to the girl under a tree in blossom.
- `film02_preview.py` now covers beats 1–5 (`preview_beats1-5.mp4`), with captions 4 and 5.

- Beats 6–7 (23 Oct). The owner said "go on" and will give feedback on the final cut.
  - More people in `film_lib.py`: `groom` and `bride`, `father` (grey crop), `mother`, and `sister_adult`.
  - `film02_adult.py` (empty scene) holds 12 shots, 1,392 frames. Each set stands at its own x (40 m apart), and the memory space is at x 1000:
    - 6A: the night office with a city card;
    - 6B: the wedding, with a red wall, a gold 囍 and confetti;
    - 6C: the baby;
    - 6D: the events stage, with truss, coloured beams and chairs;
    - 6E: the desk at 2 a.m.;
    - 6F: memory space, three paper towers and a storm cloud over the little brother;
    - 6G: the family table under one lamp, where 欢哥 pushes the envelope across;
    - 6H: memory space, the house with an 已售 sign going dark;
    - 6I: the same stage, grey, with stacked chairs, a swinging bare bulb and the letter with the red stamp;
    - 6K: the print shop;
    - 7A: the plane window (a boolean-cut oval);
    - 7B: the shop street, the family and a plane with its contrail.
  - `film02_home.py` (village layout) is 6J, the van with roof boxes on the main road.
  - `film_ending.py --ch02` runs on `film02_study.blend` with the grown photo.
  - `film02_music.py` writes `renders/film/ch02/music.wav` (201 s). The series theme opens and closes it, and a new "brother" theme carries the chapter.
  - `film02_edit.py` writes `renders/film/ch02/my_brother.mp4` (4,824 frames, 3:21), with all 12 captions, the dedication over the photo, the title "Old Memory Series Chapter 02 / 回忆录系列 2 · 欢哥" and the music. `-- --stills` renders checks.

- The final cut was delivered on 23 Oct 2026 as `my_brother.mp4`: 1280×720, 24 fps, 3:21, H.264 with AAC. A copy is in `D:/blender/hometown/film/ch02/`. The dedication sits over a dimmed frame.

- Cut v2 (24 Oct 2026), made after the owner's notes. 3:28, `my_brother.mp4`.
  - Two photos on the desk.
  - Beats 2–3 are shorter and simpler: the shot cuts away before the stick lands, and the bowl handover has no chopsticks.
  - The watermelon is held rind down.
  - The certificates read 荣誉证书, with two trophies.
  - That year: shot 6L, the locked street, and 欢哥 masked in 6I.
  - Fixes to the van, the printer and the plane window.
  - The dedication is gone.
  - A new ending:
    - 7K: 欢哥 lifts a box onto an old neighbour's tricycle.
    - 7D: the camera rises over the small town at dusk as its windows light up, past a noodle cook, a delivery rider and a sweeper. Caption: 像欢哥一样的人，有千千万万，
    - Over the photos: 他们平凡而伟大。
  - `film02_timeline.py` holds the section starts that the edit and the music share.

**Next:**
- The owner's feedback on cut v2.
- Beat 6, the hard years (new sets: the office, the stage, the print shop), beat 7 (now) and the ending (`film_ending.py` with the grown photo).
- Captions and music in the edit.

## Phase 10, a living village — live (26 Nov 2026, main 6ee7e01)

The owner asked for a more interesting, unforgettable village, with open-world (GTA-style) interaction in a gentle key.

- **Villagers** (`kit/build_villagers.py` → `public/models/v2/villagers.glb`, `src/v2/people.js`): grandpa with a palm-leaf
  fan, granny, a farmer in a straw hat with a hoe, an aunt, the shopkeeper, the green-uniformed postman, two village
  children. Bodies come from the film's person builder. Daily routines follow the calendar hour and the weather
  (indoors in rain; the children stay out in snow). They turn their heads to the child, greet him with speech
  bubbles and can be talked to (E), with lines for season, hour and weather. Nobody is a portrait.
- **Little open world** (`src/v2/story.js`): pocket money (零花钱), the 小卖部 counter on the lane west of home with
  seasonal snacks and 12 zodiac picture cards, five errands (soy sauce and water for the farmer from Mum at home,
  Granny's runaway hen that flees a running child, the postman's letter for Grandpa, ice lollies for the kids in
  summer) with a yellow marker, an objective line and a radar blip, 24 old things (旧物) hidden around the village,
  and Mum's call home at 18:30 with her patience in hearts. A round radar shows lanes, ponds, home, the shop,
  villagers and the goal. The journal (now "日记 Journal") gains old things, cards, errands and the album.
- **Old camera** (`src/v2/photo.js`): P or 📷 develops the view as a faded '98 print with the orange date stamp; the last
  12 go in the album.
- **Time runs by default** (one village hour per 40 s) unless `?hour=` pins it.
- **Models and draw calls**: `bakeRig` (creatures.js) merges each part rig into one rigidly skinned mesh whose bones
  are the hidden parts, so poses work as before. Villagers 95 → 13 draw calls; the child and dog are baked too.
  At the shop: 337 → 234 calls.

## Phase 10b, model detail pass — live (26 Nov 2026, main 3b9a66c; bump MODELS_V in village.js when models change)

The owner asked for more detailed houses, river and ponds, plants, fields and transport, in that order, after looking at their own photos.

- **Houses** (`kit_buildings.py`):
  - mortar courses on brick, the uneven lime-washed band at the foot of brick walls, rain streaks on plaster and grey render
  - concrete window hoods and more grilles, two windows per floor with downpipes on the backs facing the open ground
  - a stair house and solar water heaters on flat roofs, chimneys on tiled roofs, red lanterns and a step at the gates
  - every plot stays under 3.6k triangles
- **Ponds** (`flora.js` 'bank' and 'water' sites): reeds (plumes in autumn, dry in winter), cattails and washing stones on the bank slopes, lotus pads and flowers on the south and west ponds.
- **Plants**: darker grey-brown bark and thicker poplar trunks with 1.25 m whitewash; vegetable beds by the walls (scallions, cabbages, beans on poles, chillies).
- **Fields**: earth ridges with grass along parcel edges within 750 m of home, straw stacks after the wheat harvest, scarecrows in spring.
- **Transport** (`kit_props.py`):
  - tricycle, e-scooter, walking tractor, tractor and combine redone with lamps, mirrors, plates, mudguards, tyre lugs, grille slots and the combine's ladder and tines
  - new 二八 bicycle (parked at home) and motorbike
  - `src/v2/traffic.js` sends five riders (new villager looks: driver, woman, young man, jacket, teen) up and down the roads by day; they stop for the child and beep or ring
- Rebuilt: kit → layout (`--export --month 8`) → `export_web.py`. Collisions and places are unchanged. At the shop corner: 231 calls and 2.5 M triangles.
- Follow-up (26 Nov 2026):
  - Reeds now grow along the village ditches and the south canal as well as the ponds (flora 'bank' sites on each kit channel module within 800 m of home).
  - The grass strip north of the home row became a concrete lane: kit lane modules are laid at run time in `main.js` and registered as `roads['lane home north']`, so the layout and houses are untouched.
  - Traffic wheels are split off the kit meshes (`WHEELS` in `traffic.js`) and turn as the vehicles roll.
  - At the shop corner: about 250 draw calls.
- Owner's notes (27 Nov 2026):
  - **Plants:** none under roofs, upper floors, overhead beams or inside houses (`covered()` uses `nav.shelters`, upper `nav.surfaces` and overhead boxes). Each site type gets an "empty" share, so winter is sparse rather than all wintersweet. The wintersweet is a real twiggy shrub with small waxy flowers, and last summer's dry stalks stand by the walls in winter.
  - **Field ridges:** both ends and the middle must be 2.6 m clear of any road, shoulder or tree line.
  - **🧧 过年 Spring Festival** switch on the calendar card (`src/v2/festival.js`, `?festival` to test):
    - couplets, 横批 and an upside-down 福 on all 432 courtyard gates and every standalone house door; red lanterns that glow at night
    - fireworks 40–220 m away all evening (peony, ring, willow) with distant booms, firecrackers by day
    - twelve relatives in holiday clothes walking the lanes and waving
    - it sets the month to February if needed
  - **Vehicles:** `MeshWriter.round` bevels the body panels; tyres have shoulders, chrome rims and hub caps with bolts; the tricycle has a windscreen and wiper. `MODELS_V` is now '10c'.
- **Couplets (27 Nov 2026):**
  - Each gate and house door now shows one of 19 classic pairs (`COUPLETS` in `festival.js`), chosen by its position. Traditional layout: facing the gate, the 上联 (ending 仄) is on the right, the 下联 (ending 平) on the left, and the 横批 reads right to left.
  - The pairs come from texture atlases, one draw call each; `customProgramCacheKey` keeps the strip and banner atlases on separate shader programs.
  - The old home's gate, at the inner end of its entrance passage (x −38.6, z 105.6), has 忠厚传家久 · 诗书继世长 · 家和万事兴.
  - Fixed: `?festival` no longer breaks start-up (it now waits until the page is set up).
- **Home gate and sky lanterns (27 Nov 2026):**
  - Corrected the old home's gate: it is in the west face of the west wing, opening onto the side alley (frame x −37.3, opening z 111.2–113.6, found by casting rays at the home model), not the alley's inner end. The couplets are flanking it, with the 横批 over the lintel and two lanterns.
  - Added 36 孔明灯 sky lanterns at night during the festival. They are let go from courtyards near the viewer, rise at 0.7–1.5 m/s, drift with the wind and flicker, and are reused above 190 m.
- **Brush-script couplets and the home 福 (27 Nov 2026):**
  - All couplets, 横批 and 福 are painted in brush script by `blender/rebuild/festival/paint_couplets.py` into `public/textures/festival/*.png` (about 1 MB in all). The font is Ma Shan Zheng 马善政毛笔楷书 (SIL OFL), kept in `blender/rebuild/fonts/` with its licence and not published. The couplet list lives in `src/v2/couplets.json`, shared by the painter and the page; re-run the script after editing it.
  - The old home's gate leaves had faded pink squares. The festival code recolours those faces to the leaf red and pastes a 斗方 福 (after the owner's photo: deckled red diamond, gold fans and sprigs, gold-outlined upside-down 福) at each square's centre, along the face's own normal. That works on the open right leaf too.
  - On kit gates and house doors, the faded squares are covered by patches in the leaf's own palette colour (kit material), with the 福 centred on them.
  - Owner's follow-up: the kit gate's red sign board behind the 横批 is now painted over in the gate cap's own tile or brick, and the 横批 has no gold border. `MODELS_V` is now '10d' so browsers fetch the repainted images.
  - The village school's forecourt pillars carry 书山有路勤为径 · 学海无涯苦作舟 (no lintel for the 横批 学无止境), with a lantern on each pillar. Every gate in the village is now decorated: 432 courtyards, 15 house doors, the old home and the school.
- **Trees and the bicycle (27 Nov 2026):**
  - `flora.js` rasterises the home quarter's roofs and slabs (above 1.2 m) onto a 0.5 m grid, so no plant grows under them. Flowering trees need about 2.5 m of clearance from any eave or building.
  - `build_layout.py` `prune_trees()` removes layout trees standing in or within 1.2 m of a plot, house block, the school or the home quarter (128 removed). None of the remaining 458 yard trees reaches into a building.
  - The home bicycle now stands against the yard's south wall (three.js −32, 114.2), out of the west wing and clear of the gate path. `MODELS_V` is now '10e'.

## Social clips (27 Nov 2026)

Vertical clips for social media (1080×1920, 30 fps, H.264 + AAC), in `E:/smallvillage_clips/` (drive D is full):
- 过年夜 Spring Festival night (14.5 s): fireworks over the roofs, then the old home's gate.
- 四季 One village, four seasons (20.3 s): each season shows two places (the lane of flowers, the wheat field, the pond) and then the poplar avenue.
- 我的村子 This was my village (53 s): the old photo, the village from the air, the boy on the lane, the yard, the avenue, the New Year gate, the title card.
- 我们怎样搭起这个村子 How we built the village (57 s): the old photo, the kit sheets, the aerial orbit, life, seasons, the festival, the films, and a "Built together with Claude" card.

How they are made:
- `scripts/clips/capture.mjs` records frames from the dev server in headless Edge, with a scripted camera and optionally the boy walking a path. Shot lists are in `scripts/clips/shots/*.json`; time only moves when the script steps it.
- `scripts/clips/clip_edit.py` (Blender VSE) assembles frame sequences, panned or zoomed stills, dissolves, captions (Ma Shan Zheng for Chinese) and music. Edit lists are in `scripts/clips/edits/*.json`.
- `scripts/clips/clips_audio.py` builds the music from the series' own tracks, plus a synthesised festival cue.
- Rule from the owner: no real names, real photos or traced maps of the village in published media.
