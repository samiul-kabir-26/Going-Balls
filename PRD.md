# Product Requirements Document (PRD): Going Balls (Web / JS Edition)

## 1. Overview & Vision
**Going Balls (Web / JS Edition)** is a fast-paced, 3D physics-based arcade rolling-ball platformer playable directly in desktop and mobile browsers (mirroring the instant-play experience of YouTube Playables). Players guide a rolling ball along suspended sky-high tracks filled with narrow rails, ramps, moving hazards, and breakable props using intuitive one-finger swipe/mouse-drag or keyboard controls.

### Goals
- **Instant Pick-Up-and-Play:** Zero downloads, fast load (< 2 seconds), 60 FPS target on desktop and mid-range mobile browsers.
- **Tactile Physics Feel:** Responsive momentum, satisfying acceleration/braking, crisp steering, and crunchy collisions with crates, pins, and bumpers.
- **Bite-Sized Replayability:** 30–60 second levels with checkpoints, lives, instant retries, coin rewards, and unlockable ball skins.

---

## 2. Target Audience & Platforms
- **Platforms:** Modern Web Browsers (Chrome, Edge, Safari, Firefox) across **Mobile (Touch/Portrait)** and **Desktop (Mouse/Keyboard/Widescreen)** with responsive viewport scaling.
- **Audience:** Casual and arcade players who enjoy reflex, balance, and precision obstacle-course games.

---

## 3. Core Gameplay Loop
```mermaid
flowchart LR
    Start["Title / Current Level"] --> Play["Roll & Steer Ball"]
    Play -->|"Collect Coins / Hit Crates"| Play
    Play -->|"Pass Checkpoint"| SaveCP["Save Respawn Point"]
    SaveCP --> Play
    Play -->|"Fall Off Track / Hit Hazard"| LoseLife{"Lives > 0?"}
    LoseLife -->|"Yes"| Respawn["Respawn at Checkpoint"]
    Respawn --> Play
    LoseLife -->|"No"| Fail["Level Failed Modal -> Instant Retry"]
    Play -->|"Cross Finish Gate"| Bonus["Bonus Multiplier Runway"]
    Bonus --> Win["Level Complete Modal -> Claim Coins -> Next Level"]
```

---

## 4. Controls & Input Specification
The game must feel natural on both touchscreens and desktops without configuration:

| Input Method | Action | Behavior |
| :--- | :--- | :--- |
| **Touch / Mouse Drag** | Swipe / Drag anywhere on canvas | **Forward/Up drag** accelerates forward; **Backward/Down drag** brakes or rolls backward; **Left/Right drag** applies lateral steering torque/force. Supports both quick flick impulses and continuous drag control. |
| **Keyboard (Desktop)** | `W`/`↑`, `S`/`↓`, `A`/`D`, `←`/`→` | Smooth directional acceleration, braking/reverse, and steering. |
| **Quick Actions** | `R` (Desktop) / Pause UI | Quick restart level or pause/resume. |

### Control Feel Requirements
- **Camera-Relative Movement:** Steering always aligns cleanly with the forward-following chase camera.
- **Air Control:** Reduced lateral air control (~25–35% of ground control) so jumps feel commit-based yet recoverable.
- **Tutorial Prompt:** Level 1 displays an animated swipe/key hint overlay until the player moves the ball.

---

## 5. Physics & Camera Requirements
- **Ball Physics:**
  - Rolling sphere with authentic visual rotation matching physical angular velocity.
  - Tuned traction and angular damping so the ball builds thrilling speed down slopes without feeling uncontrollably icy on flat tracks.
  - **Seam-Free Collisions:** Adjacent track segments must not cause phantom micro-bounces at seams.
- **Chase Camera:**
  - Smooth spring-damped third-person follow camera positioned behind and slightly above the ball.
  - Subtle dynamic FOV / distance pull-back when traveling at high speed (e.g., boost pads or steep downhill drops).
  - Brief camera shake on heavy crate smashes, bumper hits, or falling.

---

## 6. Track Elements, Obstacles & Collectibles

### 6.1 Track Modules
1. **Standard Platforms & Turns:** Wide lanes, 90° corners, banked/curved sections, and S-bends.
2. **Narrow Beams / Tightropes:** High-risk, high-precision thin rails (often guarded by coin lines).
3. **Ramps & Jump Gaps:** Uphill launch ramps, downhill speed slopes, and gap jumps.
4. **Speed Boost Pads:** Glowing chevron strips that apply a forward velocity burst + particle trail.
5. **Moving Platforms:** Horizontally or vertically oscillating bridges requiring timing.
6. **Tilting Seesaws:** Dynamic physics planks pivoted at the center that tip under the ball's weight.
7. **Side Rails / Bumpers:** Selective guardrails (early levels/safe corners) vs. unguarded edges (later levels).

