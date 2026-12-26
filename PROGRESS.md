# TURBO APEX KART — PROGRESS

## Stato: Base (5/5) + MK8 Upgrade SPRINT 1 & SPRINT 2 Completati
- **SPRINT 1:** Deltaplano + Rampe Blu, anello arcobaleno Trick, drift/look-back e HUD stile MK8.
- **SPRINT 2:** Doppio Slot Oggetti, Casse Doppie, 5 nuovi Power-Up & Ostacoli Dinamici (`npm run build` OK).

## Modifiche Mirate SPRINT 2
- `src/data/items.ts`, `src/game/ItemEntities.ts` — Aggiunti 5 nuovi oggetti MK8 (`sonic_horn`, `ink_splash`, `blast_bomb`, `coin_item`, `triple_pulse`), Casse Doppie (`??`) e frammenti vetro colorati.
- `src/game/ItemSystem.ts` — Doppio slot attivo+riserva con promozione automatica, Casse Doppie, frammenti vetro all'impatto, onda d'urto Super Clacson (distrugge anche Apex Drone/Seeker), Inchiostro (cancellabile con turbo), Bomba a tempo ad area, Moneta +2 animata e Triplo Pulse fisicamente orbitante intorno al kart.
- `src/game/DynamicObstacles.ts` — Ostacoli dinamici per pista: nastri mobili verdi/rossi (Solare & Skyway), massi rotolanti in discesa (Canyon), traffico veicoli neon (Neon Docks) e cartelli frecce rosse lampeggianti.
- `src/ui/HUD.ts`, `src/style.css`, `src/audio/SoundEngine.ts`, `src/main.ts` — Slot riserva live, overlay 4 macchie d'inchiostro, SFX Clacson/Inchiostro/Esplosione e loop `DynamicObstacles`.

## Prossimo Step
- **SPRINT 3 (in attesa di ok):** Personalizzazione 3D veicolo/ruote/deltaplano + cilindrata (100cc/150cc/200cc), Intro flyover + Arbitro Volante 3D (semaforo, giri, recupero cavo) e Post-Gara/Podio cinematografico con trofeo 3D e stelline.
