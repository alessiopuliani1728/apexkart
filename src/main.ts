import './style.css';
import * as THREE from 'three';
import { CHARACTERS, type CharacterDef } from './data/characters';
import { TRACKS } from './data/tracks';
import { InputManager } from './input/InputManager';
import { TrackMath } from './game/TrackMath';
import { TrackBuilder, type BuiltTrack } from './game/TrackBuilder';
import { KartPhysics } from './game/KartPhysics';
import { AIController } from './game/AIController';
import { RaceManager, type RacerEntry } from './game/RaceManager';
import { ItemSystem } from './game/ItemSystem';
import { DynamicObstacles } from './game/DynamicObstacles';
import { KartMesh } from './render/KartMesh';
import { SceneManager } from './render/SceneManager';
import { SoundEngine } from './audio/SoundEngine';
import { HUD } from './ui/HUD';
import { Menus, getBestTime, saveBestTime, type GameMode, type StandingRow } from './ui/Menus';

type AppState = 'MENU' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'POST_RACE';

const FIXED_DT = 1 / 60;
const COUNTDOWN_DURATION = 3.0;
const ROCKET_WINDOW_SEC = 0.72;
const GP_POINTS = [15, 12, 10, 8, 6, 4] as const;

const appEl = document.getElementById('app')!;
const inputManager = new InputManager();
const sound = new SoundEngine();
window.addEventListener('pointerdown', () => sound.unlock(), { once: false });
window.addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.code === 'KeyM') sound.toggleMute();
});

const sceneManager = new SceneManager(appEl, TRACKS[0].theme);
const worldGroup = new THREE.Group();
sceneManager.scene.add(worldGroup);

let trackMath = new TrackMath(TRACKS[0]);
let builtTrack: BuiltTrack = TrackBuilder.build(trackMath);
worldGroup.add(builtTrack.group);

let raceManager = new RaceManager(trackMath);
let itemSystem = new ItemSystem(trackMath, true);
let dynamicObstacles = new DynamicObstacles(trackMath);
let kartMeshes: KartMesh[] = [];
let aiControllers = new Map<string, AIController>();
let allPhysics: KartPhysics[] = [];
let playerRacer!: RacerEntry;

const hud = new HUD(appEl, trackMath);
hud.setVisible(false);
const menus = new Menus(appEl);

let appState: AppState = 'MENU';
let currentMode: GameMode = 'gp';
let currentCharIdx = 0;
let currentTrackIdx = 0;
let gpRaceIdx = 0;
let gpPointsMap = new Map<string, number>();

let countdownTimer = COUNTDOWN_DURATION;
let lastCountdownDigit = 4;
let accelTooEarly = false;
let goBannerTimer = 0;
let goBannerSub = '';
let goBannerColor = '#22c55e';
let menuOrbitAngle = 0;

// Audio edge-detection trackers for player events
let prevCoins = 0;
let prevBoostTimer = 0;
let prevSpinout = 0;
let prevEmpFlash = 0;
let prevRoulette = 0;
let prevCharges = 0;
let prevLap = 1;
let prevGliding = false;

function clearWorld(): void {
  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
  kartMeshes = [];
  aiControllers.clear();
  allPhysics = [];
}

function loadRace(mode: GameMode, charIdx: number, trackIdx: number): void {
  clearWorld();
  currentMode = mode;
  currentCharIdx = charIdx;
  currentTrackIdx = trackIdx;

  const trackDef = TRACKS[trackIdx];
  sceneManager.applyTheme(trackDef.theme);
  sceneManager.resetCamera();

  trackMath = new TrackMath(trackDef);
  builtTrack = TrackBuilder.build(trackMath);
  worldGroup.add(builtTrack.group);

  raceManager = new RaceManager(trackMath);
  worldGroup.add(raceManager.coinGroup);

  const isTT = mode === 'timetrial';
  itemSystem = new ItemSystem(trackMath, !isTT);
  worldGroup.add(itemSystem.group);

  dynamicObstacles = new DynamicObstacles(trackMath);
  worldGroup.add(dynamicObstacles.group);

  // Player character first, followed by the remaining 5 characters as CPU (unless Time Trial)
  const playerChar = CHARACTERS[charIdx];
  const roster: CharacterDef[] = isTT
    ? [playerChar]
    : [playerChar, ...CHARACTERS.filter((_, i) => i !== charIdx)];

  roster.forEach((char, idx) => {
    const isPlayer = idx === 0;
    const physics = new KartPhysics(trackMath, char.stats, char.perkId);
    const mesh = new KartMesh(char.palette);
    worldGroup.add(mesh.root);
    kartMeshes.push(mesh);
    allPhysics.push(physics);
    raceManager.addRacer(char, isPlayer, physics);
    if (!isPlayer) {
      aiControllers.set(char.id, new AIController(idx));
    }
  });

  itemSystem.registerRacers(raceManager.racers);
  playerRacer = raceManager.racers[0];

  raceManager.reset(trackMath);
  itemSystem.reset();
  if (isTT) {
    // Time Trial starts with 3 Nitro Cells
    itemSystem.giveItem(playerRacer.id, 'triple_nitro');
  }

  hud.setTrack(trackMath);
  hud.setVisible(true);
  menus.show('none');

  appState = 'COUNTDOWN';
  countdownTimer = COUNTDOWN_DURATION;
  lastCountdownDigit = 4;
  accelTooEarly = false;
  goBannerTimer = 0;
  goBannerSub = '';
  prevCoins = 0;
  prevBoostTimer = 0;
  prevSpinout = 0;
  prevEmpFlash = 0;
  prevRoulette = 0;
  prevCharges = isTT ? 3 : 0;
  prevLap = 1;
}

