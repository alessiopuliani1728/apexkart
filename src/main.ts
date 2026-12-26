import './style.css';
import { CIRCUITO_SOLARE } from './data/tracks';
import { InputManager } from './input/InputManager';
import { TrackMath } from './game/TrackMath';
import { TrackBuilder } from './game/TrackBuilder';
import { KartPhysics } from './game/KartPhysics';
import { KartMesh } from './render/KartMesh';
import { SceneManager } from './render/SceneManager';
import { Phase1Overlay } from './ui/Phase1Overlay';

type GamePhase = 'COUNTDOWN' | 'RACING' | 'PAUSED';

const FIXED_DT = 1 / 60;
const COUNTDOWN_DURATION = 3.0;
const ROCKET_WINDOW_SEC = 0.72;

const appEl = document.getElementById('app')!;
const inputManager = new InputManager();
const trackMath = new TrackMath(CIRCUITO_SOLARE);
const sceneManager = new SceneManager(appEl, CIRCUITO_SOLARE.theme);
const builtTrack = TrackBuilder.build(trackMath);
sceneManager.scene.add(builtTrack.group);

const kartPhysics = new KartPhysics(trackMath);
const kartMesh = new KartMesh();
sceneManager.scene.add(kartMesh.root);

const overlay = new Phase1Overlay(appEl);

let phase: GamePhase = 'COUNTDOWN';
let countdownTimer = COUNTDOWN_DURATION;
let accelTooEarly = false;
let goBannerTimer = 0;
let goBannerSub = '';
let goBannerColor = '#22c55e';

function restartRun(): void {
  kartPhysics.resetToStart(trackMath);
  phase = 'COUNTDOWN';
  countdownTimer = COUNTDOWN_DURATION;
  accelTooEarly = false;
  goBannerTimer = 0;
  goBannerSub = '';
}

let accumulator = 0;
let lastTime = performance.now();

function stepFixed(dt: number): void {
  const input = inputManager.poll();

  if (input.pausePressed && phase !== 'COUNTDOWN') {
    phase = phase === 'PAUSED' ? 'RACING' : 'PAUSED';
  }
  if (input.restartPressed) {
    restartRun();
    return;
  }
  if (phase === 'PAUSED') {
    overlay.update(kartPhysics.state, input, 'PAUSA', 'Premi Start / Esc per riprendere', '#f8fafc');
    return;
  }

  let bannerText = '';
  let bannerSub = '';
  let bannerColor = '#ffffff';

  if (phase === 'COUNTDOWN') {
    countdownTimer -= dt;
    // Rocket Start check: pressing gas before the final ~0.72s window causes engine stall on GO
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
        kartPhysics.applyBoost(1.2, 1.3, 'rocket');
        goBannerSub = 'ROCKET START!';
        goBannerColor = '#38bdf8';
      } else if (input.accelerate > 0.35 && accelTooEarly) {
        kartPhysics.applyStall(1.0);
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
  }

  kartPhysics.step(dt, input, trackMath, phase === 'RACING');
  kartMesh.sync(kartPhysics.state, dt);
  sceneManager.updateEffects(kartPhysics.state, dt);
  sceneManager.updateCamera(kartPhysics.state, input.lookBack, dt);

  // Scroll boost pad chevron textures
  for (const tex of builtTrack.boostTextures) {
    tex.offset.y -= dt * 1.8;
  }

  overlay.update(kartPhysics.state, input, bannerText, bannerSub, bannerColor);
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
