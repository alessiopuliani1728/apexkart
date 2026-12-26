# TURBO APEX KART — PROGRESS

## Fasi Completate
- **FASE 1** — Core Engine, Circuito Solare, Fisica Arcade/Drift, Gamepad + Tastiera, GitHub Pages CI.
- **FASE 2** — Roster 6 Piloti, 5 CPU, Giri/Checkpoint, Monete, Slipstream, HUD + Minimappa 2D (`npm run build` OK).

## File Creati / Aggiornati in Fase 2
- `src/data/characters.ts` — 6 piloti (Volt, Pip, Kora, Nyx, Rex, Bram) con stats 1-5, perk e palette.
- `src/game/AIController.ts` — Guida CPU su spline con look-ahead, sorpassi, attrazione monete, drift e rubber-banding (+8%/-5%).
- `src/game/RaceManager.ts` — 27 Volt-Coins (respawn 8s), checkpoint a 4 settori anti-cheat, 3 giri, contromano, classifica 1°-6°.
- `src/game/KartPhysics.ts` — Esteso con perk, griglia 2x3, Slipstream (12m/1.5s, 1.0s Nyx), urti pesati fra kart.
- `src/ui/HUD.ts` — HUD completo (Box Oggetto pronto, giro, tempo, monete, posizione 1°/6, tachimetro, minimappa 2D Canvas, arrivo).
- `src/main.ts`, `src/style.css` — Gara completa 6 piloti su Circuito Solare (rimosso `Phase1Overlay.ts`).

## Note Tecniche per Fase 3
- `HUD.ts` ha già `.item-box` in alto a sinistra e `InputManager` espone `itemHeld` / `itemPressed` + `steer`/stick Y per lancio avanti/indietro.
- `KartPhysics` espone `applyBoost`, `applyStall`, `loseCoins`, `invulnerableTimer` pronti per gli 8 oggetti.
- Prossimo step: **FASE 3** (`src/data/items.ts`, `src/game/ItemSystem.ts` con casse rotanti, roulette, 8 oggetti, scudo posteriore).
