import * as THREE from 'three';
import type { RacerEntry } from './RaceManager';
import type { TrackMath } from './TrackMath';

interface ConveyorStrip {
  tStart: number;
  tEnd: number;
  lateral: number;
  halfWidth: number;
  isSpeedUp: boolean; // green = speed up, red = slow down
  tex: THREE.CanvasTexture;
}

interface RollingBoulder {
  mesh: THREE.Mesh;
  t: number;
  tStart: number;
  tEnd: number;
  lateral: number;
  speedT: number;
  radius: number;
}

interface TrafficVehicle {
  mesh: THREE.Group;
  t: number;
  lateral: number;
  speedT: number;
}

interface ChevronSign {
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

function createBeltTexture(isGreen: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isGreen ? '#064e3b' : '#450a0a';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = isGreen ? '#34d399' : '#f87171';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 55; y <= 215; y += 80) {
    ctx.beginPath();
    if (isGreen) {
      ctx.moveTo(22, y + 26);
      ctx.lineTo(64, y - 16);
      ctx.lineTo(106, y + 26);
    } else {
      ctx.moveTo(22, y - 16);
      ctx.lineTo(64, y + 26);
      ctx.lineTo(106, y - 16);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createArrowSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 24);
  ctx.lineTo(92, 64);
  ctx.lineTo(36, 104);
  ctx.stroke();
  return new THREE.CanvasTexture(canvas);
}

export class DynamicObstacles {
  public readonly group = new THREE.Group();
  private readonly belts: ConveyorStrip[] = [];
  private readonly boulders: RollingBoulder[] = [];
  private readonly traffic: TrafficVehicle[] = [];
  private readonly chevrons: ChevronSign[] = [];
  private blinkTime = 0;

  constructor(trackMath: TrackMath) {
    const env = trackMath.def.environment;

    if (env === 'solar') {
      // Directional moving belt (green speed lane + red slow lane) + flashing curve chevrons
      this.addBelt(trackMath, 0.50, 0.56, -3.5, 2.8, true);
      this.addBelt(trackMath, 0.50, 0.56, 3.5, 2.8, false);
      this.addChevrons(trackMath, [0.18, 0.21, 0.78, 0.81], -1);
    } else if (env === 'canyon') {
      // Rolling boulders tumbling down the slope
      this.addRollingBoulder(trackMath, 0.30, 0.52, -3.5, 0.048, 2.1);
      this.addRollingBoulder(trackMath, 0.36, 0.55, 3.2, 0.056, 2.0);
      this.addChevrons(trackMath, [0.22, 0.65, 0.68], -1);
    } else if (env === 'neon') {
      // Cyberpunk lane traffic vehicles + neon curve chevrons
      this.addTrafficVehicle(trackMath, 0.12, -3.8, 0.022, 0x06b6d4);
      this.addTrafficVehicle(trackMath, 0.45, 3.6, 0.025, 0xec4899);
      this.addTrafficVehicle(trackMath, 0.78, -3.5, 0.020, 0xfacc15);
      this.addChevrons(trackMath, [0.28, 0.31, 0.72, 0.75], -1);
    } else if (env === 'skyway') {
      // Spaceway conveyor strips (green boost lane vs red slow lane) + spiral chevrons
      this.addBelt(trackMath, 0.28, 0.36, -3.2, 2.6, true);
      this.addBelt(trackMath, 0.28, 0.36, 3.2, 2.6, false);
      this.addChevrons(trackMath, [0.46, 0.49, 0.52], -1);
    }
  }

  private addBelt(tm: TrackMath, tStart: number, tEnd: number, lateral: number, halfWidth: number, isSpeedUp: boolean): void {
    const tex = createBeltTexture(isSpeedUp);
    const midT = (tStart + tEnd) * 0.5;
    const len = (tEnd - tStart) * tm.totalLength;
    const s = tm.getSampleAtT(midT);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(halfWidth * 2, len),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    const pos = s.position.clone().addScaledVector(s.right, lateral);
    pos.y += 0.13;
    mesh.position.copy(pos);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);
    this.belts.push({ tStart, tEnd, lateral, halfWidth, isSpeedUp, tex });
  }

