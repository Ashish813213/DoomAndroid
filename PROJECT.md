# GRIMHOLD Android

An offline Android tower-defense game. The active implementation is the expanded GRIMHOLD game in `DoomQR-Android/assets/game.js`, hosted by a native WebView shell.

## Current features

- [x] Open 40-by-24 pixel-art battlefield with sparse trees, three validated entrances, and roads that merge at a shared exit.
- [x] Horizontal and vertical swiping pans across the larger map; towers cannot be placed on validated road cells.
- [x] Tower cards use a one-row, four-card carousel with swipe and arrow paging to leave more room for the map.
- [x] 16 unlockable tower types, four upgrade levels, projectiles, area effects, and air/ground targeting.
- [x] Fifteen enemy types with armor, regeneration, shields, explosive/stealth roles, elite modifiers, boss tower attacks, and air units first appearing at wave 20.
- [x] Structured endless progression with wave previews, route-count increases, special mixes, major bosses, fixed lower per-type rewards, and capped clear bonuses.
- [x] Tower health, escalating upgrade costs, paid repairs, BASTION boss taunting, and AEGIS damage reduction.
- [x] Offline best-wave tracking and milestone achievements.
- [x] Game-speed control, native looping music picker/player with saved settings, and tap haptics.
- [x] Offline WebView app; no internet permission.
- [x] Signed debug APK built at `DoomQR-Android/GRIMHOLD.apk`.
- [x] README updated for the current game.

## Validation

- [x] `DoomQR-Android/build.ps1` completes successfully with the included Android SDK.
- [x] `apksigner verify` passes for `DoomQR-Android/GRIMHOLD.apk` (v1, v2, and v3 signatures).
- [x] Node syntax check passes for `assets/game.js` and `makeicon.js`.
- [x] Runtime smoke test covers route validation, wave planning, wave-20 air gating, multi-route attacks, wave-30 major boss, tower damage/repair/sale, bomber explosions, stealth detection, and game-over restart.
- [ ] Manual browser/device playtest of wave progression and game-over restart.

The APK is debug-signed for sideloading and testing; use a release keystore before publishing. No GitHub push is intended.
