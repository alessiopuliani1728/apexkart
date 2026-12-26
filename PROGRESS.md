# TURBO APEX KART — PROGRESS

## Stato Progetto: COMPLETATO (5/5 Fasi)
- **FASE 1** — Core Engine 60Hz, Circuito Solare, Fisica Arcade/Drift, Gamepad + Tastiera, GitHub Pages CI.
- **FASE 2** — Roster 6 Piloti con Perk, 5 CPU con Rubber-Banding, Giri/Checkpoint, Volt-Coins, Slipstream, HUD + Minimappa 2D.
- **FASE 3** — Sistema Oggetti Completo (8 oggetti, Item Box rotanti, roulette, scudo posteriore, lanci direzionali, alert).
- **FASE 4** — Tutte e 4 le Piste (Solare, Canyon, Neon Docks, Skyway), Rampe Trick, Menu 100% Gamepad (GP 4 gare, Corsa Singola, Time Trial `localStorage`, Podio).
- **Rifacimento Fisica MK8D** — Drift a 4 stadi 2-vettori (`moveYaw`/`yaw`), Hop/Drift su tasto `A` Xbox, Sottosterzo↔Sovrasterzo, camera elastica, banking/sospensioni.
- **FASE 5** — Audio Procedurale Web Audio API (`SoundEngine.ts`), particelle boost/Hyper Star & polish finale (`npm run build` OK).

## File Creati / Aggiornati in Fase 5
- `src/audio/SoundEngine.ts` — Sintetizzatore Web Audio (motore RPM continuo + pitch Giro Finale, stridio drift + chime livelli Blu/Arancio/Viola, countdown, hop, turbo, monete, roulette, oggetti, impatti, EMP, alert proiettili in arrivo, fanfara arrivo, tasto `M` muto).
- `src/render/SceneManager.ts` — Particelle scia turbo e arcobaleno Hyper Star.
- `src/main.ts` — Collegamento completo eventi audio e sblocco automatico su input tastiera/mouse/gamepad.

## Demo Live
- https://alessiopuliani1728.github.io/apexkart/ (auto-deploy GitHub Pages su `main`).
