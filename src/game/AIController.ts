import * as THREE from 'three';
import type { InputState } from '../input/InputManager';
import type { KartState } from './KartPhysics';
import type { TrackMath } from './TrackMath';

const NEUTRAL_INPUT: InputState = {
  steer: 0,
  pitch: 0,
  accelerate: 0,
  brake: 0,
  driftHeld: false,
  driftPressed: false,
  itemHeld: false,
  itemPressed: false,
  itemReleased: false,
  itemDir: 0,
  lookBack: false,
  pausePressed: false,
  restartPressed: false,
  menuUp: false,
  menuDown: false,
  menuLeft: false,
  menuRight: false,
  menuConfirm: false,
  menuBack: false,
  source: 'keyboard',
  gamepadConnected: false,
  gamepadName: '',
};

export interface CoinTarget {
  position: THREE.Vector3;
  active: boolean;
}

export interface HazardTarget {
  position: THREE.Vector3;
}

export class AIController {
  private preferredLane: number;
  private targetLane: number;
  private laneTimer: number;
  private skillFactor: number;
  private wasDrifting = false;

  constructor(slotIndex: number) {
    // Spread CPUs slightly across lanes and give subtle skill variation
    this.preferredLane = ((slotIndex % 3) - 1) * 3.2;
    this.targetLane = this.preferredLane;
    this.laneTimer = 1.5 + slotIndex * 0.7;
    this.skillFactor = 0.94 + (slotIndex % 4) * 0.025; // 0.94..1.015
  }

  public computeInput(
    dt: number,
    self: KartState,
    allKarts: KartState[],
    trackMath: TrackMath,
    coins: CoinTarget[],
    playerProgressMeters: number,
    selfProgressMeters: number,
    hazards: HazardTarget[] = [],
  ): { input: InputState; rubberBandMult: number } {
    this.laneTimer -= dt;
    if (this.laneTimer <= 0) {
      this.laneTimer = 1.8 + Math.random() * 2.2;
      this.targetLane = this.preferredLane + (Math.random() - 0.5) * 4.5;
    }

    // Look ahead proportional to speed
    const lookAheadSteps = Math.round(7 + (Math.max(0, self.speed) / 44) * 11);
    const n = trackMath.sampleCount;
    const aheadIdx = (self.sampleIndex + lookAheadSteps) % n;
    const aheadSample = trackMath.samples[aheadIdx];
    const maxLane = Math.max(2, aheadSample.width * 0.5 - 2.3);

    // Check if another kart is directly ahead to overtake
    let lane = THREE.MathUtils.clamp(this.targetLane, -maxLane, maxLane);
    for (let i = 0; i < allKarts.length; i++) {
      const other = allKarts[i];
      if (other === self || other.respawnTimer > 0) continue;
      const dx = other.position.x - self.position.x;
      const dz = other.position.z - self.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 196 && distSq > 4) {
        const fwdX = -Math.sin(self.yaw);
        const fwdZ = -Math.cos(self.yaw);
        const forwardDot = dx * fwdX + dz * fwdZ;
        if (forwardDot > 2) {
          const rightDot = dx * -fwdZ + dz * fwdX;
          lane = THREE.MathUtils.clamp(lane + (rightDot >= 0 ? -3.4 : 3.4), -maxLane, maxLane);
          break;
        }
      }
    }

    // Avoid visible Slick Oil hazards ahead
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      const dx = h.position.x - self.position.x;
      const dz = h.position.z - self.position.z;
      if (dx * dx + dz * dz < 225) {
        const fwdX = -Math.sin(self.yaw);
        const fwdZ = -Math.cos(self.yaw);
        if (dx * fwdX + dz * fwdZ > 1.5) {
          const rightDot = dx * -fwdZ + dz * fwdX;
          lane = THREE.MathUtils.clamp(lane + (rightDot >= 0 ? -4.2 : 4.2), -maxLane, maxLane);
          break;
        }
      }
    }

    // Subtle steering bias toward nearby active coins
    if (self.coins < 10) {
      for (let i = 0; i < coins.length; i++) {
        const c = coins[i];
        if (!c.active) continue;
        const dx = c.position.x - aheadSample.position.x;
        const dz = c.position.z - aheadSample.position.z;
        if (dx * dx + dz * dz < 64) {
          const lat = dx * aheadSample.right.x + dz * aheadSample.right.z;
          lane = THREE.MathUtils.lerp(lane, THREE.MathUtils.clamp(lat, -maxLane, maxLane), 0.35);
          break;
        }
      }
    }

    const targetPos = aheadSample.position.clone().addScaledVector(aheadSample.right, lane);
    const toTargetX = targetPos.x - self.position.x;
    const toTargetZ = targetPos.z - self.position.z;
    const desiredYaw = Math.atan2(-toTargetX, -toTargetZ);
    const yawErr = Math.atan2(Math.sin(desiredYaw - self.yaw), Math.cos(desiredYaw - self.yaw));

    // Positive steer = turn right (decreases yaw), negative steer = turn left (increases yaw)
    const steer = THREE.MathUtils.clamp(-yawErr * 2.4, -1, 1);

    // Drift on sharper corners when going fast
    const wantDrift = Math.abs(yawErr) > 0.34 && self.speed > 26 && self.surface === 'asphalt';
    const driftPressed = wantDrift && !this.wasDrifting;
    this.wasDrifting = wantDrift;

    // Gentle rubber-banding: +8% max if >120m behind player, -5% max if >120m ahead
    const deltaMeters = playerProgressMeters - selfProgressMeters;
    let rubberBandMult = this.skillFactor;
    if (deltaMeters > 120) {
      const t = Math.min(1, (deltaMeters - 120) / 140);
      rubberBandMult = Math.min(1.08, this.skillFactor + t * 0.08);
    } else if (deltaMeters < -120) {
      const t = Math.min(1, (-deltaMeters - 120) / 140);
      rubberBandMult = Math.max(0.95, this.skillFactor - t * 0.05);
    }

    return {
      input: {
        ...NEUTRAL_INPUT,
        steer,
        accelerate: 1,
        brake: Math.abs(yawErr) > 1.2 ? 0.4 : 0,
        driftHeld: wantDrift,
        driftPressed,
      },
      rubberBandMult,
    };
  }
}
