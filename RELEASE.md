# GRIMHOLD v3.0 — Release

## Download
- [GRIMHOLD.apk](GRIMHOLD.apk) (signed debug APK, ~62 KB) — Android 5.0+ (minSdk 21), portrait, offline, no internet permission.

Sideload on your device: enable "Install from unknown sources" for your browser/file manager, then open the APK.

## What's new in v3.0

**Core**
- Rebuilt the exact game encoded in the `siddubey.com/q#...` shared link as a fresh offline Android APK (started from scratch; prior Stack Tap code discarded).
- Portrait pixel-art tower defense, 100×238 canvas, runs in a local WebView; no INTERNET permission.

**Map & progression**
- Random map generated fresh every play: winding road, grass speckle, trees, red base.
- Zones unlock at waves 3 and 6 (fog/tint + build restrictions).
- Town halls expand buildable wings left/right at waves 3 and 6.

**Enemies & bosses**
- Air and ground variants: imp, runner, brute, boss, flyer, wasp, sky boss, swarm, knight.
- Boss every 5th wave; bosses can collide with and damage towers.

**Towers (14 total, wave-gated unlocks)**
- Wave 1: Fire, Cannon, Frost
- Wave 5: Arrow
- Wave 15: Sniper
- Wave 30: Inferno, Mortar, Lightning
- Wave 40: Venom
- Wave 50: Void
- Wave 60: Railgun
- Wave 70: Plasma
- Wave 80: Meteor
- Wave 90: Quake
- Past wave 100: every 10 waves grants +10% tower damage (overcharge)
- 4 upgrade levels per tower (tap a placed tower between waves)

**Distinct attack animations**
- Mortar: high-arc shell that lands on target
- Meteor: falls from the sky with impact flash
- Quake: expanding shockwave ring
- Lightning: chain arcs between enemies
- Beam, projectile, and AOE towers also included

**Controls & UX**
- Speed-up button: x1 / x2 / x3
- Pause / resume button
- Looping music: pick your own audio file via the Android file picker; play/pause, mute/unmute, volume; selection persists across restarts (MediaPlayer + audio focus)
- Tower HP bars; bosses damage towers; destroyed towers dismantle and refund half cost
- Tap card then grass to build; wave arrow to start; game-over tap to restart

## Build
From the repo root (PowerShell), with Java + Android SDK platform-34 / build-tools-34.0.0:

```powershell
.\DoomQR-Android\build.ps1
```

Produces `DoomQR-Android\GRIMHOLD.apk`, aligned and signed with a debug keystore.

## Repository layout
- `DoomQR-Android/assets/game.js` — complete game implementation
- `DoomQR-Android/assets/index.html` — WebView entry point
- `DoomQR-Android/src/com/ashish/doomqr/MainActivity.java` — Android shell + music picker/player
- `DoomQR-Android/AndroidManifest.xml` — portrait/fullscreen, VIBRATE only, no INTERNET
- `Screenshots/` — gameplay captures

## Local commits only
This release is committed locally and pushed to `main`. No force-rewrites of history.
