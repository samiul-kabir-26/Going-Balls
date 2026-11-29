# Implementation Plan: Going Balls (JS Edition)

## Goal Description
Build a playable, responsive 3D **Going Balls** web game from scratch in `E:\SteadFast\Games\Going Balls` using modern JavaScript (ES Modules), **Vite**, **Three.js** for 3D rendering/particles/procedural textures, **cannon-es** for 3D rigid-body physics, and the **Web Audio API** for procedural sound effects. The project will deliver the full core loop described in the companion [PRD.md](./PRD.md): swipe/mouse/keyboard controls, 10 escalating levels, checkpoints, lives, coins, destructible crates/pins, hazards, bonus multiplier finish runway, a 3D ball skin shop, and `localStorage` progression.

---

## User Review Required

> [!IMPORTANT]
> **Tech Stack & Language Choice**
> This plan proposes **Vanilla JavaScript (ES2022 Modules) + Vite + Three.js + cannon-es**:
> - **Why Vite + ES Modules?** Fast dev server, clean module separation, zero-config bundling into static HTML/JS/CSS that runs anywhere (including inside an iframe like YouTube Playables).
> - **Why `cannon-es` over `Rapier3D`?** `cannon-es` is pure JavaScript (no async WASM initialization or bundler WASM plugin quirks), lightweight, and well-suited for primitive-composed arcade tracks (`Box`, `Sphere`, `Cylinder` + hinge constraints).
> - *Alternative:* If you prefer **TypeScript** or **Rapier3D**, let me know before approving and I will adjust the scaffolding.

> [!NOTE]
> **Visual & Audio Assets Strategy**
> To avoid external copyright issues and broken asset links, all textures (wood planks, checkered finish, neon boost chevrons, ball skins) and sound effects (rolling, coins, impacts, fanfare) will be **procedurally generated** via HTML5 Canvas2D textures and the Web Audio API. This also keeps initial load near-instant.

---

## Open Questions

> [!IMPORTANT]
> Please confirm or adjust any of these before coding begins:
> 1. **JavaScript vs. TypeScript:** Are you happy with **plain modern JavaScript (ES Modules + JSDoc)**, or would you prefer **TypeScript**?
> 2. **Control Sensitivity Style:** On desktop/mobile drag, do you prefer **continuous drag steering** (hold & move finger/mouse to apply continuous steering/acceleration, intuitive on trackpads & touchscreens) or **flick-only swipe impulses** (repeated short swipes)? *(Recommended: **Hybrid continuous drag + flick impulse** so both slow careful balancing and fast flicks feel great.)*
> 3. **Level Count for Initial Release:** Is **10 handcrafted levels** introducing all mechanics a good initial milestone?

---

## Architecture Overview

```mermaid
graph TD
    Main["main.js / GameApp"] --> State["GameState & SaveManager (localStorage)"]
    Main --> Loop["Fixed-Timestep Loop (60Hz Physics + Render)"]
    Loop --> Input["InputController (Touch / Mouse Drag / Keyboard)"]
    Loop --> Physics["PhysicsWorld (cannon-es)"]
    Loop --> World["LevelBuilder & Track Entities"]
    Loop --> Camera["ChaseCameraController"]
    Loop --> Audio["SoundEngine (Web Audio API)"]
    Loop --> Particles["ParticleSystem (Three.js Points/Instanced)"]
    World --> Levels["levels/*.js (Data-Driven Level Definitions)"]
    Main --> UI["UIManager (HUD, Modals, 3D Skin Shop)"]
```

### Key Engineering Decisions
1. **Fixed-Timestep Physics (`1/60s` accumulator):** Decouples physics simulation from display refresh rate (60Hz/120Hz/144Hz monitors behave identically) with render interpolation or clamped `dt` (`max 0.05s`) to prevent tunneling when tabbing back in.
2. **Seam-Free Track Collisions:**
   - Adjacent flat track segments in Cannon can cause a rolling sphere to snag/hop on internal edges.
   - Mitigation: Merge collinear track segments into single continuous `Box` colliders where possible, use slightly overlapping smooth segment endpoints with tuned `ContactMaterial` (`restitution: 0.05`, `contactEquationStiffness: 1e7`, `contactEquationRelaxation: 3`), and apply subtle downward stick-force when grounded on slopes.
