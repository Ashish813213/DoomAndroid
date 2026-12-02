# GRIMHOLD

GRIMHOLD is an offline, portrait pixel-art tower-defense game for Android. It runs locally in a WebView; gameplay and assets are bundled in the app, and no internet permission is requested.

## Install

Install [`DoomQR-Android/GRIMHOLD.apk`](DoomQR-Android/GRIMHOLD.apk) on an Android 5.0+ device. If prompted, allow installation from this source. The APK produced by the build script is debug-signed for sideloading and testing.

## How to play

- Tap one of the tower cards at the bottom, then tap a highlighted open grass tile to build a tower there. Road, tree, base, and locked tiles cannot be built on.
- Tap **WAVE** (the arrow card) to start the next wave. When idle it shows **GO**; during a wave it shows a countdown.
- Enemies march down the winding road toward the base. If an enemy reaches the base you lose lives; bosses cost 4 lives, normal enemies 1. Lose all lives and tap the game-over screen to restart.
- Tap a placed tower to upgrade it (up to 4 levels). Upgrades cost more each level and increase range, damage, and fire rate.
- Bosses and tough enemies can collide with and damage towers. Damaged towers show a red health bar; when HP reaches zero the tower is dismantled and refunded half its build cost.
- Tap **SPD x1/x2/x3** to speed up gameplay.
- Tap **MUSIC** to open the looping music panel: pick your own audio file via the file picker, play/pause, mute/unmute, adjust volume, or clear the track. Your selection is saved across restarts.
- Tap **SND ON/OFF** to mute all sound.
- Collect the daily gem gift when you open the game. Consecutive days build a streak, with rewards up to 50 gems on day seven.

Towers unlock at set waves: Fire/Cannon/Frost (wave 1), Arrow (5), Sniper (15), Inferno/Mortar/Lightning (30), Venom (40), Void (50), Railgun (60), Plasma (70), Meteor (80), Quake (90). Every 10 waves past 100 grants +10% tower damage. Town halls expand buildable wings at waves 3 (left) and 6 (right). Zones unlock at waves 3 and 6.

## Features

- Random map generated fresh every run (winding road, grass, trees, base)
- Air and ground enemies, including flyers, wasps, sky bosses, swarms, knights, and bosses every 5th wave
- 14 towers with wave-gated unlocks, 4 upgrade levels each
- Mortar (arc), Meteor (skyfall), Quake (area shockwave), and Lightning (chain) attacks
- Speed-up button, pause/resume, looping user-selected music
- Tower HP and dismantle mechanics
- Offline, portrait-only, no internet permission

## Build

Requirements: Java and the included Android SDK platform 34 / build-tools 34.0.0.

From the repository root in PowerShell:

```powershell
.\DoomQR-Android\build.ps1
```

The script compiles the app, packages the local game assets, aligns and signs the APK, and writes `DoomQR-Android\GRIMHOLD.apk`.

## Project layout

- `DoomQR-Android/assets/game.js` — complete game implementation (combined from game-part1/2/3a/3b.js during editing).
- `DoomQR-Android/assets/index.html` — local WebView entry point.
- `DoomQR-Android/src/com/ashish/doomqr/MainActivity.java` — Android shell, music picker/player (MediaPlayer looping, persisted URI, audio focus), haptics, lifecycle handling.
- `DoomQR-Android/AndroidManifest.xml` — portrait lock, fullscreen, VIBRATE permission, no INTERNET.
- `Screenshots/` — gameplay captures.
