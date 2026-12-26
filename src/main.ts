import './style.css';
import { CHARACTERS } from './data/characters';
import { CIRCUITO_SOLARE } from './data/tracks';
import { InputManager } from './input/InputManager';
import { TrackMath } from './game/TrackMath';
import { TrackBuilder } from './game/TrackBuilder';
import { KartPhysics } from './game/KartPhysics';
import { AIController } from './game/AIController';
import { RaceManager, type RacerEntry } from './game/RaceManager';
import { ItemSystem } from './game/ItemSystem';
import { KartMesh } from './render/KartMesh';
import { SceneManager } from './render/SceneManager';
import { HUD } from './ui/HUD';

type GamePhase = 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'FINISHED';

const FIXED_DT = 1 / 60;
const COUNTDOWN_DURATION = 3.0;
const ROCKET_WINDOW_SEC = 0.72;

const appEl = document.getElementById('app')!;
const inputManager = new InputManager();
const trackMath = new TrackMath(CIRCUITO_SOLARE);
const sceneManager = new SceneManager(appEl, CIRCUITO_SOLARE.theme);
const builtTrack = TrackBuilder.build(trackMath);
sceneManager.scene.add(builtTrack.group);

const raceManager = new RaceManager(trackMath);
sceneManager.scene.add(raceManager.coinGroup);

const itemSystem = new ItemSystem(trackMath);
sceneManager.scene.add(itemSystem.group);

const kartMeshes: KartMesh[] = [];
const aiControllers = new Map<string, AIController>();
const allPhysics: KartPhysics[] = [];

// Spawn 6 racers (Player = Volt, 5 CPUs = Pip, Kora, Nyx, Rex, Bram)
CHARACTERS.forEach((char, idx) => {
  const isPlayer = idx === 0;
  const physics = new KartPhysics(trackMath, char.stats, char.perkId);
  const mesh = new KartMesh(char.palette);
  sceneManager.scene.add(mesh.root);
  kartMeshes.push(mesh);
  allPhysics.push(physics);
  raceManager.addRacer(char, isPlayer, physics);
  if (!isPlayer) {
    aiControllers.set(char.id, new AIController(idx));
  }
});

itemSystem.registerRacers(raceManager.racers);

const playerRacer: RacerEntry = raceManager.racers[0];
const hud = new HUD(appEl, trackMath);

let phase: GamePhase = 'COUNTDOWN';
let countdownTimer = COUNTDOWN_DURATION;
let accelTooEarly = false;
let goBannerTimer = 0;
let goBannerSub = '';
let goBannerColor = '#22c55e';

function restartRace(): void {
  raceManager.reset(trackMath);
  itemSystem.reset();
  phase = 'COUNTDOWN';
  countdownTimer = COUNTDOWN_DURATION;
  accelTooEarly = false;
  goBannerTimer = 0;
  goBannerSub = '';
}

restartRace();

let accumulator = 0;
let lastTime = performance.now();

function stepFixed(dt: number): void {
  const input = inputManager.poll();

  if (input.restartPressed || (phase === 'FINISHED' && input.pausePressed)) {
    restartRace();
    return;
  }

  if (input.pausePressed && (phase === 'RACING' || phase === 'PAUSED')) {
    phase = phase === 'PAUSED' ? 'RACING' : 'PAUSED';
  }

  if (phase === 'PAUSED') {
    hud.update(playerRacer, raceManager, itemSystem, trackMath, input, 'PAUSA', 'Premi Start / Esc per riprendere', '#f8fafc');
    return;
  }

  let bannerText = '';
  let bannerSub = '';
  let bannerColor = '#ffffff';

  if (phase === 'COUNTDOWN') {
    countdownTimer -= dt;
    if (countdownTimer > ROCKET_WINDOW_SEC && input.accelerate > 0.35) {
      accelTooEarly = true;
    }

    if (countdownTimer > 0) {
      const digit = Math.ceil(countdownTimer);
      bannerText = String(digit);
      bannerColor = digit === 1 ? '#facc15' : '#f8fafc';
      bannerSub = accelTooEarly ? 'Troppo presto!' : digit === 1 ? 'Accelera ORA!' : 'Preparati...';
    } else {
      phase = 'RACING';
      goBannerTimer = 1.1;
      if (input.accelerate > 0.35 && !accelTooEarly) {
        playerRacer.physics.applyBoost(1.2, 1.3, 'rocket');
        goBannerSub = 'ROCKET START!';
        goBannerColor = '#38bdf8';
      } else if (input.accelerate > 0.35 && accelTooEarly) {
        playerRacer.physics.applyStall(1.0);
        goBannerSub = 'STALLO MOTORE!';
        goBannerColor = '#ef4444';
      } else {
        goBannerSub = '';
        goBannerColor = '#22c55e';
      }
    }
  } else if (goBannerTimer > 0) {
    goBannerTimer = Math.max(0, goBannerTimer - dt);
    bannerText = 'GO!';
    bannerSub = goBannerSub;
    bannerColor = goBannerColor;
  } else if (raceManager.finalLapBannerTimer > 0) {
    bannerText = 'GIRO FINALE!';
    bannerSub = 'Ultimo giro!';
    bannerColor = '#facc15';
  }

  const canMove = phase === 'RACING' || phase === 'FINISHED';
  const allStates = allPhysics.map((p) => p.state);

  // Step all 6 karts
  for (let i = 0; i < raceManager.racers.length; i++) {
    const r = raceManager.racers[i];
    if (r.isPlayer && !r.finished) {
      r.physics.step(dt, input, trackMath, canMove, 1.0);
    } else {
      const ai = aiControllers.get(r.id) ?? new AIController(0);
      const { input: aiIn, rubberBandMult } = ai.computeInput(
        dt,
        r.physics.state,
        allStates,
        trackMath,
        raceManager.coins,
        playerRacer.totalProgress,
        r.totalProgress,
        itemSystem.hazards,
      );
      r.physics.step(dt, aiIn, trackMath, canMove, r.finished ? 0.85 : rubberBandMult);
    }
  }

  // Slipstream, items & kart-to-kart weight collisions
  if (canMove) {
    for (let i = 0; i < allPhysics.length; i++) {
      allPhysics[i].updateSlipstream(dt, allPhysics);
    }
    KartPhysics.resolveKartCollisions(allPhysics);
  }

  itemSystem.step(dt, raceManager.racers, input, trackMath, canMove);
  raceManager.step(dt, trackMath, canMove);
  if (playerRacer.finished && phase === 'RACING') {
    phase = 'FINISHED';
  }

  // Sync 3D meshes & player effects/camera
  for (let i = 0; i < raceManager.racers.length; i++) {
    kartMeshes[i].sync(raceManager.racers[i].physics.state, dt);
  }
  sceneManager.updateEffects(playerRacer.physics.state, dt);
  sceneManager.updateCamera(playerRacer.physics.state, input.lookBack, dt);

  for (const tex of builtTrack.boostTextures) {
    tex.offset.y -= dt * 1.8;
  }

  hud.update(playerRacer, raceManager, itemSystem, trackMath, input, bannerText, bannerSub, bannerColor);
}

function animate(now: number): void {
  requestAnimationFrame(animate);
  const frameDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += frameDt;

  while (accumulator >= FIXED_DT) {
    stepFixed(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  sceneManager.render();
}

requestAnimationFrame(animate);
