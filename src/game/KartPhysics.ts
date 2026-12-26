import * as THREE from 'three';
import type { InputState } from '../input/InputManager';
import { TrackMath, type SurfaceType } from './TrackMath';

export type BoostKind = 'none' | 'mini1' | 'mini2' | 'mini3' | 'rocket' | 'pad';

export interface KartStats {
  vel: number; // 1..5
  acc: number; // 1..5
  man: number; // 1..5
  pes: number; // 1..5
  mtb: number; // 1..5
}

export interface KartState {
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  maxSpeed: number;
  steerVisual: number;
  hopY: number;
  hopVelY: number;
  driftDir: -1 | 0 | 1;
  driftCharge: number;
  driftLevel: 0 | 1 | 2 | 3;
  visualYawOffset: number;
  boostTimer: number;
  boostMult: number;
  boostKind: BoostKind;
  surface: SurfaceType;
  sampleIndex: number;
  lastValidSampleIndex: number;
  respawnTimer: number;
  invulnerableTimer: number;
  stallTimer: number;
  cameraShake: number;
  coins: number;
  stats: KartStats;
}

const BASE_MAX_SPEED = 44; // m/s (~158 km/h visual)
const BASE_ACCEL = 32;
const BRAKE_DECEL = 48;
const COAST_DECEL = 16;
const REVERSE_MAX = -13;
const OFFROAD_SPEED_MULT = 0.55;
const HOP_IMPULSE = 6.2;
const GRAVITY = 26;

const DRIFT_THRESHOLDS = [0.8, 1.8, 3.2] as const;
const MINI_TURBO_DURATION = [0.6, 1.2, 2.0] as const;
const MINI_TURBO_MULT = [1.22, 1.30, 1.38] as const;

export class KartPhysics {
  public readonly state: KartState;
  private boostPadCooldown = 0;

  constructor(trackMath: TrackMath, stats: KartStats = { vel: 3, acc: 3, man: 3, pes: 3, mtb: 3 }) {
    const start = trackMath.getStartTransform();
    this.state = {
      position: start.position.clone(),
      yaw: start.yaw,
      speed: 0,
      maxSpeed: BASE_MAX_SPEED,
      steerVisual: 0,
      hopY: 0,
      hopVelY: 0,
      driftDir: 0,
      driftCharge: 0,
      driftLevel: 0,
      visualYawOffset: 0,
      boostTimer: 0,
      boostMult: 1,
      boostKind: 'none',
      surface: 'asphalt',
      sampleIndex: 0,
      lastValidSampleIndex: 0,
      respawnTimer: 0,
      invulnerableTimer: 0,
      stallTimer: 0,
      cameraShake: 0,
      coins: 0,
      stats,
    };
  }

  public resetToStart(trackMath: TrackMath): void {
    const start = trackMath.getStartTransform();
    const s = this.state;
    s.position.copy(start.position);
    s.yaw = start.yaw;
    s.speed = 0;
    s.steerVisual = 0;
    s.hopY = 0;
    s.hopVelY = 0;
    s.driftDir = 0;
    s.driftCharge = 0;
    s.driftLevel = 0;
    s.visualYawOffset = 0;
    s.boostTimer = 0;
    s.boostMult = 1;
    s.boostKind = 'none';
    s.surface = 'asphalt';
    s.sampleIndex = 0;
    s.lastValidSampleIndex = 0;
    s.respawnTimer = 0;
    s.invulnerableTimer = 0;
    s.stallTimer = 0;
    s.cameraShake = 0;
    this.boostPadCooldown = 0;
  }

  public applyBoost(duration: number, mult: number, kind: BoostKind): void {
    const s = this.state;
    if (mult >= s.boostMult || s.boostTimer <= 0) {
      s.boostMult = mult;
      s.boostKind = kind;
    }
    s.boostTimer = Math.max(s.boostTimer, duration);
    s.speed = Math.max(s.speed, BASE_MAX_SPEED * Math.min(mult, 1.18));
  }

  public applyStall(duration = 1.0): void {
    this.state.stallTimer = duration;
    this.state.speed = 0;
  }

