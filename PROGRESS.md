# TURBO APEX KART — Progress Log

## Stato: COMPLETO (Fasi 1–5 + MK8 Upgrade Sprint 1–3)
- **Fase 1–5 (Core Game):** Engine 60Hz, 4 piste spline 3D, 6 piloti con perk, 5 CPU AI con rubber-banding, sistema oggetti completo, audio procedurale Web Audio, supporto completo Xbox Gamepad (A = Hop/Drift, RT = Accelera).
- **MK8D Physics Overhaul:** Fisica drift 4-stadi a 2 vettori (`moveYaw`/`yaw`), sottosterzo/sovrasterzo modulabile, Mini-Turbo a 3 livelli con soglie reattive, camera elastica.
- **Sprint 1:** Deltaplano procedurale, Trick Boost con anello arcobaleno, scintille/scie/FOV boost, Guarda Indietro (`Y`/`C`), restyling HUD stile MK8.
- **Sprint 2 & Refinements:** Doppio slot oggetti + Double Item Box, Super Clacson, Inchiostro, Bomba a Tempo, Triple Pulse, ostacoli dinamici (nastri, massi, traffico, frecce curve), piste 3D rifinite con guardrail completi, rimozione monete, Deltaplano convertito in bonus a tempo (`glider_wing`, 10s, invulnerabilità in volo).
- **Sprint 3 (Completato):**
  - `src/render/KartMesh.ts`: 3 stili veicolo (`kart`/`bike`/`quad` con piega moto 2.1x), 3 set ruote (`standard`/`slick`/`monster`), colore deltaplano personalizzabile + preview live.
  - `src/render/RefereeDrone.ts`: drone-arbitro 3D con semaforo `3-2-1-GO!`, cartelli `2/3`, `3/3`, `FINISH!`, raggio recupero fuori pista e Trofeo d'Oro 3D rotante (`createGoldenTrophy`).
  - `src/ui/Menus.ts` & `src/style.css`: Garage 3D split-screen navigabile da joystick (+ cilindrata `100cc`/`150cc`/`200cc`), classifica post-gara animata a destra con `+pt` e frecce `▲`/`▼`, podio finale con valutazione 1–3 ★.
  - `src/main.ts`: pedana rotante 3D per Garage/Trofeo, intro flyover 3s saltabile con `A`, scaling velocità CC, autopilota esultante con orbita camera al traguardo.

## Verifica
- `npm run build` (`tsc --noEmit && vite build`): OK (0 errori).
- Deploy automatico GitHub Pages: `https://alessiopuliani1728.github.io/apexkart/`