function finishRace(): void {
  appState = 'POST_RACE';
  sound.playFinish(playerRacer.rank);

  if (currentMode === 'timetrial') {
    const time = playerRacer.finishTime;
    const isRecord = saveBestTime(TRACKS[currentTrackIdx].id, time);
    const best = getBestTime(TRACKS[currentTrackIdx].id);
    menus.showTimeTrialFinish(TRACKS[currentTrackIdx].name, time, best, isRecord);
    return;
  }

  if (currentMode === 'gp') {
    const standings: StandingRow[] = raceManager.racers.map((r) => {
      const pts = GP_POINTS[Math.min(GP_POINTS.length - 1, Math.max(0, r.rank - 1))];
      const total = (gpPointsMap.get(r.id) ?? 0) + pts;
      gpPointsMap.set(r.id, total);
      return {
        character: r.character,
        isPlayer: r.isPlayer,
        lastRank: r.rank,
        lastPoints: pts,
        totalPoints: total,
        finishTime: r.finishTime,
      };
    });
    const isFinal = gpRaceIdx >= TRACKS.length - 1;
    menus.showGpResults(standings, gpRaceIdx, isFinal);
  }
}

let accumulator = 0;
let lastTime = performance.now();

function stepFixed(dt: number): void {
  const input = inputManager.poll();
  if (input.menuConfirm || input.accelerate > 0.2 || input.driftPressed) {
    sound.unlock();
  }

  // Menu / Pause / Post-race navigation
  if (appState === 'MENU' || appState === 'PAUSED' || (appState === 'POST_RACE' && menus.screen !== 'none')) {
    sound.updateContinuous(dt, null, false, false, false, false);
    if (input.menuUp || input.menuDown || input.menuLeft || input.menuRight) sound.playMenuClick(false);
    if (input.menuConfirm) sound.playMenuClick(true);

    const action = menus.update(input);
    if (action) {
      if (action.type === 'start_race') {
        gpRaceIdx = 0;
        gpPointsMap.clear();
        loadRace(action.mode ?? 'gp', action.characterIndex ?? 0, action.trackIndex ?? 0);
      } else if (action.type === 'resume') {
        appState = 'RACING';
      } else if (action.type === 'restart') {
        loadRace(currentMode, currentCharIdx, currentTrackIdx);
      } else if (action.type === 'next_gp_race') {
        gpRaceIdx += 1;
        loadRace('gp', currentCharIdx, gpRaceIdx);
      } else if (action.type === 'to_main') {
        appState = 'MENU';
        hud.setVisible(false);
        menus.show('main');
      }
    }

    if (appState === 'MENU') {
      menuOrbitAngle += dt * 0.16;
      sceneManager.camera.position.set(
        95 + Math.cos(menuOrbitAngle) * 165,
        58,
        15 + Math.sin(menuOrbitAngle) * 165,
      );
      sceneManager.camera.lookAt(95, 2, 15);
    }
    return;
  }

  // Single-race finish restart / back to menu
  if (appState === 'POST_RACE' && currentMode === 'single') {
    if (input.restartPressed || input.menuConfirm) {
      loadRace('single', currentCharIdx, currentTrackIdx);
      return;
    }
    if (input.menuBack || input.pausePressed) {
      appState = 'MENU';
      hud.setVisible(false);
      menus.show('main');
      return;
    }
  }

  if (input.restartPressed) {
    loadRace(currentMode, currentCharIdx, currentTrackIdx);
    return;
  }

  if (input.pausePressed && appState === 'RACING') {
    appState = 'PAUSED';
    menus.show('pause');
    sound.playMenuClick(false);
    return;
  }

  let bannerText = '';
  let bannerSub = '';
  let bannerColor = '#ffffff';

  if (appState === 'COUNTDOWN') {
    countdownTimer -= dt;
    if (countdownTimer > ROCKET_WINDOW_SEC && input.accelerate > 0.35) {
      accelTooEarly = true;
    }

    if (countdownTimer > 0) {
      const digit = Math.ceil(countdownTimer);
      if (digit < lastCountdownDigit) {
        lastCountdownDigit = digit;
        sound.playCountdown(false);
      }
      bannerText = String(digit);
      bannerColor = digit === 1 ? '#facc15' : '#f8fafc';
      bannerSub = accelTooEarly ? 'Troppo presto!' : digit === 1 ? 'Accelera ORA!' : TRACKS[currentTrackIdx].name;
    } else {
      appState = 'RACING';
      goBannerTimer = 1.1;
      sound.playCountdown(true);
      if (input.accelerate > 0.35 && !accelTooEarly) {
        playerRacer.physics.applyBoost(1.2, 1.3, 'rocket');
        goBannerSub = 'ROCKET START!';
        goBannerColor = '#38bdf8';
      } else if (input.accelerate > 0.35 && accelTooEarly) {
        playerRacer.physics.applyStall(1.0);
        sound.playHit();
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

  const canMove = appState === 'RACING' || appState === 'POST_RACE';
  const allStates = allPhysics.map((p) => p.state);

  for (let i = 0; i < raceManager.racers.length; i++) {
    const r = raceManager.racers[i];
    if (r.isPlayer && !r.finished) {
      if (input.driftPressed && r.physics.state.hopY <= 0.001 && r.physics.state.speed > 8 && canMove) {
        sound.playHop();
      }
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

  if (canMove) {
    for (let i = 0; i < allPhysics.length; i++) {
      allPhysics[i].updateSlipstream(dt, allPhysics);
    }
    KartPhysics.resolveKartCollisions(allPhysics);
  }

  dynamicObstacles.step(dt, raceManager.racers, trackMath, canMove);
  itemSystem.step(dt, raceManager.racers, input, trackMath, canMove);
  raceManager.step(dt, trackMath, canMove);

  // Trigger procedural SFX for player state transitions
  const pst = playerRacer.physics.state;
  const pSlot = itemSystem.slots.get(playerRacer.id);
  if (pst.driftLevelJustUp !== 0) sound.playDriftTier(pst.driftLevelJustUp);
  if (pst.trickJustTriggered) sound.playTrickCheer();
  if (pst.gliding && !prevGliding) sound.playGliderOpen();
  prevGliding = pst.gliding;
  if (itemSystem.hornJustTriggered) sound.playSonicHorn();
  if (itemSystem.inkJustTriggered) sound.playInkSplash();
  if (itemSystem.explosionJustTriggered) sound.playExplosion();
  if (pst.boostTimer > prevBoostTimer + 0.1) sound.playBoost(pst.boostKind === 'mini3' || pst.boostKind === 'nitro' || pst.boostKind === 'rocket');
  if (pst.coins > prevCoins) sound.playCoin();
  if (pst.spinoutTimer > prevSpinout + 0.1) sound.playHit();
  if (itemSystem.empFlashTimer > prevEmpFlash + 0.1) sound.playEmp();
  if (pSlot) {
    if (prevRoulette > 0 && pSlot.rouletteTimer <= 0 && pSlot.heldItem) sound.playItemReady();
    if (pSlot.charges < prevCharges) sound.playItemThrow();
    prevRoulette = pSlot.rouletteTimer;
    prevCharges = pSlot.charges;
  }
  if (playerRacer.lap > prevLap) {
    if (playerRacer.lap === raceManager.totalLaps) sound.playFinalLap();
    else sound.playCountdown(true);
    prevLap = playerRacer.lap;
  }
  prevCoins = pst.coins;
  prevBoostTimer = pst.boostTimer;
  prevSpinout = pst.spinoutTimer;
  prevEmpFlash = itemSystem.empFlashTimer;

  sound.updateContinuous(
    dt,
    pst,
    appState === 'RACING' || appState === 'COUNTDOWN',
    playerRacer.lap >= raceManager.totalLaps,
    Boolean(pSlot && pSlot.rouletteTimer > 0),
    itemSystem.incomingThreat !== 'none',
  );

  if (playerRacer.finished && appState === 'RACING') {
    finishRace();
  }

  for (let i = 0; i < raceManager.racers.length; i++) {
    kartMeshes[i].sync(raceManager.racers[i].physics.state, dt);
  }
  sceneManager.updateEffects(playerRacer.physics.state, dt);
  sceneManager.updateCamera(playerRacer.physics.state, input.lookBack, dt);

  for (const tex of builtTrack.boostTextures) {
    tex.offset.y -= dt * 1.8;
  }

  hud.update(
    playerRacer,
    raceManager,
    itemSystem,
    trackMath,
    input,
    bannerText,
    bannerSub,
    bannerColor,
    currentMode !== 'single',
  );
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
