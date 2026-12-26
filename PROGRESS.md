# TURBO APEX KART — PROGRESS

## Fasi Completate
- **FASE 1** — Core Engine, Circuito Solare, Fisica Arcade/Drift, Gamepad + Tastiera, GitHub Pages CI.
- **FASE 2** — Roster 6 Piloti, 5 CPU, Giri/Checkpoint, Monete, Slipstream, HUD + Minimappa 2D.
- **FASE 3** — Sistema Oggetti Completo (8 oggetti, Item Box, Roulette, Scudo, Lanci, Alert) (`npm run build` OK).

## File Creati / Aggiornati in Fase 3
- `src/data/items.ts` — Definizioni degli 8 oggetti e tabella probabilità esatta per posizione (1°, 2-3°, 4-5°, 6°).
- `src/game/ItemEntities.ts` — Mesh procedurali 3D per Item Box (`?`), Slick Oil, Green Pulse, Homing Seeker, Apex Drone.
- `src/game/ItemSystem.ts` — Casse rotanti (respawn 3s), roulette 1.5s accelerabile, scudo posteriore, lanci avanti/indietro, rimbalzi, ricerca su spline, esplosione AoE Apex Drone, EMP Storm, utilizzo CPU, alert in arrivo.
- `src/game/KartPhysics.ts`, `src/render/KartMesh.ts` — Testacoda, Hyper Star (7s invincibile + arcobaleno + urti), EMP (4.5s -35% + shrink).
- `src/input/InputManager.ts`, `src/game/AIController.ts`, `src/ui/HUD.ts`, `src/main.ts`, `src/style.css` — Integrazione completa.

## Note Tecniche per Fase 4
- `TrackDefinition` in `tracks.ts` va esteso con le altre 3 piste (`Canyon Polvere`, `Neon Docks`, `Skyway Apex`) e `ramps` per Trick Boost.
- `InputManager` espone già `menuUp/Down/Left/Right/Confirm/Back` pronti per `src/ui/Menus.ts` 100% navigabile da Gamepad.
- Prossimo step: **FASE 4** (3 nuove piste, Rampe Trick, Menu completo GP/Corsa Singola/Time Trial `localStorage`, Pausa, Podio).
