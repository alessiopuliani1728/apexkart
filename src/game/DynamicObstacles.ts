import * as THREE from 'three';
import type { RacerEntry } from './RaceManager';
import type { TrackMath } from './TrackMath';

interface ConveyorStrip {
  tStart: number;
  tEnd: number;
  lateral: number;
  halfWidth: number;
  isSpeedUp: boolean;
  tex: THREE.CanvasTexture;
}

interface RollingBoulder {
  wrap: THREE.Group;
  rock: THREE.Mesh;
  t: number;
  tStart: number;
  tEnd: number;
  baseLateral: number;
  weavePhase: number;
  speedT: number;
  radius: number;
}

interface TrafficVehicle {
  mesh: THREE.Group;
  t: number;
  lateral: number;
  speedT: number;
}

interface ChomperBot {
  root: THREE.Group;
  upperJaw: THREE.Mesh;
  lowerJaw: THREE.Mesh;
  basePos: THREE.Vector3;
  lungeDir: THREE.Vector3;
  phase: number;
  worldHitPos: THREE.Vector3;
}

interface EnergyPendulum {
  armPivot: THREE.Group;
  orbMesh: THREE.Mesh;
  shadowRing: THREE.Mesh;
  samplePos: THREE.Vector3;
  rightVec: THREE.Vector3;
  armLen: number;
  maxAngle: number;
  phase: number;
  worldOrbPos: THREE.Vector3;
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
  private readonly chompers: ChomperBot[] = [];
  private readonly pendulums: EnergyPendulum[] = [];
  private readonly chevrons: ChevronSign[] = [];
  private animTime = 0;

  constructor(trackMath: TrackMath) {
    const env = trackMath.def.environment;

    if (env === 'solar') {
      // Wide stadium directional belts (left green speed-up, right red slow-down, open center)
      this.addBelt(trackMath, 0.57, 0.62, -4.6, 2.5, true);
      this.addBelt(trackMath, 0.57, 0.62, 4.6, 2.5, false);
      // Curious MK-style Chomper Snap-Bots guarding off-road grass chicane cuts!
      this.addChomperBot(trackMath, 0.43, 1, 0);
      this.addChomperBot(trackMath, 0.79, -1, 1.8);
      this.addChevrons(trackMath, [0.13, 0.15, 0.66, 0.68], -1);
    } else if (env === 'canyon') {
      // Visible Mine Chute Arch + 2 Rolling Boulders with ground danger rings in the wide 24m gorge
      this.addBoulderChuteGate(trackMath, 0.375);
      this.addRollingBoulder(trackMath, 0.375, 0.535, -3.2, 0, 0.026, 2.15);
      this.addRollingBoulder(trackMath, 0.445, 0.535, 3.2, 2.2, 0.028, 2.1);
      this.addChevrons(trackMath, [0.18, 0.20, 0.70, 0.72], -1);
    } else if (env === 'neon') {
      // 4 Cyberpunk Hover-Trucks with headlights & taillights cruising cleanly in outer lanes
      this.addTrafficVehicle(trackMath, 0.10, -4.4, 0.014, 0x06b6d4);
      this.addTrafficVehicle(trackMath, 0.34, 4.4, 0.015, 0xec4899);
      this.addTrafficVehicle(trackMath, 0.60, -4.2, 0.013, 0xfacc15);
      this.addTrafficVehicle(trackMath, 0.82, 4.2, 0.015, 0x4ade80);
      this.addChevrons(trackMath, [0.15, 0.17, 0.50, 0.52], -1);
    } else if (env === 'skyway') {
      // Swinging Celestial Star-Pendulums + Wide Boulevard Speed/Slow Lanes
      this.addEnergyPendulum(trackMath, 0.33, 0);
      this.addEnergyPendulum(trackMath, 0.75, Math.PI * 0.75);
      this.addBelt(trackMath, 0.59, 0.64, -5.2, 2.8, true);
      this.addBelt(trackMath, 0.59, 0.64, 5.2, 2.8, false);
      this.addChevrons(trackMath, [0.36, 0.38, 0.40], -1);
    }
  }

  private addBelt(tm: TrackMath, tStart: number, tEnd: number, lateral: number, halfWidth: number, isSpeedUp: boolean): void {
    const tex = createBeltTexture(isSpeedUp);
    const midT = (tStart + tEnd) * 0.5;
    const len = (tEnd - tStart) * tm.totalLength;
    const s = tm.getSampleAtT(midT);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(halfWidth * 2, len),
      new THREE.MeshBasicMaterial({
        map: tex,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const pos = s.position.clone().addScaledVector(s.right, lateral);
    pos.y += 0.15 + lateral * Math.sin(s.banking);
    mesh.position.copy(pos);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);
    this.belts.push({ tStart, tEnd, lateral, halfWidth, isSpeedUp, tex });
  }

  private addChomperBot(tm: TrackMath, t: number, side: -1 | 1, phase: number): void {
    const s = tm.getSampleAtT(t);
    const basePos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 3.1));
    const lungeDir = s.right.clone().multiplyScalar(-side); // lunges slightly inward toward curb!

