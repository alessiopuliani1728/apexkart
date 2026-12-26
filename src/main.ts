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
import { KartMesh, DEFAULT_VEHICLE_CONFIG, type VehicleConfig } from './render/KartMesh';
import { RefereeDrone, createGoldenTrophy } from './render/RefereeDrone';
import { SceneManager } from './render/SceneManager';
import { SoundEngine } from './audio/SoundEngine';
import { HUD } from './ui/HUD';
import {
  Menus,
  getBestTime,
  saveBestTime,
  type EngineClass,
  type GameMode,
  type StandingRow,
} from './ui/Menus';

type AppState = 'MENU' | 'INTRO' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'POST_RACE';

const FIXED_DT = 1 / 60;
const INTRO_DURATION = 3.0;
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

// 3D Garage Turntable & Golden Trophy Showcase Group (bright metallic pad + dedicated spotlight)
const SHOWCASE_Y = 220;
const showcaseGroup = new THREE.Group();
showcaseGroup.position.set(0, SHOWCASE_Y, 0);
showcaseGroup.visible = false;
sceneManager.scene.add(showcaseGroup);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(2.75, 3.15, 0.45, 28),
  new THREE.MeshLambertMaterial({ color: 0x334155, emissive: 0x0f172a }),
);
pedestal.position.y = -0.24;
const pedestalTop = new THREE.Mesh(
  new THREE.CylinderGeometry(2.55, 2.55, 0.06, 28),
  new THREE.MeshLambertMaterial({ color: 0x64748b }),
);
pedestalTop.position.y = 0.01;
const pedestalRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.76, 0.09, 8, 36),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
);
pedestalRing.rotation.x = Math.PI / 2;
pedestalRing.position.y = 0.03;
const showcaseLight = new THREE.PointLight(0xffffff, 2.2, 24);
showcaseLight.position.set(-2.5, 4.5, 5.5);
const showcaseTurntable = new THREE.Group();
showcaseGroup.add(pedestal, pedestalTop, pedestalRing, showcaseLight, showcaseTurntable);

const trophyMesh = createGoldenTrophy();
trophyMesh.scale.setScalar(1.05);
trophyMesh.position.y = 0.05;
trophyMesh.visible = false;
showcaseTurntable.add(trophyMesh);

let showcaseKart: KartMesh | null = null;
function rebuildShowcaseKart(charIdx: number, vehicle: VehicleConfig, showGlider = false): void {
  if (showcaseKart) {
    showcaseTurntable.remove(showcaseKart.root);
  }
  const ch = CHARACTERS[charIdx];
  showcaseKart = new KartMesh(ch.palette, vehicle, ch.id);
  showcaseKart.root.position.set(0, 0.05, 0);
  showcaseKart.setGliderPreview(showGlider);
  showcaseTurntable.add(showcaseKart.root);
}

let trackMath = new TrackMath(TRACKS[0]);
let builtTrack: BuiltTrack = TrackBuilder.build(trackMath);
worldGroup.add(builtTrack.group);

let raceManager = new RaceManager(trackMath);
let itemSystem = new ItemSystem(trackMath, true);
let dynamicObstacles = new DynamicObstacles(trackMath);
let refereeDrone = new RefereeDrone();
let kartMeshes: KartMesh[] = [];
let aiControllers = new Map<string, AIController>();
let allPhysics: KartPhysics[] = [];
let playerRacer!: RacerEntry;
const celebrateAI = new AIController(0);

const hud = new HUD(appEl, trackMath);
hud.setVisible(false);
const menus = new Menus(appEl);
menus.onPreviewChange = (charIdx, vehicle, showGlider) => rebuildShowcaseKart(charIdx, vehicle, showGlider);
rebuildShowcaseKart(0, DEFAULT_VEHICLE_CONFIG, false);

let appState: AppState = 'MENU';
let currentMode: GameMode = 'gp';
let currentCharIdx = 0;
let currentTrackIdx = 0;
let currentVehicle: VehicleConfig = { ...DEFAULT_VEHICLE_CONFIG };
let currentCC: EngineClass = 150;
let gpRaceIdx = 0;
let gpPointsMap = new Map<string, number>();
let gpPrevRanks = new Map<string, number>();

