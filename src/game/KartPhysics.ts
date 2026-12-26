import * as THREE from 'three';
import type { CharacterPerkId } from '../data/characters';
import type { InputState } from '../input/InputManager';
import { TrackMath, type SurfaceType } from './TrackMath';

export type BoostKind =
  | 'none'
  | 'mini1'
  | 'mini2'
  | 'mini3'
  | 'rocket'
  | 'pad'
  | 'slipstream'
  | 'nitro'
  | 'trick';

export interface KartStats {
  vel: number; // 1..5
  acc: number; // 1..5
  man: number; // 1..5
  pes: number; // 1..5
  mtb: number; // 1..5
}

export interface KartState {
  position: THREE.Vector3;
  yaw: number; // Chassis heading (nose direction)
  moveYaw: number; // True velocity / travel direction (separated during Hop & Drift)
  speed: number;
  maxSpeed: number;
  steerVisual: number;
  hopY: number;
  hopVelY: number;
  landingSquash: number; // 0..1 spring compression on landing
  airborneFromRamp: boolean;
  gliding: boolean;
  gliderBonusTimer: number; // timed bonus acquired from Item Boxes: jumping opens glider!
  gliderPitch: number; // visual & flight pitch angle while gliding
  trickWindowTimer: number;
  trickPerformed: boolean;
  trickSpin: number;
  trickRingTimer: number; // radial rainbow ring duration on Trick Boost
  trickJustTriggered: boolean;
  driftDir: -1 | 0 | 1;
  driftCharge: number; // MK8D units (0..480+)
  driftLevel: 0 | 1 | 2 | 3;
  driftLevelJustUp: 0 | 1 | 2 | 3; // set for 1 frame on tier upgrade for spark burst
  driftGraceTimer: number; // allows steering slightly after hop press to lock drift
  driftSlipTimer: number; // Stage 2 slip-in timer on drift entry
  postDriftTimer: number; // Stage 4 smooth grip recovery after releasing drift
  visualYawOffset: number; // Angle difference between body heading and moveYaw
  roadPitch: number;
  roadRoll: number;
  boostTimer: number;
  boostMult: number;
  boostKind: BoostKind;
  slipstreamTimer: number;
  slipstreamProgress: number; // 0..1
  surface: SurfaceType;
  sampleIndex: number;
  lastValidSampleIndex: number;
  respawnTimer: number;
  invulnerableTimer: number;
  stallTimer: number;
  spinoutTimer: number;
  starTimer: number;
  empTimer: number;
  cameraShake: number;
  coins: number;
  stats: KartStats;
  perkId: CharacterPerkId;
}

const BASE_MAX_SPEED = 44; // m/s (~158 km/h visual)
const BASE_ACCEL = 32;
const BRAKE_DECEL = 48;
const COAST_DECEL = 16;
const REVERSE_MAX = -13;
const OFFROAD_SPEED_MULT = 0.55;
// Crisp Mario Kart 8 Deluxe hop (~0.22s airtime)
const HOP_IMPULSE = 5.0;
const GRAVITY = 44;
const RAMP_GRAVITY = 28;