    const root = new THREE.Group();
    root.position.copy(basePos);

    // Green pipe pot + stalk
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 1.5, 12),
      new THREE.MeshLambertMaterial({ color: 0x16a34a }),
    );
    pipe.position.y = 0.75;
    const pipeRim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 0.38, 12),
      new THREE.MeshLambertMaterial({ color: 0x22c55e }),
    );
    pipeRim.position.y = 1.45;

    // Articulated red/white spotted chomping head!
    const headPivot = new THREE.Group();
    headPivot.position.y = 2.55;
    headPivot.lookAt(basePos.clone().add(lungeDir));

    const jawMat = new THREE.MeshLambertMaterial({ color: 0xe11d48 });
    const toothMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const upperJaw = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), jawMat);
    const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), jawMat);
    for (const sx of [-0.55, 0, 0.55]) {
      const toothU = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 4), toothMat);
      toothU.rotation.x = Math.PI;
      toothU.position.set(sx, -0.1, 1.12);
      upperJaw.add(toothU);
      const toothL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), toothMat);
      toothL.position.set(sx, 0.1, 1.05);
      lowerJaw.add(toothL);
    }
    headPivot.add(upperJaw, lowerJaw);
    root.add(pipe, pipeRim, headPivot);
    this.group.add(root);

    this.chompers.push({
      root,
      upperJaw,
      lowerJaw,
      basePos,
      lungeDir,
      phase,
      worldHitPos: basePos.clone(),
    });
  }

  private addBoulderChuteGate(tm: TrackMath, t: number): void {
    const s = tm.getSampleAtT(t);
    const gate = new THREE.Group();
    gate.position.copy(s.position);
    gate.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const hw = s.width * 0.5 + 1.5;
    for (const sx of [-hw, hw]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 1.4), woodMat);
      post.position.set(sx, 5.5, 0);
      gate.add(post);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 2, 1.6, 1.6), woodMat);
    cross.position.set(0, 10.5, 0);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(6, 1.8, 1.8), warnMat);
    sign.position.set(0, 10.5, 0);
    gate.add(cross, sign);
    this.group.add(gate);
  }

  private addRollingBoulder(
    tm: TrackMath,
    tStart: number,
    tEnd: number,
    baseLateral: number,
    weavePhase: number,
    speedT: number,
    radius: number,
  ): void {
    const wrap = new THREE.Group();
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius, 1),
      new THREE.MeshLambertMaterial({ color: 0x92400e, emissive: 0x3b1504 }),
    );
    rock.position.y = radius;
    rock.castShadow = true;

    const dangerRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.05, 0.16, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    dangerRing.rotation.x = Math.PI / 2;
    dangerRing.position.y = 0.16;

    wrap.add(rock, dangerRing);
    const s = tm.getSampleAtT(tStart);
    wrap.position.copy(s.position).addScaledVector(s.right, baseLateral);
    this.group.add(wrap);
    this.boulders.push({ wrap, rock, t: tStart, tStart, tEnd, baseLateral, weavePhase, speedT, radius });
  }

  private addTrafficVehicle(tm: TrackMath, startT: number, lateral: number, speedT: number, accentHex: number): void {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.55, 5.2), bodyMat);
    body.position.y = 1.05;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.85, 2.2),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
    );
    cabin.position.set(0, 2.0, -0.7);
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.24, 5.3),
      new THREE.MeshBasicMaterial({ color: accentHex }),
    );
    glow.position.y = 0.52;

    // Bright White Headlights (front -Z) & Red Brake Taillights (rear +Z)
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const sx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.14), headMat);
      hl.position.set(sx, 0.98, -2.62);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.26, 0.14), tailMat);
      tl.position.set(sx, 1.02, 2.62);
      g.add(hl, tl);
    }

    g.add(body, cabin, glow);
    const s = tm.getSampleAtT(startT);
    g.position.copy(s.position).addScaledVector(s.right, lateral);
    this.group.add(g);
    this.traffic.push({ mesh: g, t: startT, lateral, speedT });
  }

  private addEnergyPendulum(tm: TrackMath, t: number, phase: number): void {
    const s = tm.getSampleAtT(t);
    const frame = new THREE.Group();
    frame.position.copy(s.position);
    frame.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const hw = s.width * 0.5 + 1.8;
    const goldMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x854d0e });
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.85, 14, 8), goldMat);
    pL.position.set(-hw, 7, 0);
    const pR = pL.clone();
    pR.position.x = hw;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.6, 1.2, 1.2), goldMat);
    topBar.position.set(0, 14, 0);
    frame.add(pL, pR, topBar);

    const armLen = 12.2;
    const armPivot = new THREE.Group();
    armPivot.position.set(0, 14, 0);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, armLen, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    rod.position.y = -armLen * 0.5;
    const orbMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.85, 1),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    orbMesh.position.y = -armLen;
    armPivot.add(rod, orbMesh);
    frame.add(armPivot);
    this.group.add(frame);

    const shadowRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.16, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    shadowRing.rotation.x = Math.PI / 2;
    this.group.add(shadowRing);

    this.pendulums.push({
      armPivot,
      orbMesh,
      shadowRing,
      samplePos: s.position.clone(),
      rightVec: s.right.clone(),
      armLen,
      maxAngle: 0.56,
      phase,
      worldOrbPos: s.position.clone(),
    });
  }

  private addChevrons(tm: TrackMath, tList: number[], side: -1 | 1): void {
    const tex = createArrowSignTexture();
    tList.forEach((t, idx) => {
      const s = tm.getSampleAtT(t);
      const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 0.26), mat);
      const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 2.4));
      pos.y += 2.3;
      sign.position.copy(pos);
      sign.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z) + side * 0.4;
      this.group.add(sign);
      this.chevrons.push({ mat, phaseOffset: idx * 0.7 });
    });
  }

  public step(dt: number, racers: RacerEntry[], trackMath: TrackMath, isRacing: boolean): void {
    this.animTime += dt;

    // Flash red curve chevron signs
    for (const c of this.chevrons) {
      const bright = Math.sin(this.animTime * 5.5 + c.phaseOffset) > 0;
      c.mat.color.setHex(bright ? 0xffffff : 0x552222);
    }

    // Animate conveyor belts
    for (const b of this.belts) {
      b.tex.offset.y += (b.isSpeedUp ? -1 : 1) * dt * 2.2;
    }

    // Animate Chomper Snap-Bots (Circuito Solare)
    for (const ch of this.chompers) {
      const wave = Math.max(0, Math.sin(this.animTime * 2.4 + ch.phase));
      const lunge = wave * 2.3;
      ch.root.position.copy(ch.basePos).addScaledVector(ch.lungeDir, lunge);
      const bite = Math.abs(Math.sin(this.animTime * 7.5 + ch.phase)) * 0.55;
      ch.upperJaw.rotation.x = -bite;
      ch.lowerJaw.rotation.x = bite;
      ch.worldHitPos.copy(ch.root.position);
    }

    // Update rolling boulders (Canyon Polvere)
    for (const b of this.boulders) {
      b.t += b.speedT * dt;
      if (b.t > b.tEnd) b.t = b.tStart;
      const s = trackMath.getSampleAtT(b.t);
      const lat = b.baseLateral + Math.sin(this.animTime * 1.4 + b.weavePhase) * 2.4;
      const pos = s.position.clone().addScaledVector(s.right, lat);
      pos.y += lat * Math.sin(s.banking);
      b.wrap.position.copy(pos);
      b.wrap.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      b.rock.rotation.x -= dt * 5.2;
    }

    // Update lane traffic vehicles (Neon Docks)
    for (const v of this.traffic) {
      v.t = (v.t + v.speedT * dt) % 1;
      const s = trackMath.getSampleAtT(v.t);
      const pos = s.position.clone().addScaledVector(s.right, v.lateral);
      pos.y += v.lateral * Math.sin(s.banking);
      v.mesh.position.copy(pos);
      v.mesh.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    }

    // Update swinging Star-Pendulums (Skyway Apex)
    for (const p of this.pendulums) {
      const ang = Math.sin(this.animTime * 1.55 + p.phase) * p.maxAngle;
      p.armPivot.rotation.z = ang;
      p.orbMesh.rotation.y += dt * 4;
      const lat = Math.sin(ang) * p.armLen;
      const heightAboveRoad = 14 - Math.cos(ang) * p.armLen;
      p.worldOrbPos.copy(p.samplePos).addScaledVector(p.rightVec, lat);
      p.worldOrbPos.y += heightAboveRoad;
      p.shadowRing.position.set(p.worldOrbPos.x, p.samplePos.y + 0.18, p.worldOrbPos.z);
    }

    if (!isRacing) return;

    // Racer interactions with dynamic obstacles
    for (const r of racers) {
      const st = r.physics.state;
      if (st.respawnTimer > 0) continue;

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

      for (const ch of this.chompers) {
        const dx = st.position.x - ch.worldHitPos.x;
        const dz = st.position.z - ch.worldHitPos.z;
        if (dx * dx + dz * dz < 4.8 && st.hopY < 2.5) {
          r.physics.applyHit(1.1);
        }
      }

      for (const b of this.boulders) {
        const dx = st.position.x - b.wrap.position.x;
        const dz = st.position.z - b.wrap.position.z;
        const minD = b.radius + 1.05;
        if (dx * dx + dz * dz < minD * minD && st.hopY < 2.2) {
          r.physics.applyHit(1.1);
        }
      }

      for (const v of this.traffic) {
        const dx = st.position.x - v.mesh.position.x;
        const dz = st.position.z - v.mesh.position.z;
        if (dx * dx + dz * dz < 6.8 && st.hopY < 1.8) {
          r.physics.applyHit(1.1);
        }
      }

      for (const p of this.pendulums) {
        const dx = st.position.x - p.worldOrbPos.x;
        const dy = st.position.y + 1.0 - p.worldOrbPos.y;
        const dz = st.position.z - p.worldOrbPos.z;
        if (dx * dx + dy * dy + dz * dz < 5.6) {
          r.physics.applyHit(1.15);
        }
      }
    }
  }
}