let introTimer = 0;
let countdownTimer = COUNTDOWN_DURATION;
let lastCountdownDigit = 4;
let accelTooEarly = false;
let goBannerTimer = 0;
let goBannerSub = '';
let goBannerColor = '#22c55e';
let menuOrbitAngle = 0;
let postRaceOrbitAngle = 0;
let celebrateHopTimer = 0;
let sceneryTime = 0;

// Audio edge-detection trackers for player events
let prevBoostTimer = 0;
let prevSpinout = 0;
let prevEmpFlash = 0;
let prevRoulette = 0;
let prevCharges = 0;
let prevLap = 1;
let prevGliding = false;

function animateTrackLandmarks(dt: number): void {
  sceneryTime += dt;
  for (const tex of builtTrack.boostTextures) {
    tex.offset.y -= dt * 1.8;
  }
  for (const sp of builtTrack.spinners) {
    sp.obj.rotation[sp.axis] += sp.speed * dt;
  }
  for (const bob of builtTrack.bobbers) {
    bob.obj.position.y = bob.baseY + Math.sin(sceneryTime * 1.4 + bob.phase) * bob.amp;
  }
}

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
  showcaseGroup.visible = false;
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

  refereeDrone = new RefereeDrone();
  worldGroup.add(refereeDrone.root);

  const playerChar = CHARACTERS[charIdx];
  const roster: CharacterDef[] = isTT
    ? [playerChar]
    : [playerChar, ...CHARACTERS.filter((_, i) => i !== charIdx)];

  const cpuBodyStyles = ['kart', 'bike', 'quad'] as const;
  const cpuWheelStyles = ['standard', 'slick', 'monster'] as const;

  roster.forEach((char, idx) => {
    const isPlayer = idx === 0;
    const physics = new KartPhysics(trackMath, char.stats, char.perkId);
    const cfg: VehicleConfig = isPlayer
      ? currentVehicle
      : {
          bodyStyle: cpuBodyStyles[idx % cpuBodyStyles.length],
          wheelStyle: cpuWheelStyles[idx % cpuWheelStyles.length],
          gliderColor: char.palette.primary,
        };
    const mesh = new KartMesh(char.palette, cfg, char.id);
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
    itemSystem.giveItem(playerRacer.id, 'triple_nitro');
  }

  for (let i = 0; i < raceManager.racers.length; i++) {
    kartMeshes[i].sync(raceManager.racers[i].physics.state, FIXED_DT);
  }

  hud.setTrack(trackMath);
  hud.setVisible(true);
  menus.show('none');

  appState = 'INTRO';
  introTimer = INTRO_DURATION;
  countdownTimer = COUNTDOWN_DURATION;
  lastCountdownDigit = 4;
  accelTooEarly = false;
  goBannerTimer = 0;
  goBannerSub = '';
  postRaceOrbitAngle = 0;
  celebrateHopTimer = 0.6;
  prevBoostTimer = 0;
  prevSpinout = 0;
  prevEmpFlash = 0;
  prevRoulette = 0;
  prevCharges = isTT ? 3 : 0;
  prevLap = 1;
  prevGliding = false;
}

function finishRace(): void {
  appState = 'POST_RACE';
  sound.playFinish(playerRacer.rank);
  refereeDrone.showSign('FINISH!', '#16a34a');

  if (currentMode === 'timetrial') {
    const time = playerRacer.finishTime;
    const isRecord = saveBestTime(TRACKS[currentTrackIdx].id, time);
    const best = getBestTime(TRACKS[currentTrackIdx].id);
    menus.showTimeTrialFinish(TRACKS[currentTrackIdx].name, time, best, isRecord);
    return;
  }

  if (currentMode === 'single') {
    const standings: StandingRow[] = raceManager.racers.map((r) => {
      const pts = GP_POINTS[Math.min(GP_POINTS.length - 1, Math.max(0, r.rank - 1))];
      return {
        character: r.character,
        isPlayer: r.isPlayer,
        lastRank: r.rank,
        lastPoints: pts,
        totalPoints: pts,
        prevRank: r.rank,
        finishTime: r.finishTime,
      };
    });
    menus.showGpResults(standings, 0, false, true);
    return;
  }

  const standings: StandingRow[] = raceManager.racers.map((r) => {
    const pts = GP_POINTS[Math.min(GP_POINTS.length - 1, Math.max(0, r.rank - 1))];
    const total = (gpPointsMap.get(r.id) ?? 0) + pts;
    gpPointsMap.set(r.id, total);
    const prevRank = gpPrevRanks.get(r.id) ?? r.rank;
    return {
      character: r.character,
      isPlayer: r.isPlayer,
      lastRank: r.rank,
      lastPoints: pts,
      totalPoints: total,
      prevRank,
      finishTime: r.finishTime,
    };
  });

  const sortedNew = [...standings].sort((a, b) => b.totalPoints - a.totalPoints || a.lastRank - b.lastRank);
  sortedNew.forEach((row, idx) => gpPrevRanks.set(row.character.id, idx + 1));

  const isFinal = gpRaceIdx >= TRACKS.length - 1;
  menus.showGpResults(standings, gpRaceIdx, isFinal, false);
}