  public step(dt: number, input: InputState, trackMath: TrackMath, canMove: boolean): void {
    const s = this.state;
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
        s.yaw = Math.atan2(-cp.tangent.x, -cp.tangent.z);
        s.hopY = 0;
        s.hopVelY = 0;
        s.driftDir = 0;
        s.driftCharge = 0;
        s.driftLevel = 0;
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

    // Boost timer decay
    if (s.boostTimer > 0) {
      s.boostTimer = Math.max(0, s.boostTimer - dt);
      if (s.boostTimer === 0) {
        s.boostMult = 1;
        s.boostKind = 'none';
      }
    }

    const hasBoost = s.boostTimer > 0;
    const coinMult = 1 + Math.min(10, s.coins) * 0.01;
    const statVelMult = 0.94 + (s.stats.vel - 1) * 0.03;
    const surfaceMult = s.surface === 'offroad' && !hasBoost ? OFFROAD_SPEED_MULT : 1.0;
    const targetMaxSpeed = BASE_MAX_SPEED * statVelMult * coinMult * surfaceMult * s.boostMult;
    s.maxSpeed = targetMaxSpeed;

    // Longitudinal acceleration / braking
    const accelRate = BASE_ACCEL * (0.9 + (s.stats.acc - 1) * 0.05) * (hasBoost ? 1.6 : 1);
    if (hasBoost) {
      s.speed = Math.min(targetMaxSpeed, s.speed + accelRate * 1.4 * dt);
    } else if (input.accelerate > 0.05) {
      const desired = targetMaxSpeed * input.accelerate;
      if (s.speed < desired) {
        s.speed = Math.min(desired, s.speed + accelRate * dt);
      } else {
        // Softly decay when entering off-road or boost ends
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

    // Hop & Drift logic
    this.updateHopAndDrift(dt, input);

    // Steering & yaw update
    const speedFactor = THREE.MathUtils.clamp(Math.abs(s.speed) / 14, 0, 1);
    const reverseSign = s.speed >= -0.1 ? 1 : -1;
    const manMult = 0.92 + (s.stats.man - 1) * 0.05;

    if (s.driftDir !== 0) {
      // Locked drift arc with inward/outward modulation
      const inward = input.steer * s.driftDir; // +1 into turn, -1 counter-steer
      const driftTurnRate = 1.62 * manMult * (1.0 + 0.52 * inward);
      s.yaw -= s.driftDir * driftTurnRate * speedFactor * dt;
      s.visualYawOffset = THREE.MathUtils.lerp(s.visualYawOffset, -s.driftDir * 0.28, dt * 10);
    } else {
      const normalTurnRate = 2.05 * manMult;
      s.yaw -= input.steer * normalTurnRate * speedFactor * reverseSign * dt;
      s.visualYawOffset = THREE.MathUtils.lerp(s.visualYawOffset, 0, dt * 10);
    }
    s.steerVisual = THREE.MathUtils.lerp(s.steerVisual, input.steer, dt * 12);

    // Advance world position
    const fwdX = -Math.sin(s.yaw);
    const fwdZ = -Math.cos(s.yaw);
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

    // Smooth guardrail sliding (never get stuck)
    if (q.guardrailHit !== 0) {
      const clampedOffset = q.guardrailHit * (q.guardrailLimit - 0.4);
      const corrected = q.sample.position.clone().addScaledVector(q.sample.right, clampedOffset);
      s.position.x = corrected.x;
      s.position.z = corrected.z;

      const tangentYaw = Math.atan2(-q.sample.tangent.x, -q.sample.tangent.z);
      const angleDiff = Math.atan2(Math.sin(tangentYaw - s.yaw), Math.cos(tangentYaw - s.yaw));
      s.yaw += angleDiff * Math.min(1, dt * 8);
      s.speed *= 0.94;
      s.cameraShake = Math.max(s.cameraShake, 0.22);
    }

    // Out-of-bounds respawn trigger
    if (q.surface === 'out_of_bounds') {
      s.respawnTimer = 1.2;
      s.driftDir = 0;
      s.driftCharge = 0;
      s.driftLevel = 0;
      return;
    }

    // Vertical positioning (road height + hop)
    s.position.y = q.groundY + s.hopY;
  }

  private updateHopAndDrift(dt: number, input: InputState): void {
    const s = this.state;

    // Trigger hop on drift press
    if (input.driftPressed && s.hopY <= 0.001 && s.speed > 10) {
      s.hopVelY = HOP_IMPULSE;
    }

    // Hop vertical integration
    if (s.hopY > 0 || s.hopVelY > 0) {
      s.hopY += s.hopVelY * dt;
      s.hopVelY -= GRAVITY * dt;
      if (s.hopY <= 0) {
        s.hopY = 0;
        s.hopVelY = 0;
        // Enter drift upon landing if holding drift + steering
        if (input.driftHeld && Math.abs(input.steer) > 0.18 && s.speed > 14) {
          s.driftDir = input.steer > 0 ? 1 : -1;
          s.driftCharge = 0;
          s.driftLevel = 0;
        }
      }
    }

    // Maintain or release drift
    if (s.driftDir !== 0) {
      if (!input.driftHeld || s.speed < 12) {
        if (s.driftLevel > 0) {
          const idx = s.driftLevel - 1;
          const mtbBonus = 0.92 + (s.stats.mtb - 1) * 0.04;
          const kinds: BoostKind[] = ['mini1', 'mini2', 'mini3'];
          this.applyBoost(MINI_TURBO_DURATION[idx] * mtbBonus, MINI_TURBO_MULT[idx], kinds[idx]);
        }
        s.driftDir = 0;
        s.driftCharge = 0;
        s.driftLevel = 0;
      } else {
        // Charge faster when steering into the turn
        const inward = input.steer * s.driftDir;
        const chargeRate = 1.0 + 0.35 * Math.max(0, inward) - 0.25 * Math.max(0, -inward);
        s.driftCharge += dt * chargeRate;

        if (s.driftCharge >= DRIFT_THRESHOLDS[2]) s.driftLevel = 3;
        else if (s.driftCharge >= DRIFT_THRESHOLDS[1]) s.driftLevel = 2;
        else if (s.driftCharge >= DRIFT_THRESHOLDS[0]) s.driftLevel = 1;
        else s.driftLevel = 0;
      }
    }
  }
}