  private addRollingBoulder(tm: TrackMath, tStart: number, tEnd: number, lateral: number, speedT: number, radius: number): void {
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius, 0),
      new THREE.MeshLambertMaterial({ color: 0x92400e, emissive: 0x451a03 }),
    );
    mesh.castShadow = true;
    const s = tm.getSampleAtT(tStart);
    mesh.position.copy(s.position).addScaledVector(s.right, lateral);
    mesh.position.y += radius;
    this.group.add(mesh);
    this.boulders.push({ mesh, t: tStart, tStart, tEnd, lateral, speedT, radius });
  }

  private addTrafficVehicle(tm: TrackMath, startT: number, lateral: number, speedT: number, accentHex: number): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.5, 4.6),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    body.position.y = 0.95;
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.25, 4.7),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    glow.position.y = 0.65;
    g.add(body, glow);
    const s = tm.getSampleAtT(startT);
    g.position.copy(s.position).addScaledVector(s.right, lateral);
    this.group.add(g);
    this.traffic.push({ mesh: g, t: startT, lateral, speedT });
  }

  private addChevrons(tm: TrackMath, tList: number[], side: -1 | 1): void {
    const tex = createArrowSignTexture();
    tList.forEach((t, idx) => {
      const s = tm.getSampleAtT(t);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 0.25), mat);
      const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 2.2));
      pos.y += 2.2;
      sign.position.copy(pos);
      sign.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z) + side * 0.4;
      this.group.add(sign);
      this.chevrons.push({ mat, phaseOffset: idx * 0.7 });
    });
  }

  public step(dt: number, racers: RacerEntry[], trackMath: TrackMath, isRacing: boolean): void {
    this.blinkTime += dt * 5.5;

    // Flash red curve chevron signs
    for (const c of this.chevrons) {
      const bright = Math.sin(this.blinkTime + c.phaseOffset) > 0;
      c.mat.color.setHex(bright ? 0xffffff : 0x552222);
    }

    // Animate conveyor belts
    for (const b of this.belts) {
      b.tex.offset.y += (b.isSpeedUp ? -1 : 1) * dt * 2.2;
    }

    // Update rolling boulders (Canyon Polvere)
    for (const b of this.boulders) {
      b.t += b.speedT * dt;
      if (b.t > b.tEnd) b.t = b.tStart;
      const s = trackMath.getSampleAtT(b.t);
      const pos = s.position.clone().addScaledVector(s.right, b.lateral);
      pos.y += b.radius * 0.95;
      b.mesh.position.copy(pos);
      b.mesh.rotation.x += dt * 5.5;
    }

    // Update lane traffic vehicles (Neon Docks)
    for (const v of this.traffic) {
      v.t = (v.t + v.speedT * dt) % 1;
      const s = trackMath.getSampleAtT(v.t);
      const pos = s.position.clone().addScaledVector(s.right, v.lateral);
      v.mesh.position.copy(pos);
      v.mesh.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    }

    if (!isRacing) return;

    // Racer interactions with dynamic obstacles
    for (const r of racers) {
      const st = r.physics.state;
      if (st.respawnTimer > 0) continue;

      // Belt speed-up / slow-down
      if (st.hopY < 0.25 && this.belts.length > 0) {
        const t = st.sampleIndex / trackMath.sampleCount;
        const sample = trackMath.samples[st.sampleIndex];
        const lat = (st.position.x - sample.position.x) * sample.right.x + (st.position.z - sample.position.z) * sample.right.z;
        for (const b of this.belts) {
          if (t >= b.tStart && t <= b.tEnd && Math.abs(lat - b.lateral) <= b.halfWidth) {
            if (b.isSpeedUp) {
              st.speed = Math.min(st.maxSpeed * 1.18, st.speed + 26 * dt);
            } else if (st.boostTimer <= 0 && st.starTimer <= 0) {
              st.speed = Math.max(12, st.speed - 28 * dt);
            }
          }
        }
      }

      // Rolling boulder hit
      for (const b of this.boulders) {
        const dx = st.position.x - b.mesh.position.x;
        const dz = st.position.z - b.mesh.position.z;
        const minD = b.radius + 1.05;
        if (dx * dx + dz * dz < minD * minD && st.hopY < 2.2) {
          r.physics.applyHit(1.1);
        }
      }

      // Traffic vehicle hit
      for (const v of this.traffic) {
        const dx = st.position.x - v.mesh.position.x;
        const dz = st.position.z - v.mesh.position.z;
        if (dx * dx + dz * dz < 6.8 && st.hopY < 1.8) {
          r.physics.applyHit(1.1);
        }
      }
    }
  }
}
