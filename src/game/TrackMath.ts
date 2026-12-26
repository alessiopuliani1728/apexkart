import * as THREE from 'three';
import type { BoostPadDef, TrackDefinition } from '../data/tracks';

export type SurfaceType = 'asphalt' | 'offroad' | 'out_of_bounds';

export interface TrackSample {
  index: number;
  t: number;
  arcLength: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  width: number;
  banking: number;
  guardrailLeft: boolean;
  guardrailRight: boolean;
}

export interface SurfaceQuery {
  sampleIndex: number;
  sample: TrackSample;
  surface: SurfaceType;
  lateralOffset: number;
  roadHalfWidth: number;
  groundY: number;
  guardrailHit: -1 | 0 | 1; // -1 left wall, +1 right wall
  guardrailLimit: number;
  isOnBoostPad: boolean;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const GUARDRAIL_OFFSET_FROM_ROAD = 6.5;

export class TrackMath {
  public readonly def: TrackDefinition;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly samples: TrackSample[] = [];
  public readonly totalLength: number;
  public readonly sampleCount: number;

  constructor(def: TrackDefinition, sampleCount = 360) {
    this.def = def;
    this.sampleCount = sampleCount;

    const pts = def.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.totalLength = this.curve.getLength();

    const cpCount = def.controlPoints.length;
    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const position = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();

      // Interpolate width, banking, and guardrail flags from control points
      const fIdx = t * cpCount;
      const i0 = Math.floor(fIdx) % cpCount;
      const i1 = (i0 + 1) % cpCount;
      const alpha = fIdx - Math.floor(fIdx);
      const cp0 = def.controlPoints[i0];
      const cp1 = def.controlPoints[i1];

      const width = THREE.MathUtils.lerp(cp0.width, cp1.width, alpha);
      const banking = THREE.MathUtils.lerp(cp0.banking, cp1.banking, alpha);
      const guardrailLeft = alpha < 0.5 ? cp0.guardrailLeft : cp1.guardrailLeft;
      const guardrailRight = alpha < 0.5 ? cp0.guardrailRight : cp1.guardrailRight;

      // Stable road frame with banking
      const flatRight = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
      const up = new THREE.Vector3().crossVectors(flatRight, tangent).normalize();
      if (Math.abs(banking) > 0.0001) {
        flatRight.applyAxisAngle(tangent, banking).normalize();
        up.applyAxisAngle(tangent, banking).normalize();
      }

      this.samples.push({
        index: i,
        t,
        arcLength: t * this.totalLength,
        position,
        tangent,
        right: flatRight,
        up,
        width,
        banking,
        guardrailLeft,
        guardrailRight,
      });
    }
  }

  public getSampleAtT(t: number): TrackSample {
    const wrapped = ((t % 1) + 1) % 1;
    const idx = Math.floor(wrapped * this.sampleCount) % this.sampleCount;
    return this.samples[idx];
  }

  public getStartTransform(): { position: THREE.Vector3; yaw: number } {
    const s = this.samples[0];
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    return {
      position: s.position.clone().add(new THREE.Vector3(0, 0.05, 0)),
      yaw,
    };
  }

  public querySurface(worldPos: THREE.Vector3, hintIndex?: number): SurfaceQuery {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined) {
      const window = 24;
      for (let d = -window; d <= window; d++) {
        const idx = ((hintIndex + d) % this.sampleCount + this.sampleCount) % this.sampleCount;
        const p = this.samples[idx].position;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = idx;
        }
      }
    }

    // Fallback global search if hint was too far (e.g. shortcut cut or teleport)
    if (hintIndex === undefined || bestDistSq > 900) {
      bestDistSq = Infinity;
      for (let i = 0; i < this.sampleCount; i++) {
        const p = this.samples[i].position;
        const dx = worldPos.x - p.x;
        const dz = worldPos.z - p.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
    }

    const sample = this.samples[bestIdx];
    const delta = new THREE.Vector3().subVectors(worldPos, sample.position);
    const lateralOffset = delta.dot(sample.right);
    const absLat = Math.abs(lateralOffset);
    const roadHalfWidth = sample.width * 0.5;
    const curbHalfWidth = roadHalfWidth + 1.1;

    // Ground height follows banked road smoothly, flattening slightly off-road
    const clampedLat = THREE.MathUtils.clamp(lateralOffset, -roadHalfWidth, roadHalfWidth);
    const groundY = sample.position.y + clampedLat * Math.sin(sample.banking);

    let guardrailHit: -1 | 0 | 1 = 0;
    const guardrailLimit = roadHalfWidth + GUARDRAIL_OFFSET_FROM_ROAD;

    if (lateralOffset < -guardrailLimit && sample.guardrailLeft) {
      guardrailHit = -1;
    } else if (lateralOffset > guardrailLimit && sample.guardrailRight) {
      guardrailHit = 1;
    }

    let surface: SurfaceType = 'asphalt';
    if (absLat > roadHalfWidth + this.def.offroadMargin) {
      surface = 'out_of_bounds';
    } else if (absLat > curbHalfWidth) {
      surface = 'offroad';
    }

    const isOnBoostPad = this.checkBoostPads(sample.t, lateralOffset);

    return {
      sampleIndex: bestIdx,
      sample,
      surface,
      lateralOffset,
      roadHalfWidth,
      groundY,
      guardrailHit,
      guardrailLimit,
      isOnBoostPad,
    };
  }

  private checkBoostPads(t: number, lateralOffset: number): boolean {
    const pads: BoostPadDef[] = this.def.boostPads;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      let dt = Math.abs(t - pad.t);
      if (dt > 0.5) dt = 1 - dt;
      const alongDist = dt * this.totalLength;
      if (alongDist <= pad.length * 0.5 && Math.abs(lateralOffset - pad.lateralOffset) <= pad.width * 0.55) {
        return true;
      }
    }
    return false;
  }
}
