# TURBO APEX KART — PROGRESS

## Fasi Completate
- **FASE 1** — Core Engine, Circuito Solare, Fisica Arcade/Drift, Gamepad + Tastiera, GitHub Pages CI.
- **FASE 2** — Roster 6 Piloti, 5 CPU, Giri/Checkpoint, Monete, Slipstream, HUD + Minimappa 2D.
- **FASE 3** — Sistema Oggetti Completo (8 oggetti, Item Box, Roulette, Scudo, Lanci, Alert).
- **FASE 4** — Altre 3 Piste, Rampe Trick & Menu Navigabili da Gamepad (`npm run build` OK).

## File Creati / Aggiornati in Fase 4
- `src/data/tracks.ts` — Tutte e 4 le piste: `Circuito Solare`, `Canyon Polvere` (rampe + massi), `Neon Docks` (notte + ponte aperto + 3 boost), `Skyway Apex` (spazio/nuvole + strada traslucida + bivio).
- `src/game/TrackMath.ts`, `src/game/TrackBuilder.ts` — Rampe Trick, ostacoli massi, cadute su tratti senza barriere, scenari 3D per ogni tema.
- `src/game/KartPhysics.ts`, `src/render/KartMesh.ts` — Salto rampa, rotazione 360° Trick in aria + boost 0.7s all'atterraggio, rimbalzo massi.
- `src/ui/Menus.ts` — Menu Principale, Scelta Pilota/Pista, Pausa, Classifica GP 4 gare (15/12/10/8/6/4 pt), Podio finale, Time Trial (`localStorage`), 100% navigabile da Gamepad/Tastiera/Mouse.
- `src/main.ts`, `src/ui/HUD.ts`, `src/render/SceneManager.ts`, `src/game/ItemSystem.ts`, `src/style.css` — State machine completa + 3 Nitro Cell in Time Trial.

## Note Tecniche per Fase 5
- `SoundEngine.ts` (Web Audio API procedurale) dovrà essere sbloccato al primo input utente e collegato a RPM motore, drift, turbo, countdown, oggetti, giro finale (ritmo accelerato) e alert proiettili.
- Prossimo step: **FASE 5** (Audio Procedurale `SoundEngine.ts`, particelle extra/esplosioni, tuning finale e verifica completa).