function handleMenuAction(action: NonNullable<ReturnType<Menus['update']>>): void {
  if (action.type === 'start_race') {
    gpRaceIdx = 0;
    gpPointsMap.clear();
    gpPrevRanks.clear();
    if (action.vehicle) currentVehicle = { ...action.vehicle };
    if (action.engineClass) currentCC = action.engineClass;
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
    showcaseGroup.visible = false;
    hud.setVisible(false);
    menus.show('main');
  }
}

let accumulator = 0;
let lastTime = performance.now();

function stepFixed(dt: number): void {
  const input = inputManager.poll();
  if (input.menuConfirm || input.accelerate > 0.2 || input.driftPressed) {
    sound.unlock();
  }

  const isPostRaceDrawer = appState === 'POST_RACE' && menus.screen === 'gp_standings';
  const isMenuBlocking =
    appState === 'MENU' ||
    appState === 'PAUSED' ||
    (appState === 'POST_RACE' && menus.screen !== 'none' && !isPostRaceDrawer);

  if (isMenuBlocking) {
    sound.updateContinuous(dt, null, false, false, false, false);
    if (input.menuUp || input.menuDown || input.menuLeft || input.menuRight) sound.playMenuClick(false);
    if (input.menuConfirm) sound.playMenuClick(true);

    const action = menus.update(input);
    if (action) {
      handleMenuAction(action);
      return;
    }

    animateTrackLandmarks(dt);

    if (menus.screen === 'character' || menus.screen === 'podium') {
      showcaseGroup.visible = true;
      const isPodium = menus.screen === 'podium';
      if (showcaseKart) showcaseKart.root.visible = !isPodium;
      trophyMesh.visible = isPodium;
      showcaseTurntable.rotation.y += dt * (isPodium ? 1.15 : 0.78);
      // Offset camera target right so 3D showcase sits centered in the left half with zero overlap!
      sceneManager.camera.fov = 45;
      sceneManager.camera.updateProjectionMatrix();
      sceneManager.camera.position.set(1.9, SHOWCASE_Y + (isPodium ? 2.55 : 2.15), 7.8);
      sceneManager.camera.lookAt(1.85, SHOWCASE_Y + (isPodium ? 1.65 : 0.95), 0);
    } else {
      showcaseGroup.visible = false;
      if (appState === 'MENU') {
        menuOrbitAngle += dt * 0.14;
        sceneManager.camera.fov = 62;
        sceneManager.camera.updateProjectionMatrix();
        sceneManager.camera.position.set(
          175 + Math.cos(menuOrbitAngle) * 260,
          72,
          25 + Math.sin(menuOrbitAngle) * 260,
        );
        sceneManager.camera.lookAt(175, 16, 25);
      }
    }
    return;
  }

  if (isPostRaceDrawer) {
    if (input.menuUp || input.menuDown) sound.playMenuClick(false);
    if (input.menuConfirm) sound.playMenuClick(true);
    const action = menus.update(input);
    if (action) {
      handleMenuAction(action);
      return;
    }
  }

  if (input.restartPressed && appState !== 'POST_RACE') {
    loadRace(currentMode, currentCharIdx, currentTrackIdx);
    return;
  }

  if (input.pausePressed && appState === 'RACING') {
    appState = 'PAUSED';
    menus.show('pause');
    sound.playMenuClick(false);
    return;
  }

  // 3-second cinematic track intro flyover (skippable with A)
  if (appState === 'INTRO') {
    introTimer -= dt;
    const progress = 1 - Math.max(0, introTimer / INTRO_DURATION);
    const tCam = (0.04 + progress * 0.36) % 1;
    const tLook = (tCam + 0.07) % 1;
    const sCam = trackMath.getSampleAtT(tCam);
    const sLook = trackMath.getSampleAtT(tLook);
    const sideOffset = Math.sin(progress * Math.PI) * 14;

    sceneManager.camera.position.set(
      sCam.position.x + sCam.right.x * sideOffset,
      sCam.position.y + 14 - progress * 5,
      sCam.position.z + sCam.right.z * sideOffset,
    );
    sceneManager.camera.lookAt(sLook.position.x, sLook.position.y + 2, sLook.position.z);
    animateTrackLandmarks(dt);

    hud.update(
      playerRacer,
      raceManager,
      itemSystem,
      trackMath,
      input,
      TRACKS[currentTrackIdx].name,
      `${currentCC}cc · ${Math.round(trackMath.totalLength)}m · Premi A per saltare`,
      '#38bdf8',
      true,
    );

    if (introTimer <= 0 || input.menuConfirm || input.driftPressed) {
      appState = 'COUNTDOWN';
      sceneManager.resetCamera();
      sound.playMenuClick(false);
    }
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
      bannerSub = accelTooEarly ? 'Troppo presto!' : digit === 1 ? 'Accelera ORA!' : `${TRACKS[currentTrackIdx].name} · ${currentCC}cc`;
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
  const ccMult = currentCC === 100 ? 0.86 : currentCC === 200 ? 1.22 : 1.0;
  const allStates = allPhysics.map((p) => p.state);

  for (let i = 0; i < raceManager.racers.length; i++) {
    const r = raceManager.racers[i];
    if (r.isPlayer && !r.finished) {
      if (input.driftPressed && r.physics.state.hopY <= 0.001 && r.physics.state.speed > 8 && canMove) {
        sound.playHop();
      }
      r.physics.step(dt, input, trackMath, canMove, ccMult);
    } else {
      const ai = r.isPlayer ? celebrateAI : (aiControllers.get(r.id) ?? celebrateAI);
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
      if (r.isPlayer && r.finished) {
        celebrateHopTimer -= dt;
        if (celebrateHopTimer <= 0 && r.physics.state.hopY <= 0.001) {
          aiIn.driftPressed = true;
          celebrateHopTimer = 1.65;
        }
      }
      r.physics.step(dt, aiIn, trackMath, canMove, (r.finished ? 0.82 : rubberBandMult) * ccMult);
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
  if (pst.spinoutTimer > prevSpinout + 0.1) sound.playHit();
  if (itemSystem.empFlashTimer > prevEmpFlash + 0.1) sound.playEmp();
  if (pSlot) {
    if (prevRoulette > 0 && pSlot.rouletteTimer <= 0 && pSlot.heldItem) sound.playItemReady();
    if (pSlot.charges < prevCharges) sound.playItemThrow();
    prevRoulette = pSlot.rouletteTimer;
    prevCharges = pSlot.charges;
  }
  if (playerRacer.lap > prevLap) {
    const isFinalLap = playerRacer.lap === raceManager.totalLaps;
    refereeDrone.showSign(`${playerRacer.lap}/${raceManager.totalLaps}`, isFinalLap ? '#eab308' : '#0284c7');
    if (isFinalLap) sound.playFinalLap();
    else sound.playCountdown(true);
    prevLap = playerRacer.lap;
  }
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

  const countdownDigit = appState === 'COUNTDOWN' ? Math.ceil(countdownTimer) : goBannerTimer > 0 ? 0 : -1;
  refereeDrone.update(dt, pst, countdownDigit, appState === 'POST_RACE');

  sceneManager.updateEffects(pst, dt);

  if (isPostRaceDrawer) {
    postRaceOrbitAngle += dt * 0.72;
    const radius = 6.2;
    const camX = pst.position.x + Math.sin(postRaceOrbitAngle) * radius;
    const camZ = pst.position.z + Math.cos(postRaceOrbitAngle) * radius;
    sceneManager.camera.position.set(camX, pst.position.y + 2.55, camZ);
    const rightX = Math.cos(postRaceOrbitAngle) * 1.55;
    const rightZ = -Math.sin(postRaceOrbitAngle) * 1.55;
    sceneManager.camera.lookAt(pst.position.x + rightX, pst.position.y + 1.05, pst.position.z + rightZ);
  } else {
    sceneManager.updateCamera(pst, input.lookBack, dt);
  }

  animateTrackLandmarks(dt);

  hud.update(
    playerRacer,
    raceManager,
    itemSystem,
    trackMath,
    input,
    bannerText,
    bannerSub,
    bannerColor,
    true,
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
