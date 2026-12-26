# TURBO APEX KART — Progress Log

## Stato: DELUXE EDITION COMPLETA (Fasi 1–5 + MK8 Sprint 1–3 + Deluxe Polish)
- **Core & Fisica MK8D:** Engine 60Hz, drift 4-stadi a 2 vettori (`moveYaw`/`yaw`), Mini-Turbo 3 livelli, Trick Boost arcobaleno, Deltaplano a tempo (`glider_wing`, 10s, immune in volo), cilindrate `100cc`/`150cc`/`200cc`, audio Web Audio, supporto Xbox Gamepad (`A` = Hop/Drift, `RT` = Accelera).
- **Volti Piloti 2D/3D (`CharacterPortraits.ts`, `KartMesh.ts`):**
  - Ritratti espressivi procedurali per tutti i 6 piloti (Menu, Garage 3D, HUD, Classifiche, Podio).
  - Piloti 3D con volto espressivo, accessori unici (visiera/ali Volt, orecchie Pip, coda Kora, corna cyber Nyx, cresta dino Rex, elmo/barba Bram), volante/manubrio e braccia animate.
- **Circuiti Estesi (~1.600m) & Paesaggi Ricchi (`tracks.ts`, `TrackBuilder.ts`, `TrackScenery.ts`):**
  - Asfalto ad alto contrasto + Rainbow Star-Road su Skyway, solette stradali 3D continue senza fessure, mini-mappe SVG 2D nella selezione pista.
  - Landmark animati: Ruota Panoramica gigante, tribune in festa e mongolfiere col cesto (Solare); tunnel fossile di costole di dinosauro, cactus Saguaro e mulino (Canyon); gru portuali, navi cargo al neon e container (Neon); anelli giroscopici d'oro rotanti e cristalli fluttuanti (Skyway).
- **Ostacoli Dinamici MK (`DynamicObstacles.ts`):** Chomper Snap-Bots a bordo chicane, scivolo minerario con massi e anelli d'allerta, Cyber-Truck con fari/stop in corsia, pendoli energetici oscillanti.
- **Bugfix Playtest:** Ripristinata visibilità mesh asfalto/ponti, risolti click mouse su `AVVIA GARA` e `TORNA AL MENU`, separato `RefereeDrone` dal testo countdown, aggiornato perk `Heavy Armor` di Rex (-30% stordimento/EMP).

## Verifica
- `npm run build` (`tsc --noEmit && vite build`) + Playtest Browser Live: OK (0 errori console).
- Live Demo: `https://alessiopuliani1728.github.io/apexkart/`
