import * as THREE from 'three';
import type { CharacterDef } from '../data/characters';
import type { KartPhysics } from './KartPhysics';
import type { TrackMath } from './TrackMath';

export interface RacerEntry {
  id: string;
  character: CharacterDef;
  isPlayer: boolean;
  physics: KartPhysics;
  lap: number; // 1..totalLaps
  maxSectorReached: number; // 0..3 anti-cheat sector progression
  lastSampleIndex: number;
  totalProgress: number; // meters traveled along race
  rank: number; // 1..6
  finished: boolean;
  finishTime: number;
  wrongWay: boolean;
}

export interface WorldCoin {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  active: boolean;
  respawnTimer: number;
}

const TOTAL_LAPS = 3;
const COIN_RESPAWN_SEC = 8.0;

export class RaceManager {
  public readonly racers: RacerEntry[] = [];
  public readonly coins: WorldCoin[] = [];
  public readonly coinGroup = new THREE.Group();
  public readonly totalLaps = TOTAL_LAPS;
  public raceTime = 0;
  public finalLapBannerTimer = 0;

  private finishCounter = 0;
  private finalLapTriggered = false;

  constructor(trackMath: TrackMath) {
    this.buildCoins(trackMath);
  }

  public addRacer(character: CharacterDef, isPlayer: boolean, physics: KartPhysics): RacerEntry {
    const entry: RacerEntry = {
      id: character.id,
      character,
      isPlayer,
      physics,
      lap: 1,
      maxSectorReached: 0,
      lastSampleIndex: physics.state.sampleIndex,
      totalProgress: 0,
      rank: this.racers.length + 1,
      finished: false,
      finishTime: 0,
      wrongWay: false,
    };
    this.racers.push(entry);
    return entry;
  }

  public reset(trackMath: TrackMath): void {
    this.raceTime = 0;
    this.finishCounter = 0;
    this.finalLapTriggered = false;
    this.finalLapBannerTimer = 0;

    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      r.physics.resetToGrid(trackMath, i);
      r.lap = 1;
      r.maxSectorReached = 0;
      r.lastSampleIndex = r.physics.state.sampleIndex;
      r.totalProgress = -i * 3.5;
      r.rank = i + 1;
      r.finished = false;
      r.finishTime = 0;
      r.wrongWay = false;
    }

    for (const c of this.coins) {
      c.active = true;
      c.respawnTimer = 0;
      c.mesh.visible = true;
    }
  }

  private buildCoins(trackMath: TrackMath): void {
    const geo = new THREE.CylinderGeometry(0.65, 0.65, 0.18, 12);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x713f12 });

    // Place 7 lines of 4 Volt-Coins along key parts of the track
    const lines = [
      { startT: 0.08, lateral: -3.2, count: 4 },
      { startT: 0.20, lateral: 3.4, count: 4 },
      { startT: 0.36, lateral: -2.8, count: 4 },
      { startT: 0.50, lateral: 2.5, count: 4 },
      { startT: 0.68, lateral: -3.5, count: 4 },
      { startT: 0.80, lateral: 3.0, count: 4 },
      { startT: 0.90, lateral: 9.5, count: 3 }, // Grass shortcut reward coins!
    ];

    for (const line of lines) {
      for (let i = 0; i < line.count; i++) {
        const t = (line.startT + i * 0.011) % 1;
        const s = trackMath.getSampleAtT(t);
        const pos = s.position.clone().addScaledVector(s.right, line.lateral);
        pos.y += 0.95;

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.castShadow = true;
        this.coinGroup.add(mesh);

        this.coins.push({ mesh, position: pos, active: true, respawnTimer: 0 });
      }
    }
    // Place suspended aerial Volt-Coins in an arc after each Blue Glider Pad
    for (const ramp of trackMath.def.ramps) {
      if (!ramp.isGlider) continue;
      for (let i = 1; i <= 4; i++) {
        const t = (ramp.t + i * 0.014) % 1;
        const s = trackMath.getSampleAtT(t);
        const arcH = Math.sin((i / 5) * Math.PI) * 9.5 + 3.5;
        const pos = s.position.clone().addScaledVector(s.right, ramp.lateralOffset);
        pos.y += arcH;

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        this.coinGroup.add(mesh);
        this.coins.push({ mesh, position: pos, active: true, respawnTimer: 0 });
      }
    }
  }

  public step(dt: number, trackMath: TrackMath, isRacing: boolean): void {
    if (this.finalLapBannerTimer > 0) {
      this.finalLapBannerTimer = Math.max(0, this.finalLapBannerTimer - dt);
    }

    // Rotate & respawn coins
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      } else {
        c.mesh.rotation.y += dt * 3.2;
      }
    }

    if (!isRacing) return;
    this.raceTime += dt;

    const n = trackMath.sampleCount;

    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];
      const st = r.physics.state;

      // Coin pickup check (3D so aerial glider coins require flying through them!)
      for (let j = 0; j < this.coins.length; j++) {
        const c = this.coins[j];
        if (!c.active) continue;
        const dx = st.position.x - c.position.x;
        const dy = st.position.y + 0.8 - c.position.y;
        const dz = st.position.z - c.position.z;
        if (dx * dx + dy * dy + dz * dz < 6.5) {
          c.active = false;
          c.respawnTimer = COIN_RESPAWN_SEC;
          c.mesh.visible = false;
          if (st.coins < 10) st.coins += 1;
        }
      }

      // Ordered sector checkpoints (0..3) for anti-cheat lap counting
      const currIdx = st.sampleIndex;
      const normT = currIdx / n;
      const sector = Math.min(3, Math.floor(normT * 4));
      if (sector === r.maxSectorReached + 1) {
        r.maxSectorReached = sector;
      }

      // Detect finish-line crossing (wrapping from end of spline to start)
      if (r.lastSampleIndex > n * 0.85 && currIdx < n * 0.15 && r.maxSectorReached >= 3) {
        r.maxSectorReached = 0;
        if (!r.finished) {
          if (r.lap >= this.totalLaps) {
            r.finished = true;
            r.finishTime = this.raceTime;
            this.finishCounter += 1;
            r.rank = this.finishCounter;
          } else {
            r.lap += 1;
            if (r.isPlayer && r.lap === this.totalLaps && !this.finalLapTriggered) {
              this.finalLapTriggered = true;
              this.finalLapBannerTimer = 2.0;
            }
          }
        }
      }
      r.lastSampleIndex = currIdx;

      // Total progress in meters for ranking & rubber-banding
      // Handle starting grid slightly behind sample 0 (indices > 0.92 on lap 1 before sector 1)
      let effectiveT = normT;
      if (r.lap === 1 && r.maxSectorReached === 0 && normT > 0.8) {
        effectiveT = normT - 1;
      }
      r.totalProgress = (r.lap - 1 + effectiveT) * trackMath.totalLength;

      // Wrong-way detection
      const s = trackMath.samples[currIdx];
      const fwdX = -Math.sin(st.yaw);
      const fwdZ = -Math.cos(st.yaw);
      const align = fwdX * s.tangent.x + fwdZ * s.tangent.z;
      r.wrongWay = align < -0.35 && st.speed > 3 && !r.finished;
    }

    // Update live rankings (finished racers keep finish order; active racers sorted by progress)
    const active = this.racers.filter((r) => !r.finished).sort((a, b) => b.totalProgress - a.totalProgress);
    for (let i = 0; i < active.length; i++) {
      active[i].rank = this.finishCounter + i + 1;
    }
  }
}