3. **Data-Driven Modular Level Format:**
   - Each level is a declarative JS config object specifying track segments using a **Cursor/Turtle Track Builder** helper (making curves, ramps, and gaps fast, readable, and bug-free), plus obstacles, checkpoints, coins, crates, and finish zone.
4. **Isolated Collision Groups & Triggers:**
   - Coins, checkpoints, boost pads, and finish gates use Cannon `collisionResponse: false` sensor bodies (or fast distance/AABB checks in the update tick) so they never impede ball momentum.

---

## Proposed Changes

All files will be created inside `E:\SteadFast\Games\Going Balls`:

### Project Scaffolding & Configuration
#### [NEW] `package.json`
- Dependencies: `three`, `cannon-es`
- DevDependencies: `vite`, `vitest` (for automated unit tests on level validation, save state, and track builder math)
- Scripts: `dev`, `build`, `preview`, `test`

#### [NEW] `index.html`
- Full-viewport responsive canvas container (`touch-action: none`, `user-select: none` for clean mobile swipes).
- Clean semantic UI overlay containers for HUD, Start/Pause, Level Complete, Level Failed, Level Select, and Skin Shop.

#### [NEW] `src/styles/main.css`
- Arcade-styled glassmorphic HUD cards, animated swipe prompt, responsive layout supporting both mobile portrait (`9:16`) and desktop widescreen (`16:9`).

---

### Core Engine (`src/core/`)
#### [NEW] `src/core/GameApp.js`
- Orchestrates game states: `READY`, `PLAYING`, `PAUSED`, `RESPAWNING`, `BONUS_RUNWAY`, `LEVEL_COMPLETE`, `LEVEL_FAILED`.
- Runs `requestAnimationFrame` loop, steps `PhysicsWorld` at fixed `1/60`s, updates active level mechanics, camera, particles, and HUD.

#### [NEW] `src/core/PhysicsWorld.js`
- Wraps `CANNON.World` with SAPBroadphase, tuned `ContactMaterial`s (`ball-track`, `ball-ice`, `ball-bumper`, `ball-crate`), ground-contact detection via contact normals (distinguishes grounded vs. airborne vs. wall hit), and body cleanup helpers on level unload.

#### [NEW] `src/core/InputController.js`
- Unified pointer (touch + mouse drag) and keyboard (`WASD` / Arrow keys) input normalizer producing a clamped `{ forward, strafe }` control vector in `[-1, 1]`.
- Handles flick velocity boost + continuous drag tracking without locking the pointer (so UI buttons remain clickable).

#### [NEW] `src/core/ChaseCamera.js`
- Smooth damped follow camera tracking ball position, dynamic FOV boost at high speed, screen shake impulse on crashes/falls, and victory orbit sweep at level end.

#### [NEW] `src/core/SaveManager.js`
- `localStorage` persistence under key `going_balls_save_v1` storing `coins`, `unlockedLevel`, `completedLevels`, `unlockedSkins`, `equippedSkin`, `muted`. Pure/injectable storage adapter for easy unit testing.

#### [NEW] `src/core/SoundEngine.js`
- Web Audio API synthesizer: continuous speed-modulated rolling filter noise, coin chime (pitch-escalating combo), crate smash crunch, pin clatter, boost synth sweep, checkpoint chime, lose-heart thud, and level-clear arpeggio.

---

### Visuals, Textures & Entities (`src/world/` & `src/render/`)
#### [NEW] `src/render/TextureFactory.js`
- Procedural Canvas2D textures with caching:
  - Track textures: Warm wood planks, metallic hazard stripes, checkered finish pattern, glowing animated boost chevrons.
  - 9 Ball Skin textures (`classic`, `basketball`, `soccer`, `eightball`, `watermelon`, `beach`, `cyber`, `gold`, `earth`) + `SKINS` catalog metadata (id, name, price, material properties).