// Lowered responsive Mini-Turbo thresholds (even a tiny drift gives a proportional boost!)
const MIN_MICRO_DRIFT_CHARGE = 25; // ~0.12s minimum for a small proportional boost
const DRIFT_THRESHOLDS = [75, 240, 480] as const; // Blu (~0.25s), Arancio (~0.8s), Viola (~1.6s)
const MINI_TURBO_DURATION = [0.65, 1.35, 2.20] as const;
const MINI_TURBO_MULT = [1.24, 1.32, 1.40] as const;

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export class KartPhysics {
  public readonly state: KartState;
  private boostPadCooldown = 0;

  constructor(
    trackMath: TrackMath,
    stats: KartStats = { vel: 3, acc: 3, man: 3, pes: 3, mtb: 3 },
    perkId: CharacterPerkId = 'sparkStart',
  ) {
    const start = trackMath.getStartTransform();
    this.state = {
      position: start.position.clone(),
      yaw: start.yaw,
      moveYaw: start.yaw,
      speed: 0,
      maxSpeed: BASE_MAX_SPEED,
      steerVisual: 0,
      hopY: 0,
      hopVelY: 0,
      landingSquash: 0,
      airborneFromRamp: false,
      gliding: false,
      gliderBonusTimer: 0,
      gliderPitch: 0,
      trickWindowTimer: 0,
      trickPerformed: false,
      trickSpin: 0,
      trickRingTimer: 0,
      trickJustTriggered: false,
      driftDir: 0,
      driftCharge: 0,
      driftLevel: 0,
      driftLevelJustUp: 0,
      driftGraceTimer: 0,
      driftSlipTimer: 0,
      postDriftTimer: 0,
      visualYawOffset: 0,
      roadPitch: 0,
      roadRoll: 0,
      boostTimer: 0,
      boostMult: 1,
      boostKind: 'none',
      slipstreamTimer: 0,
      slipstreamProgress: 0,
      surface: 'asphalt',
      sampleIndex: 0,
      lastValidSampleIndex: 0,
      respawnTimer: 0,
      invulnerableTimer: 0,
      stallTimer: 0,
      spinoutTimer: 0,
      starTimer: 0,
      empTimer: 0,
      cameraShake: 0,
      coins: 0,
      stats,
      perkId,
    };
  }

  public resetToStart(trackMath: TrackMath): void {
    this.resetToGrid(trackMath, 0);
  }

  public resetToGrid(trackMath: TrackMath, gridSlot: number): void {
    const n = trackMath.sampleCount;
    const row = Math.floor(gridSlot / 2);
    const col = gridSlot % 2 === 0 ? -1 : 1;
    const backSamples = Math.round(((3.5 + row * 6.5) / trackMath.totalLength) * n);
    const sampleIdx = ((n - backSamples) % n + n) % n;
    const sample = trackMath.samples[sampleIdx];
    const lateral = col * 3.1;

    const s = this.state;
    s.position.copy(sample.position).addScaledVector(sample.right, lateral);
    s.position.y += 0.05;
    const startYaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);
    s.yaw = startYaw;
    s.moveYaw = startYaw;
    s.speed = 0;
    s.steerVisual = 0;
    s.hopY = 0;
    s.hopVelY = 0;
    s.landingSquash = 0;
    s.airborneFromRamp = false;
    s.gliding = false;
    s.gliderBonusTimer = 0;
    s.gliderPitch = 0;
    s.trickWindowTimer = 0;
    s.trickPerformed = false;
    s.trickSpin = 0;
    s.trickRingTimer = 0;
    s.trickJustTriggered = false;
    s.driftDir = 0;
    s.driftCharge = 0;
    s.driftLevel = 0;
    s.driftLevelJustUp = 0;
    s.driftGraceTimer = 0;
    s.driftSlipTimer = 0;
    s.postDriftTimer = 0;
    s.visualYawOffset = 0;
    s.roadPitch = 0;
    s.roadRoll = 0;
    s.boostTimer = 0;
    s.boostMult = 1;
    s.boostKind = 'none';
    s.slipstreamTimer = 0;
    s.slipstreamProgress = 0;
    s.surface = 'asphalt';
    s.sampleIndex = sampleIdx;
    s.lastValidSampleIndex = sampleIdx;
    s.respawnTimer = 0;
    s.invulnerableTimer = 0;
    s.stallTimer = 0;
    s.spinoutTimer = 0;
    s.starTimer = 0;
    s.empTimer = 0;
    s.cameraShake = 0;
    s.coins = 0;
    this.boostPadCooldown = 0;
  }

  public applyBoost(duration: number, mult: number, kind: BoostKind): void {
    const s = this.state;
    const sparkBonus =
      s.perkId === 'sparkStart' && (kind === 'rocket' || kind === 'pad') ? 1.15 : 1.0;
    const finalDur = duration * sparkBonus;
    if (mult >= s.boostMult || s.boostTimer <= 0) {
      s.boostMult = mult;
      s.boostKind = kind;
    }
    s.boostTimer = Math.max(s.boostTimer, finalDur);
    // Instant Mario Kart boost surge on release
    s.speed = Math.max(s.speed, BASE_MAX_SPEED * Math.min(mult, 1.32));
  }

  public loseCoins(): void {
    const loss = this.state.perkId === 'heavyArmor' ? 1 : 2;
    this.state.coins = Math.max(0, this.state.coins - loss);
  }

  public applyStall(duration = 1.0): void {
    this.state.stallTimer = duration;
    this.state.speed = 0;
  }

  public applyGliderBonus(duration = 10.0): void {
    this.state.gliderBonusTimer = Math.max(this.state.gliderBonusTimer, duration);
  }

  public applyHit(duration = 1.2): boolean {
    const s = this.state;
    // Completely immune while gliding in the air!
    if (s.gliding || s.starTimer > 0 || s.invulnerableTimer > 0 || s.respawnTimer > 0) return false;
    const effDur = s.perkId === 'heavyArmor' ? duration * 0.7 : duration;
    s.spinoutTimer = Math.max(s.spinoutTimer, effDur);
    s.invulnerableTimer = effDur + 0.6;
    s.driftDir = 0;
    s.driftCharge = 0;
    s.driftLevel = 0;
    s.boostTimer = 0;
    s.boostMult = 1;
    s.boostKind = 'none';
    s.speed *= 0.35;
    s.cameraShake = Math.max(s.cameraShake, 0.55);
    this.loseCoins();
    return true;
  }

  public applyStar(duration = 7.0): void {
    const s = this.state;
    s.starTimer = Math.max(s.starTimer, duration);
    s.spinoutTimer = 0;
    s.empTimer = 0;
    s.stallTimer = 0;
  }

  public applyEmp(duration = 4.5): boolean {
    const s = this.state;
    if (s.gliding || s.starTimer > 0 || s.respawnTimer > 0) return false;
    const effDur = s.perkId === 'heavyArmor' ? duration * 0.7 : duration;
    s.empTimer = Math.max(s.empTimer, effDur);
    s.spinoutTimer = Math.max(s.spinoutTimer, 0.5);
    s.cameraShake = Math.max(s.cameraShake, 0.45);
    this.loseCoins();
    return true;
  }

  public step(
    dt: number,
    input: InputState,
    trackMath: TrackMath,
    canMove: boolean,
    speedScale = 1.0,
  ): void {
    const s = this.state;
    s.driftLevelJustUp = 0;
    s.trickJustTriggered = false;
    s.trickRingTimer = Math.max(0, s.trickRingTimer - dt);
    if (s.gliderBonusTimer > 0) {
      s.gliderBonusTimer = Math.max(0, s.gliderBonusTimer - dt);
      if (s.gliderBonusTimer === 0 && s.gliding) {
        s.gliding = false;
        s.gliderPitch = 0;
      }
    }
    s.landingSquash = Math.max(0, s.landingSquash - dt * 5.5);
    s.driftSlipTimer = Math.max(0, s.driftSlipTimer - dt);
    s.postDriftTimer = Math.max(0, s.postDriftTimer - dt);
    s.cameraShake = Math.max(0, s.cameraShake - dt * 3.5);
    if (s.invulnerableTimer > 0) s.invulnerableTimer = Math.max(0, s.invulnerableTimer - dt);
    if (this.boostPadCooldown > 0) this.boostPadCooldown = Math.max(0, this.boostPadCooldown - dt);

    // Handle active respawn sequence (~1.2s)
    if (s.respawnTimer > 0) {
      s.respawnTimer -= dt;
      s.speed = 0;
      if (s.respawnTimer <= 0) {
        const cp = trackMath.samples[s.lastValidSampleIndex];
        s.position.copy(cp.position);
        s.position.y += 0.1;
        const cpYaw = Math.atan2(-cp.tangent.x, -cp.tangent.z);
        s.yaw = cpYaw;
        s.moveYaw = cpYaw;
        s.hopY = 0;
        s.hopVelY = 0;
        s.driftDir = 0;
        s.driftCharge = 0;
        s.driftLevel = 0;
        s.driftSlipTimer = 0;
        s.postDriftTimer = 0;
        s.visualYawOffset = 0;
        s.slipstreamTimer = 0;
        s.slipstreamProgress = 0;
        s.invulnerableTimer = 1.5;
        s.sampleIndex = s.lastValidSampleIndex;
      }
      return;
    }

    if (!canMove) {
      s.steerVisual = THREE.MathUtils.lerp(s.steerVisual, input.steer, dt * 10);
      return;
    }

    // Engine stall (e.g. failed Rocket Start)
    if (s.stallTimer > 0) {
      s.stallTimer = Math.max(0, s.stallTimer - dt);
      s.speed = THREE.MathUtils.lerp(s.speed, 0, dt * 6);
      s.cameraShake = Math.max(s.cameraShake, 0.25);
      return;
    }

    // Item status timers
    if (s.starTimer > 0) s.starTimer = Math.max(0, s.starTimer - dt);
    if (s.empTimer > 0) s.empTimer = Math.max(0, s.empTimer - dt);
    if (s.spinoutTimer > 0) {
      s.spinoutTimer = Math.max(0, s.spinoutTimer - dt);
      s.speed = THREE.MathUtils.lerp(s.speed, 6, dt * 5);
      const fwdX = -Math.sin(s.moveYaw);
      const fwdZ = -Math.cos(s.moveYaw);
      s.position.x += fwdX * s.speed * dt;
      s.position.z += fwdZ * s.speed * dt;
      const q = trackMath.querySurface(s.position, s.sampleIndex);
      s.sampleIndex = q.sampleIndex;
      s.position.y = q.groundY;
      return;
    }

    // Boost timer decay
    if (s.boostTimer > 0) {
      s.boostTimer = Math.max(0, s.boostTimer - dt);
      if (s.boostTimer === 0) {
        s.boostMult = 1;
        s.boostKind = 'none';
      }
    }

    const hasBoost = s.boostTimer > 0 || s.starTimer > 0;
    const starMult = s.starTimer > 0 ? 1.2 : 1.0;
    const empMult = s.empTimer > 0 ? 0.65 : 1.0;
    const coinMult = 1 + Math.min(10, s.coins) * 0.01;
    const statVelMult = 0.94 + (s.stats.vel - 1) * 0.03;
    const offroadCap = s.perkId === 'trailGrip' ? 0.70 : OFFROAD_SPEED_MULT;
    const surfaceMult = s.surface === 'offroad' && !hasBoost ? offroadCap : 1.0;
    const targetMaxSpeed =
      BASE_MAX_SPEED * statVelMult * coinMult * surfaceMult * s.boostMult * starMult * empMult * speedScale;
    s.maxSpeed = targetMaxSpeed;

    // Longitudinal acceleration / braking (Momentum perk boosts low-speed recovery)
    const momentumBonus = s.perkId === 'momentum' && s.speed < 22 ? 1.35 : 1.0;
    const accelRate = BASE_ACCEL * (0.9 + (s.stats.acc - 1) * 0.05) * momentumBonus * (hasBoost ? 1.6 : 1);
    if (hasBoost) {
      s.speed = Math.min(targetMaxSpeed, s.speed + accelRate * 1.4 * dt);
    } else if (input.accelerate > 0.05) {
      const desired = targetMaxSpeed * input.accelerate;
      if (s.speed < desired) {
        s.speed = Math.min(desired, s.speed + accelRate * dt);
      } else {
        s.speed = Math.max(desired, s.speed - COAST_DECEL * 1.6 * dt);
      }
    } else if (input.brake > 0.05) {
      if (s.speed > 0.5) {
        s.speed = Math.max(0, s.speed - BRAKE_DECEL * input.brake * dt);
      } else {
        s.speed = Math.max(REVERSE_MAX * input.brake, s.speed - accelRate * 0.7 * dt);
      }
    } else {
      if (Math.abs(s.speed) < 0.4) {
        s.speed = 0;
      } else {
        s.speed -= Math.sign(s.speed) * COAST_DECEL * dt;
      }
    }

    // Hop & Drift state machine (Stages 1-4)
    this.updateHopAndDrift(dt, input);

    // 2-Vector Mario Kart 8 Deluxe Steering (moveYaw vs body yaw)
    const speedFactor = THREE.MathUtils.clamp(Math.abs(s.speed) / 14, 0, 1);
    const reverseSign = s.speed >= -0.1 ? 1 : -1;
    const manMult = 0.92 + (s.stats.man - 1) * 0.05;

    if (s.driftDir !== 0) {
      // Stage 2 (Slip-In) & Stage 3 (Active Drift: Understeer <-> Oversteer)
      const inward = input.steer * s.driftDir; // -1 understeer (wide) .. +1 oversteer (tight)
      const baseDriftTurn = 0.84 * manMult;
      const turnMult = inward < 0 ? 1.0 + 0.92 * inward : 1.0 + 0.75 * inward; // 0.08x .. 1.0x .. 1.75x
      const slipInFactor = s.driftSlipTimer > 0 ? 0.55 : 1.0; // Initial lateral slide on landing
      const brakeTighten = input.brake > 0.15 ? 1.18 : 1.0;
      if (input.brake > 0.15 && input.accelerate > 0.05) {
        s.speed = Math.max(16, s.speed - 14 * input.brake * dt);
      }
      const driftTurnRate = baseDriftTurn * turnMult * slipInFactor * brakeTighten;
      s.moveYaw -= s.driftDir * driftTurnRate * speedFactor * dt;

      // Chassis nose leads moveYaw: straighter in understeer (0.10 rad), rear kicks out in oversteer (0.50 rad)
      const targetSlip = -s.driftDir * (0.30 + 0.20 * inward);
      s.visualYawOffset = THREE.MathUtils.lerp(s.visualYawOffset, targetSlip, dt * 10);
      s.yaw = s.moveYaw + s.visualYawOffset;
    } else if (s.hopY > 0.02 && !s.airborneFromRamp) {
      // Stage 1 (Hop): keep travel inertia (moveYaw) while chassis pre-rotates slightly (Alignment/Counter Hop)
      s.yaw -= input.steer * 1.4 * manMult * speedFactor * dt;
      s.moveYaw += wrapAngle(s.yaw - s.moveYaw) * Math.min(1, dt * 3.5);
      s.visualYawOffset = wrapAngle(s.yaw - s.moveYaw);
    } else {
      // Stage 0 (Normal) & Stage 4 (Post-Drift smooth grip recovery)
      const normalTurnRate = 1.92 * manMult;
      s.yaw -= input.steer * normalTurnRate * speedFactor * reverseSign * dt;
      const grip = s.postDriftTimer > 0 ? 6.5 : 16.0;
      s.moveYaw += wrapAngle(s.yaw - s.moveYaw) * Math.min(1, dt * grip);
      s.visualYawOffset = wrapAngle(s.yaw - s.moveYaw);
    }
    s.steerVisual = THREE.MathUtils.lerp(s.steerVisual, input.steer, dt * 12);

    // Advance world position along true travel direction (moveYaw)
    const fwdX = -Math.sin(s.moveYaw);
    const fwdZ = -Math.cos(s.moveYaw);
    s.position.x += fwdX * s.speed * dt;
    s.position.z += fwdZ * s.speed * dt;

    // Query track surface, guardrails, boost pads & respawn
    const q = trackMath.querySurface(s.position, s.sampleIndex);
    s.sampleIndex = q.sampleIndex;
    s.surface = q.surface;

    if (q.surface === 'asphalt') {
      s.lastValidSampleIndex = q.sampleIndex;
    }

    if (q.surface === 'offroad' && Math.abs(s.speed) > 6 && !hasBoost) {
      s.cameraShake = Math.max(s.cameraShake, 0.16);
    }

    // Boost Pad trigger
    if (q.isOnBoostPad && this.boostPadCooldown <= 0) {
      this.applyBoost(0.8, 1.28, 'pad');
      this.boostPadCooldown = 0.5;
    }

    // Trick Ramp takeoff (opens glider automatically if Glider Bonus is active!)
    if (q.rampLaunchVelY > 0 && s.hopY <= 0.08 && s.speed > 12) {
      s.hopVelY = q.rampLaunchVelY;
      s.airborneFromRamp = true;
      s.gliding = s.gliderBonusTimer > 0;
      s.gliderPitch = 0;
      s.trickWindowTimer = 0.45;
      s.trickPerformed = input.driftHeld || input.driftPressed;
      s.trickSpin = 0;
      if (s.trickPerformed) {
        s.trickRingTimer = 0.55;
        s.trickJustTriggered = true;
      }
    }

    // Fixed track obstacles (e.g. Canyon boulders)
    for (let i = 0; i < trackMath.obstacles.length; i++) {
      const obs = trackMath.obstacles[i];
      const dx = s.position.x - obs.position.x;
      const dz = s.position.z - obs.position.z;
      const minD = obs.radius + 1.05;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.001) {
        const dist = Math.sqrt(distSq);
        const push = minD - dist;
        s.position.x += (dx / dist) * push;
        s.position.z += (dz / dist) * push;
        s.speed *= 0.68;
        s.cameraShake = Math.max(s.cameraShake, 0.35);
      }
    }

    // Smooth guardrail sliding (never get stuck)
    if (q.guardrailHit !== 0) {
      const clampedOffset = q.guardrailHit * (q.guardrailLimit - 0.4);
      const corrected = q.sample.position.clone().addScaledVector(q.sample.right, clampedOffset);
      s.position.x = corrected.x;
      s.position.z = corrected.z;

      const tangentYaw = Math.atan2(-q.sample.tangent.x, -q.sample.tangent.z);
      const angleDiff = wrapAngle(tangentYaw - s.moveYaw);
      s.moveYaw += angleDiff * Math.min(1, dt * 8);
      s.yaw = s.moveYaw + s.visualYawOffset;
      s.speed *= 0.94;
      s.cameraShake = Math.max(s.cameraShake, 0.22);
    }

    // Out-of-bounds respawn trigger
    if (q.surface === 'out_of_bounds') {
      this.loseCoins();
      s.respawnTimer = 1.2;
      s.driftDir = 0;
      s.driftCharge = 0;
      s.driftLevel = 0;
      return;
    }

    // Vertical positioning (road height + hop) & smooth terrain pitch/banking
    s.position.y = q.groundY + s.hopY;
    const alignDot = fwdX * q.sample.tangent.x + fwdZ * q.sample.tangent.z;
    const targetPitch = s.hopY > 0.05 ? 0 : Math.asin(THREE.MathUtils.clamp(q.sample.tangent.y * alignDot, -0.45, 0.45));
    const targetRoll = s.hopY > 0.05 ? 0 : -q.sample.banking * alignDot;
    s.roadPitch = THREE.MathUtils.lerp(s.roadPitch, targetPitch, dt * 10);
    s.roadRoll = THREE.MathUtils.lerp(s.roadRoll, targetRoll, dt * 10);
  }

  public updateSlipstream(dt: number, allKarts: KartPhysics[]): void {
    const s = this.state;
    if (s.respawnTimer > 0 || s.stallTimer > 0 || s.speed < 22 || s.boostTimer > 0) {
      s.slipstreamTimer = Math.max(0, s.slipstreamTimer - dt * 2.5);
      s.slipstreamProgress = 0;
      return;
    }

    const fwdX = -Math.sin(s.yaw);
    const fwdZ = -Math.cos(s.yaw);
    let inDraft = false;

    for (let i = 0; i < allKarts.length; i++) {
      const other = allKarts[i].state;
      if (other === s || other.respawnTimer > 0) continue;
      const dx = other.position.x - s.position.x;
      const dz = other.position.z - s.position.z;
      const distSq = dx * dx + dz * dz;
      // Within 12m ahead in a narrow cone (cos(18deg) ~= 0.95)
      if (distSq > 4 && distSq < 144) {
        const dist = Math.sqrt(distSq);
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        if (dot > 0.94) {
          inDraft = true;
          break;
        }
      }
    }

    const neededTime = s.perkId === 'aeroHunter' ? 1.0 : 1.5;
    if (inDraft) {
      s.slipstreamTimer += dt;
      s.slipstreamProgress = Math.min(1, s.slipstreamTimer / neededTime);
      if (s.slipstreamTimer >= neededTime) {
        s.slipstreamTimer = 0;
        s.slipstreamProgress = 0;
        this.applyBoost(1.5, 1.25, 'slipstream');
      }
    } else {
      s.slipstreamTimer = Math.max(0, s.slipstreamTimer - dt * 1.8);
      s.slipstreamProgress = Math.min(1, s.slipstreamTimer / neededTime);
    }
  }

  public static resolveKartCollisions(karts: KartPhysics[]): void {
    const minDist = 2.05;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < karts.length; i++) {
      const a = karts[i].state;
      if (a.respawnTimer > 0) continue;
      for (let j = i + 1; j < karts.length; j++) {
        const b = karts[j].state;
        if (b.respawnTimer > 0) continue;

        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDistSq && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          // Heavier kart pushes lighter kart more
          const weightA = a.stats.pes;
          const weightB = b.stats.pes;
          const totalW = weightA + weightB;
          const pushA = overlap * (weightB / totalW);
          const pushB = overlap * (weightA / totalW);

          a.position.x -= nx * pushA;
          a.position.z -= nz * pushA;
          b.position.x += nx * pushB;
          b.position.z += nz * pushB;

          a.cameraShake = Math.max(a.cameraShake, 0.14);
          b.cameraShake = Math.max(b.cameraShake, 0.14);

          if (a.starTimer > 0 && b.starTimer <= 0) {
            karts[j].applyHit(1.2);
          } else if (b.starTimer > 0 && a.starTimer <= 0) {
            karts[i].applyHit(1.2);
          }
        }
      }
    }
  }

  private updateHopAndDrift(dt: number, input: InputState): void {
    const s = this.state;

    if (s.trickWindowTimer > 0) {
      s.trickWindowTimer = Math.max(0, s.trickWindowTimer - dt);
      if (input.driftPressed && s.airborneFromRamp && !s.trickPerformed) {
        s.trickPerformed = true;
        s.trickRingTimer = 0.55;
        s.trickJustTriggered = true;
      }
    }

    // Crisp Mario Kart hop on pressing A / RB / Space (opens Glider if Glider Bonus is active!)
    if (input.driftPressed && s.hopY <= 0.001 && s.speed > 8) {
      if (s.gliderBonusTimer > 0) {
        s.hopVelY = 12.2;
        s.gliding = true;
        s.gliderPitch = 0;
        s.driftDir = 0;
        s.driftCharge = 0;
        s.driftLevel = 0;
      } else {
        s.hopVelY = HOP_IMPULSE;
        s.driftGraceTimer = 0.30;
      }
    }

    if (s.driftGraceTimer > 0) {
      s.driftGraceTimer = Math.max(0, s.driftGraceTimer - dt);
    }

    if (s.hopY > 0 || s.hopVelY > 0) {
      s.hopY += s.hopVelY * dt;
      if (s.gliding) {
        // Glider mode: stick up (pitch < 0) dives faster; stick down (pitch > 0) pulls up & extends glide
        const glideGrav = 6.2 - input.pitch * 3.2; // 3.0 (pull up) .. 9.4 (dive)
        s.hopVelY -= glideGrav * dt;
        s.hopVelY = THREE.MathUtils.clamp(s.hopVelY, -10.5, 14.5);
        s.gliderPitch = THREE.MathUtils.lerp(s.gliderPitch, input.pitch * 0.32, dt * 8);
      } else {
        const grav = s.airborneFromRamp ? RAMP_GRAVITY : GRAVITY;
        s.hopVelY -= grav * dt;
      }
      if (s.airborneFromRamp && s.trickPerformed) {
        s.trickSpin = Math.min(Math.PI * 2, s.trickSpin + dt * 11.5);
      }
      if (s.hopY <= 0) {
        s.hopY = 0;
        s.hopVelY = 0;
        s.landingSquash = s.gliding || s.airborneFromRamp ? 1.0 : 0.65;
        if (s.airborneFromRamp && s.trickPerformed) {
          this.applyBoost(0.7, 1.28, 'trick');
        }
        s.airborneFromRamp = false;
        s.gliding = false;
        s.gliderPitch = 0;
        s.trickWindowTimer = 0;
        s.trickPerformed = false;
        s.trickSpin = 0;

        if (input.driftHeld && Math.abs(input.steer) > 0.12 && s.speed > 10) {
          s.driftDir = input.steer > 0 ? 1 : -1;
          s.driftCharge = 0;
          s.driftLevel = 0;
          s.driftGraceTimer = 0;
          s.driftSlipTimer = 0.18;
        }
      }
    } else if (s.driftDir === 0 && s.driftGraceTimer > 0 && input.driftHeld && Math.abs(input.steer) > 0.14 && s.speed > 10) {
      s.driftDir = input.steer > 0 ? 1 : -1;
      s.driftCharge = 0;
      s.driftLevel = 0;
      s.driftGraceTimer = 0;
      s.driftSlipTimer = 0.18;
    }

    if (s.driftDir !== 0) {
      if (!input.driftHeld || s.speed < 10) {
        // Stage 4: Smooth post-drift grip recovery + commensurate Mini-Turbo
        s.postDriftTimer = 0.24;
        const mtbBonus = 0.90 + (s.stats.mtb - 1) * 0.05;
        if (s.driftLevel > 0) {
          const idx = s.driftLevel - 1;
          const kinds: BoostKind[] = ['mini1', 'mini2', 'mini3'];
          this.applyBoost(MINI_TURBO_DURATION[idx] * mtbBonus, MINI_TURBO_MULT[idx], kinds[idx]);
        } else if (s.driftCharge >= MIN_MICRO_DRIFT_CHARGE) {
          const frac = THREE.MathUtils.clamp(
            (s.driftCharge - MIN_MICRO_DRIFT_CHARGE) / (DRIFT_THRESHOLDS[0] - MIN_MICRO_DRIFT_CHARGE),
            0,
            1,
          );
          const dur = (0.28 + frac * 0.30) * mtbBonus;
          const mult = 1.14 + frac * 0.08;
          this.applyBoost(dur, mult, 'mini1');
        }
        s.driftDir = 0;
        s.driftCharge = 0;
        s.driftLevel = 0;
      } else {
        // Charge scales smoothly from wide/understeer (150/s) up to tight oversteer (320/s)
        const inward = input.steer * s.driftDir;
        const baseUnitsPerSec = inward >= 0.3 ? 320 : inward >= -0.2 ? 210 : 150;
        const mtbChargeMult = 0.90 + (s.stats.mtb - 1) * 0.05;
        const quickDriftMult = s.perkId === 'quickDrift' ? 1.15 : 1.0;
        s.driftCharge += dt * baseUnitsPerSec * mtbChargeMult * quickDriftMult;

        const prevLevel = s.driftLevel;
        if (s.driftCharge >= DRIFT_THRESHOLDS[2]) s.driftLevel = 3;
        else if (s.driftCharge >= DRIFT_THRESHOLDS[1]) s.driftLevel = 2;
        else if (s.driftCharge >= DRIFT_THRESHOLDS[0]) s.driftLevel = 1;
        else s.driftLevel = 0;

        if (s.driftLevel > prevLevel) {
          s.driftLevelJustUp = s.driftLevel;
        }
      }
    }
  }
}
