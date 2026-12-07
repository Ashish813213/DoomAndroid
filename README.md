# GRIMHOLD

GRIMHOLD is an offline, portrait pixel-art tower-defense game for Android. It runs locally in a WebView; gameplay and assets are bundled in the app, and no internet permission is requested.

## Install

Install [`DoomQR-Android/GRIMHOLD.apk`](DoomQR-Android/GRIMHOLD.apk) (also copied to [`GRIMHOLD.apk`](GRIMHOLD.apk)) on an Android 5.0+ device. If prompted, allow installation from this source. The APK produced by the build script is debug-signed for sideloading and testing and passes `apksigner verify`; the latest build is about 103 KB. As before, it was not play-tested.

## How to play

- Tap one of the tower cards at the bottom, then tap a highlighted open grass tile to build a tower there. Road, tree, base, and locked tiles cannot be built on.
- Tap **WAVE** (the arrow card) to start the next wave. When idle it shows **GO**; during a wave it shows a countdown.
- Enemies march down the winding road toward the base. If an enemy reaches the base you lose lives; bosses cost 4 lives, normal enemies 1. Lose all lives and tap the game-over screen to restart.
- Tap a placed tower to upgrade it (up to 4 levels). Upgrades cost more each level and increase range, damage, and fire rate. Tap **AIM** to cycle targeting: FIRST, LAST, STRONG, WEAK, CLOSE.
- Damaged towers show a red health bar; when HP reaches zero the tower is dismantled and refunded half its build cost. Bosses and tough enemies can collide with and damage towers.
- Tap **SPD x1/x2/x3** to speed up gameplay.
- Tap **MUSIC** to open the looping music panel: pick your own audio file via the file picker, play/pause, mute/unmute, adjust volume, or clear the track. Your selection is saved across restarts.
- Tap **SND ON/OFF** to mute all sound.

Each run starts with 250 credits and 15 lives; meta perks (see below) can add more.

## Towers

Five tower types live in a swipeable card bar at the bottom (unlocks progress with the run):

| Tower | Wave unlock | Ability |
|---|---|---|
| CANNON | 1 | Heavy shells blast groups of ground enemies (splash). |
| MORTAR | 4 | Huge range and big blasts; cannot hit foes too close. |
| FROST | 1 | Icy pulse slows air and ground enemies. |
| ARCHER | 1 | Fast arrows hit air and ground. |
| TESLA | 6 | Electric arcs chain through groups; air too. |

Each tower can be upgraded up to 4 levels (tap the placed tower between waves); upgrades increase range, damage, and fire rate and cost more per level.

## Spells

Three spells live on the second swipe page of the card bar and unlock as waves progress:

- **LIGHTNING** (wave 2) — Bolts strike every enemy on the map.
- **HEAL** (wave 5) — +3 lives and fully repairs every tower.
- **RAGE** (wave 7) — All towers fire twice as fast for 8 seconds.

Spells have cooldowns and show recharge progress on their cards.

## Waves & enemies

- Random map generated fresh every run (winding road, grass, trees, base); drag to pan, pinch or +/- to zoom.
- Air and ground enemies, including flyers, wasps, sky bosses, swarms, knights, and bosses every 5th wave.
- Flying monsters only after wave 10: the first flyers come at wave 11, and the Air Raid waves start at wave 12. The wave 10 boss is now a ground boss, so the first Sky Boss is at wave 20.
- Wave themes: **BOSS**, **AIR RAID**, **SWARM**, **ARMORED**, **BOMBERS**.
- Elite enemies from wave 10 onward with special modifiers.
- Every 10 waves past wave 100 grants +10% tower damage (overcharge).

### New monsters

Waves 1–25 now only have the older monsters. The 7 new monsters all come after wave 25, spread out so you meet one new kind per wave rather than all at once:

- Wave 26 — Troll and Charger (the wave also brings the Hexer, so it introduces three monsters at once).
- Wave 27 — Ghost.
- Wave 28 — Thief.
- Wave 29 — Gargoyle (flying).
- Wave 30 — Warden.
- Wave 31 — Juggernaut (also shows up in Armored waves).

New monster abilities: **Troll** slowly regrows its health (focus fire on it); **Charger** sprints at nearly 3× speed in short bursts; **Ghost** fades out now and then and cannot be hit while faded; **Thief** is very fast and, if it reaches the keep, takes 20 coins plus 2 per wave number on top of the life; **Gargoyle** turns to stone mid-air and stops but cannot be hurt; **Warden** shields nearby monsters with +3 armor; **Juggernaut** is big, slow and heavily armored and is immune to Frost slows. Troll, Charger and Juggernaut can damage towers, but only from wave 16, and they follow the same 3% per 3 seconds limit.

## Meta progression

- **Gems** — earned through play and achievements; a daily gift streak rewards consecutive days (up to 50 gems on day seven).
- **Perks** — permanent upgrades, max level 5: POWER (+8% damage), WALLS (+15% tower HP), BOUNTY (+10% coins), WAR CHEST (+25 start coins), BULWARK (+2 start lives).
- **Achievements** — trophies (FIVE WAVES, WAVE 25, WAVE 50, WAVE 100, BUILDER, ARCHITECT, SLAYER, WARLORD, GEM HOARDER, BOSS HUNTER) that pay out in gems.

## Features

- Random map generated fresh every run (winding road, grass, trees, base); drag to pan, pinch or +/- to zoom
- Air and ground enemies, including flyers, wasps, sky bosses, swarms, knights, and bosses every 5th wave
- 5 towers with wave-gated unlocks, 4 upgrade levels each, targeting modes
- Mortar long-range blast, Frost area slow, Archer air+ground fire, Tesla chain lightning, Cannon splash, all with distinct attack animations and tower-specific synthesized sound effects
- Boss collisions damage towers; tower HP bars with dismantle-and-refund mechanic
- 3 spells with wave unlocks and cooldowns
- Combo system, banners, particles, screenshake
- Speed-up button, pause/resume, synthesized sound effects, SFX toggle, vibration haptics
- Looping user-selected music with native player, file picker, and audio focus handling
- Offline, portrait-only, no internet permission

## Build

Requirements: Java and the included Android SDK platform 34 / build-tools 34.0.0.

From the repository root in PowerShell:

```powershell
.\DoomQR-Android\build.ps1
```

The script compiles the app, packages the local game assets, aligns and signs the APK, and writes `DoomQR-Android\GRIMHOLD.apk`.

## Project layout

- `DoomQR-Android/assets/game.js` — complete game implementation.
- `DoomQR-Android/assets/index.html` — local WebView entry point.
- `DoomQR-Android/src/com/ashish/doomqr/MainActivity.java` — Android shell, music picker/player (MediaPlayer looping, persisted URI, audio focus), haptics, lifecycle handling.
- `DoomQR-Android/AndroidManifest.xml` — portrait lock, fullscreen, VIBRATE permission, no INTERNET.
- `Screenshots/` — gameplay captures.