#### [NEW] `src/render/ParticleSystem.js`
- Lightweight pooled 3D mesh/particle emitter for:
  - Speed dust / boost trail
  - Coin burst sparkles
  - Checkpoint activation ring/sparks
  - Crate wooden splinters
  - Finish-line confetti

#### [NEW] `src/world/BallEntity.js`
- Manages the player sphere (`radius: 0.55`), physics body, dynamic skin switching, ground-aware force/torque application, speed clamping, boost impulse, and respawn reset.

#### [NEW] `src/world/TrackBuilder.js`
- Fluent **Cursor-based Track Builder** + declarative segment parser:
  - Supports `straight`, `ramp` (pitch up/down), `turn` (left/right curved/chamfered segments), `narrow` (tightrope beam), `gap`, `rails` (optional side curbs), `movingPlatform`, `seesaw` (hinge-constrained plank), `boostPad`, `pendulum` (swinging hammer), `sweeper` (rotating bar), `piston` (sliding blocker), `bumper`, `crate`, `pinCluster`, `coinLine`/`coinArc`, `checkpoint`, and `finishRunway`.
- Automatically tracks total path length for the HUD progress bar and places skybox/floating decorative background islands for depth perception.

#### [NEW] `src/world/LevelManager.js`
- Instantiates a level from `src/levels/`, updates dynamic obstacles (kinematic sine/ping-pong platforms, pendulums, sweepers, coin rotation, boost pad UV scroll), checks sensor triggers (coins, checkpoints, boost pads, finish gate, multiplier pads, fall-out threshold), and cleanly disposes geometries/materials/bodies between retries and level transitions.

---

### Levels (`src/levels/`)
#### [NEW] `src/levels/index.js`
- Exports 10 curated, tested levels (`level01.js` – `level10.js` or structured level definitions) with escalating difficulty, checkpoint placement, coin budgets (~50–120 coins per level), and unique color/sky themes (Sunny Sky, Sunset Canyon, Neon Night, Emerald Breeze, Golden Hour).

---

### UI & Shop (`src/ui/`)
#### [NEW] `src/ui/UIManager.js`
- Controls HUD updates (hearts, coins, level progress bar, mute/pause), animated tutorial overlay, Level Complete / Level Failed modals, Level Select grid, and the **3D Skin Shop** (renders a mini Three.js preview canvas with rotating selected ball skin).

---

### Automated Tests (`tests/`)
#### [NEW] `tests/saveManager.test.js`
- Verifies coin rewards, skin purchasing, duplicate-purchase guards, level unlocking, and `localStorage` serialization.

#### [NEW] `tests/levels.test.js`
- Validates all 10 level definitions: valid start/finish, non-empty track geometry, positive coin count, valid checkpoint references, and deterministic `TrackBuilder` output without `NaN` transforms.

#### [NEW] `tests/physicsAndInput.test.js`
- Tests `InputController` normalization/clamping and headless `PhysicsWorld` + `BallEntity` simulation steps (gravity drop onto track, forward roll response, fall detection).

---

## Verification Plan

### Automated Tests
After implementation, run:
```powershell
npm test
npm run build
```
- `npm test` (Vitest): All unit and headless physics/level-integrity tests must pass with zero skipped assertions.
- `npm run build` (Vite): Production bundle must compile cleanly with zero errors.

### Manual Verification (Browser Playtest)
Start the local server with `npm run dev` and verify in browser:
1. **Controls & Feel:** Test mouse drag, touch emulation (mobile portrait viewport), and `WASD`/Arrow keys on Level 1. Verify smooth forward/back/left/right acceleration and zero snagging at track seams.
2. **Core Loop:** Intentionally fall off the track to confirm Heart deduction and Checkpoint respawn; exhaust 3 hearts to verify Level Failed -> Retry.
3. **Mechanics:** Test boost pads, moving platforms, swinging hammers, destructible crates, bowling pins, and crossing the Finish Gate onto the Bonus Multiplier Runway.
4. **Shop & Persistence:** Collect coins, buy and equip a new skin in the 3D Skin Shop, refresh the browser, and confirm coins, unlocked levels, and equipped skin persist.
5. **Audio & Performance:** Verify Web Audio SFX trigger cleanly after first gesture, mute toggle works, and frame pacing remains smooth.