### 6.2 Obstacles & Interactive Props
1. **Swinging Pendulums / Hammers:** Sinusoidal or motor-driven hazards that knock the ball off the track on impact.
2. **Rotating Sweepers / Windmills:** Spinning bars over the track requiring timing or jumping/ducking around.
3. **Sliding Blockers / Pistons:** Timed barriers moving across the lane.
4. **Destructible Crates:** Wooden boxes that shatter into flying physics splinters when hit at sufficient speed (can hide coins!).
5. **Bowling Pins:** Arranged in clusters (especially near finish zones) that topple noisily with physics when struck.
6. **Bounce Bumpers:** Neon cylindrical bumpers that rebound the ball radially.

### 6.3 Checkpoints, Lives & Finish
- **Lives:** Player starts each level with **3 Hearts**. Falling below the kill plane (`y < -15`) or hitting a lethal trap deducts 1 Heart.
- **Checkpoints:** Glowing archways/pads along the track. Crossing one triggers a green/gold burst, plays a chime, and updates the respawn point (velocity reset to zero on respawn).
- **Finish Zone & Multiplier Runway:** Crossing the checkered Finish Arch launches or guides the ball onto a **Bonus Runway** with destructible pins and `x2` / `x3` / `x5` multiplier pads (or distance-based multiplier) before triggering the Level Complete celebration with confetti.

---

## 7. Progression, Economy & Customization

### 7.1 Level Progression
- **MVP Target:** **10 handcrafted, escalating levels** showcasing every mechanic progressively:
  - *Levels 1–2:* Onboarding (straightaways, turns, coins, crates, ramps, first checkpoint).
  - *Levels 3–4:* Timing (moving platforms, narrow beams, boost pads).
  - *Levels 5–6:* Dynamic Hazards (swinging hammers, rotating sweepers, pistons).
  - *Levels 7–8:* Physics Playgrounds (seesaws, gap jumps, bumpers, bowling pin alleys).
  - *Levels 9–10:* Mastery Courses (multi-checkpoint gauntlets combining speed, precision, and hazards).
- **Bonus / Endless Replayability:** Players can replay any unlocked level via Level Select.

### 7.2 Coins & Ball Skin Shop
- **Currency:** Gold Coins collected on tracks (plus level-completion bonus multiplied by the finish runway).
- **Persistence:** Saved automatically in `localStorage` (unlocked levels, current level, total coins, unlocked skins, equipped skin, audio mute setting).
- **Ball Skins (9 Unlockables in MVP):**
  1. **Classic Striker** (Default — vibrant orange/white striped glossy ball)
  2. **Basketball** (Textured orange with black seams)
  3. **Soccer Ball** (Classic pentagon pattern)
  4. **8-Ball** (Glossy black pool ball)
  5. **Watermelon** (Green striped fruit)
  6. **Beach Ball** (Multicolor glossy segments)
  7. **Cyber Neon** (Dark core with glowing cyan grid)
  8. **Golden Orb** (Metallic reflective gold)
  9. **Planet Earth** (Stylized continents & oceans)

---

## 8. Audio & Visual Direction
- **Visual Style:** Clean, vibrant, sunlit arcade 3D (bright sky gradient, crisp soft shadows, high-contrast track surfaces against colorful sky clouds/distant floating blocks so track edges are always readable).
- **Procedural Audio (Web Audio API):**
  - Speed-modulated rolling sound (subtle rumble only when grounded and moving).
  - Musical rising-pitch coin pickup chimes.
  - Wood smash, pin clatter, boost whoosh, checkpoint chime, heart-loss thud, and victory fanfare.
  - Mute/unmute toggle persisted across sessions.

---

## 9. UI / UX Screens
1. **HUD (In-Game):**
   - Top-left: Pause button + Audio toggle.
   - Top-center: Level indicator (`LEVEL 3`) + horizontal progress bar to Finish.
   - Top-right: Hearts (Lives) + Coin counter.
2. **Main / Ready Overlay:** Game title, "Drag or Press Arrow/WASD to Roll", Skin Shop button, Level Select button.
3. **Level Complete Modal:** Confetti, Coins Earned breakdown (Collected + Finish Bonus × Multiplier), "Next Level" CTA, "Shop" button.
4. **Level Failed Modal:** "Out of Lives!", instant "Retry" button, "Level Select" option.
5. **Skin Shop Drawer/Modal:** Interactive 3D rotating preview of each ball, price/equip state, coin balance.
6. **Level Select Modal:** Grid of levels 1–10 showing unlocked/completed status.

---

## 10. Scope Boundaries
### In Scope (MVP)
- Pure client-side Web JS application (no backend required).
- Complete physics, camera, 10 handcrafted levels, 9 ball skins, synthesized SFX, particles, HUD/modals, `localStorage` persistence.
- Automated unit/smoke tests for level data integrity, physics/game state logic, and persistence.

### Out of Scope (Post-MVP / Future)
- Backend leaderboards / cloud save accounts.
- Procedural infinite level generator or in-browser level editor UI.
- Real-time multiplayer / ghost races.
