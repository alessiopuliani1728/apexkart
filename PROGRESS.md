# TURBO APEX KART — PROGRESS

## Fase Completata
- **FASE 1 — Core Engine, Pista 1, Fisica & Gamepad** (Completata, `npm run build` OK)

## File Creati
- `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/style.css`
- `src/input/InputManager.ts` — Gamepad HTML5 Standard (deadzone 0.15, curva exp) + Tastiera + impulsi menu.
- `src/data/tracks.ts` — Tipi pista e definizione `CIRCUITO_SOLARE` (2 boost pad, scorciatoia erba finale).
- `src/game/TrackMath.ts` — Campionamento Catmull-Rom (360 campioni), query superficie/guardrail/boost pad.
- `src/game/TrackBuilder.ts` — Mesh procedurali asfalto, cordoli, guardrail, arco start, boost pad, alberi/tribune.
- `src/game/KartPhysics.ts` — Fisica arcade 60Hz, off-road 55% (ignorato in boost), Hop/Drift + Mini-Turbo 3 livelli, respawn.
- `src/render/KartMesh.ts` — Kart & pilota low-poly procedurali, ruote sterzanti/rotanti, fiamme scarico, blink.
- `src/render/SceneManager.ts` — Camera follow dinamica (FOV boost, look-back, shake), luci, pool particelle drift/stallo.
- `src/ui/Phase1Overlay.ts` — Badge Gamepad/Tastiera, countdown + Rocket Start/Stallo, tachimetro e stato drift.
- `src/main.ts` — Loop fixed timestep (`1/60s`), state machine (`COUNTDOWN`/`RACING`/`PAUSED`).

## Note Tecniche per Fase 2
- `KartState` espone già `stats`, `coins`, `sampleIndex`, `invulnerableTimer` pronti per Roster, CPU e HUD.
- `TrackMath.samples` (0..359) è pronto per checkpoint/giri, AI look-ahead e minimappa 2D.
- Prossimo step: **FASE 2** (Roster 6 piloti, `AIController` 5 CPU, giri/posizioni, monete, Slipstream, `HUD.ts` + minimappa).
