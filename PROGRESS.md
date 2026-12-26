# TURBO APEX KART — PROGRESS

## Stato: Base (5/5 Fasi) + MK8 Upgrade SPRINT 1 Completato
- **Fasi 1–5 + Fisica MK8D:** Completate (`npm run build` OK).
- **SPRINT 1 (MK8 Feeling, Deltaplano, Trick & HUD):** Completato (`npm run build` OK).

## Modifiche Mirate SPRINT 1
- `src/input/InputManager.ts` — Aggiunto asse `pitch` (stick Y / D-Pad / tastiera) per discesa/portata in planata; confermato `Y`/`C` Guarda Indietro.
- `src/data/tracks.ts`, `src/game/TrackMath.ts`, `src/game/TrackBuilder.ts`, `src/game/RaceManager.ts` — Aggiunte **Rampe Blu (Glider Pad)** animate su tutte e 4 le piste e monete sospese in arco aereo (pickup 3D).
- `src/game/KartPhysics.ts`, `src/render/KartMesh.ts`, `src/render/SceneManager.ts` — Fisica planata deltaplano (portata/picchiata, sterzo aereo, rimbalzo ammortizzato all'atterraggio), ala deltaplano procedurale 3D, **anello arcobaleno radiale** su Trick Boost, scintille/aloni viola intenso, inclinazione telaio/pilota, camera frontale Guarda Indietro e FOV fluido.
- `src/audio/SoundEngine.ts`, `src/main.ts` — SFX esultanza Trick (`playTrickCheer`) e apertura deltaplano (`playGliderOpen`).
- `src/ui/HUD.ts`, `src/style.css` — Restyling HUD stile MK8: doppio slot circolare alto-sx, monete `00`–`10` (oro a 10) + giri basso-sx, posizione grande con animazione pop basso-dx, minimappa verticale destra-centro, alert circolare rosso con freccia basso-centro, linee velocità radiali ai bordi.

## Prossimo Step
- **SPRINT 2 (in attesa di ok):** Doppio slot attivo con Casse Doppie, 5 nuovi oggetti (Super Clacson, Inchiostro, Bomba, Moneta Oggetto, Tripli orbitanti) e ostacoli dinamici in pista.
