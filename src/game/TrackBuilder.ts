import * as THREE from 'three';
import { TrackMath } from './TrackMath';

function createAsphaltTexture(asphaltHex: number, neon = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = `#${asphaltHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 650; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  ctx.fillStyle = neon ? '#22d3ee' : '#f1f5f9';
  ctx.fillRect(6, 0, 7, 256);
  ctx.fillRect(243, 0, 7, 256);

  ctx.fillStyle = neon ? 'rgba(236, 72, 153, 0.85)' : 'rgba(255, 255, 255, 0.72)';
  ctx.fillRect(124, 24, 8, 104);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createBoostPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.5, '#22d3ee');
  grad.addColorStop(1, '#facc15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 55; y <= 215; y += 80) {
    ctx.beginPath();
    ctx.moveTo(22, y + 28);
    ctx.lineTo(64, y - 16);
    ctx.lineTo(106, y + 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      const dark = (x / size + y / size) % 2 === 0;
      ctx.fillStyle = dark ? '#111827' : '#f8fafc';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface BuiltTrack {
  group: THREE.Group;
  boostTextures: THREE.CanvasTexture[];
}

export class TrackBuilder {
  public static build(trackMath: TrackMath): BuiltTrack {
    const group = new THREE.Group();
    const { theme, environment } = trackMath.def;
    const boostTextures: THREE.CanvasTexture[] = [];

    if (environment !== 'skyway') {
      const groundGeo = new THREE.PlaneGeometry(1800, 1800);
      const groundMat = new THREE.MeshLambertMaterial({
        color: theme.groundColor,
        emissive: environment === 'neon' ? 0x051933 : 0x000000,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = environment === 'neon' ? -1.8 : -0.25;
      ground.receiveShadow = true;
      group.add(ground);
    }

    group.add(this.buildRoadRibbon(trackMath));
    group.add(this.buildRoadDeckAndPillars(trackMath));
    group.add(this.buildCurbs(trackMath));
    group.add(this.buildGuardrails(trackMath));
    group.add(this.buildStartGate(trackMath));
    group.add(this.buildTrackPortals(trackMath));

    const padTex = createBoostPadTexture();
    boostTextures.push(padTex);
    group.add(this.buildBoostPads(trackMath, padTex));
    group.add(this.buildRamps(trackMath));
    group.add(this.buildObstacles(trackMath));
    group.add(this.buildScenery(trackMath));

    return { group, boostTextures };
  }

  private static buildRoadRibbon(tm: TrackMath): THREE.Mesh {
    const n = tm.sampleCount;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= n; i++) {
      const s = tm.samples[i % n];
      const hw = s.width * 0.5;
      const left = s.position.clone().addScaledVector(s.right, -hw);
      const right = s.position.clone().addScaledVector(s.right, hw);
      left.y += 0.04;
      right.y += 0.04;

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      const v = (i / n) * (tm.totalLength / 14);
      uvs.push(0, v, 1, v);

      if (i < n) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const isNeon = tm.def.environment === 'neon' || tm.def.environment === 'skyway';
    const translucent = Boolean(tm.def.theme.translucentRoad);
    const mat = new THREE.MeshLambertMaterial({
      map: createAsphaltTexture(tm.def.theme.asphaltColor, isNeon),
      transparent: translucent,
      opacity: translucent ? 0.86 : 1.0,
      emissive: translucent ? 0x1e3a8a : 0x000000,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // 3D solid road side-skirts and bridge support pillars under elevated tracks
  private static buildRoadDeckAndPillars(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const env = tm.def.environment;
    const skirtColor = env === 'skyway' ? 0x38bdf8 : env === 'neon' ? 0x1e293b : env === 'canyon' ? 0x7c2d12 : 0x475569;
    const skirtMat = new THREE.MeshLambertMaterial({ color: skirtColor });
    const pillarMat = new THREE.MeshLambertMaterial({ color: env === 'neon' ? 0x0f172a : 0x64748b });
    const n = tm.sampleCount;

    for (let i = 0; i < n; i += 3) {
      const s = tm.samples[i];
      const depth = env === 'skyway' ? 1.4 : Math.max(0.8, s.position.y + 0.6);
      // Support pillars on elevated segments
      if (s.position.y > 2.2 && i % 12 === 0 && env !== 'skyway') {
        for (const side of [-0.42, 0.42]) {
          const p = s.position.clone().addScaledVector(s.right, side * s.width);
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, depth + 2, 8), pillarMat);
          pillar.position.set(p.x, p.y - depth * 0.5 - 0.5, p.z);
          group.add(pillar);
        }
      }
      // Subtle 3D under-beam
      if (s.position.y > 1.2 && i % 6 === 0) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(s.width + 2.2, 0.9, 3.8), skirtMat);
        beam.position.set(s.position.x, s.position.y - 0.52, s.position.z);
        beam.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
        group.add(beam);
      }
    }
    return group;
  }

  private static buildCurbs(tm: TrackMath): THREE.Group {
    const curbGroup = new THREE.Group();
    const { curbPrimary, curbSecondary } = tm.def.theme;
    const curbWidth = 1.25;
    const n = tm.sampleCount;

    for (const side of [-1, 1] as const) {
      const positions: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];
      const c1 = new THREE.Color(curbPrimary);
      const c2 = new THREE.Color(curbSecondary);

      for (let i = 0; i <= n; i++) {
        const s = tm.samples[i % n];
        const hw = s.width * 0.5;
        const inner = s.position.clone().addScaledVector(s.right, side * hw);
        const outer = s.position.clone().addScaledVector(s.right, side * (hw + curbWidth));
        inner.y += 0.09;
        outer.y += 0.03;

        positions.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z);
        const col = Math.floor(i / 2) % 2 === 0 ? c1 : c2;
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);

        if (i < n) {
          const a = i * 2;
          if (side === 1) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      curbGroup.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })));
    }
    return curbGroup;
  }

  // Complete, clearly visible 3D guardrails matching TrackMath limits 1:1
  private static buildGuardrails(tm: TrackMath): THREE.Group {
    const railGroup = new THREE.Group();
    const env = tm.def.environment;
    const isElevated = env === 'neon' || env === 'skyway';
    const railMargin = isElevated ? 1.55 : 4.2;

    const matA = new THREE.MeshLambertMaterial({
      color: env === 'neon' ? 0x22d3ee : env === 'skyway' ? 0xfacc15 : env === 'canyon' ? 0xd97706 : 0xe63946,
      emissive: isElevated ? (env === 'neon' ? 0x0891b2 : 0x854d0e) : 0x000000,
    });
    const matB = new THREE.MeshLambertMaterial({
      color: env === 'neon' ? 0xec4899 : env === 'skyway' ? 0x38bdf8 : 0xf8fafc,
      emissive: isElevated ? (env === 'neon' ? 0x9d174d : 0x0369a1) : 0x000000,
    });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const n = tm.sampleCount;

    for (const side of [-1, 1] as const) {
      for (let i = 0; i < n; i += 2) {
        const s0 = tm.samples[i];
        const s1 = tm.samples[(i + 2) % n];
        const hasRail = side === -1 ? s0.guardrailLeft : s0.guardrailRight;
        if (!hasRail) continue;

        const p0 = s0.position.clone().addScaledVector(s0.right, side * (s0.width * 0.5 + railMargin));
        const p1 = s1.position.clone().addScaledVector(s1.right, side * (s1.width * 0.5 + railMargin));
        const segLen = p0.distanceTo(p1);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);

        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 1.05, segLen + 0.18),
          Math.floor(i / 4) % 2 === 0 ? matA : matB,
        );
        rail.position.set(mid.x, mid.y + 0.6, mid.z);
        rail.lookAt(p1.x, p1.y + 0.6, p1.z);
        railGroup.add(rail);

        if (i % 6 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.32), postMat);
          post.position.set(p0.x, p0.y + 0.55, p0.z);
          railGroup.add(post);
        }
      }
    }
    return railGroup;
  }

  private static buildStartGate(tm: TrackMath): THREE.Group {
    const gate = new THREE.Group();
    const s = tm.samples[0];
    const hw = s.width * 0.5 + 1.5;
    gate.position.copy(s.position);
    gate.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, 3.4),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    gate.add(strip);

    const pillarMat = new THREE.MeshLambertMaterial({ color: tm.def.theme.curbPrimary });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10, 1.6), pillarMat);
    leftPillar.position.set(-hw, 5, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = hw;

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 2.0, 2.2, 1.8),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    banner.position.set(0, 9.4, 0);

    gate.add(leftPillar, rightPillar, banner);
    return gate;
  }

  // Overhead 3D racing arches / neon portals / sky rings along every track
  private static buildTrackPortals(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const env = tm.def.environment;
    const tPoints = [0.22, 0.52, 0.78];

    for (const t of tPoints) {
      const s = tm.getSampleAtT(t);
      const portal = new THREE.Group();
      portal.position.copy(s.position);
      portal.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      const hw = s.width * 0.5 + 1.8;

      if (env === 'skyway') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(hw * 0.95, 0.55, 8, 20, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
        );
        ring.position.y = 1.0;
        portal.add(ring);
      } else if (env === 'neon') {
        const mat = new THREE.MeshBasicMaterial({ color: t > 0.5 ? 0xec4899 : 0x22d3ee });
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 10, 0.8), mat);
        pL.position.set(-hw, 5, 0);
        const pR = pL.clone();
        pR.position.x = hw;
        const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1, 0.9, 0.9), mat);
        top.position.set(0, 10, 0);
        portal.add(pL, pR, top);
      } else {
        const mat = new THREE.MeshLambertMaterial({ color: env === 'canyon' ? 0xb45309 : 0x2563eb });
        const topMat = new THREE.MeshLambertMaterial({ color: env === 'canyon' ? 0xf59e0b : 0xfacc15 });
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 9, 8), mat);
        pL.position.set(-hw, 4.5, 0);
        const pR = pL.clone();
        pR.position.x = hw;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.6, 1.4, 1.1), topMat);
        bar.position.set(0, 8.8, 0);
        portal.add(pL, pR, bar);
      }
      group.add(portal);
    }
    return group;
  }

  private static buildBoostPads(tm: TrackMath, tex: THREE.CanvasTexture): THREE.Group {
    const pads = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    for (const def of tm.def.boostPads) {
      const s = tm.getSampleAtT(def.t);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(def.width, def.length), mat);
      const pos = s.position.clone().addScaledVector(s.right, def.lateralOffset);
      pos.y += 0.13;
      pad.position.copy(pos);
      pad.rotation.order = 'YXZ';
      pad.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      pad.rotation.x = -Math.PI / 2;
      pads.add(pad);
    }
    return pads;
  }

  private static buildRamps(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const trickMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0xa16207 });
    const trickEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

    for (const def of tm.def.ramps) {
      const s = tm.getSampleAtT(def.t);
      const ramp = new THREE.Group();
      const pos = s.position.clone().addScaledVector(s.right, def.lateralOffset);
      ramp.position.copy(pos);
      ramp.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(def.width, 0.38, def.length), trickMat);
      deck.position.set(0, 0.95, 0);
      deck.rotation.x = 0.22;

      const lip = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.35, 0.28, 0.55), trickEdgeMat);
      lip.position.set(0, 2.0, -def.length * 0.48);

      ramp.add(deck, lip);
      group.add(ramp);
    }
    return group;
  }

  // Clearly visible 3D fixed obstacles with warning ring bases
  private static buildObstacles(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x92400e, emissive: 0x2a1004 });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const obs of tm.obstacles) {
      const wrap = new THREE.Group();
      wrap.position.set(obs.position.x, obs.position.y, obs.position.z);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.radius, 0), rockMat);
      rock.position.y = obs.radius * 0.85;
      rock.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(obs.radius * 1.05, 0.16, 6, 16), warnMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.14;
      wrap.add(rock, ring);
      group.add(wrap);
    }
    return group;
  }

  private static buildScenery(tm: TrackMath): THREE.Group {
    const scenery = new THREE.Group();
    const env = tm.def.environment;

    if (env === 'solar') {
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
      const leafMats = [
        new THREE.MeshLambertMaterial({ color: 0x16a34a }),
        new THREE.MeshLambertMaterial({ color: 0x22c55e }),
        new THREE.MeshLambertMaterial({ color: 0x15803d }),
      ];
      for (let i = 0; i < tm.sampleCount; i += 7) {
        const s = tm.samples[i];
        for (const side of [-1, 1] as const) {
          const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 11 + ((i * 7) % 18)));
          const tree = new THREE.Group();
          tree.position.set(pos.x, 0, pos.z);
          const sc = 0.85 + (i % 4) * 0.22;
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 3.2 * sc, 6), trunkMat);
          trunk.position.y = 1.6 * sc;
          const crown = new THREE.Mesh(new THREE.ConeGeometry(2.7 * sc, 6.4 * sc, 7), leafMats[i % 3]);
          crown.position.y = 5.4 * sc;
          tree.add(trunk, crown);
          scenery.add(tree);
        }
      }
      // Distant green hills + colorful hot-air balloons in the sky
      const hillMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const hill = new THREE.Mesh(new THREE.ConeGeometry(55 + (i % 3) * 20, 42 + (i % 4) * 14, 7), hillMat);
        hill.position.set(95 + Math.cos(a) * 320, 18, 20 + Math.sin(a) * 320);
        scenery.add(hill);
      }
      const bColors = [0xef4444, 0xfacc15, 0x3b82f6, 0xec4899, 0x22c55e];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const balloon = new THREE.Mesh(
          new THREE.SphereGeometry(9, 10, 8),
          new THREE.MeshLambertMaterial({ color: bColors[i % bColors.length] }),
        );
        balloon.position.set(95 + Math.cos(a) * 185, 58 + (i % 3) * 16, 20 + Math.sin(a) * 185);
        scenery.add(balloon);
      }
      return scenery;
    }

    if (env === 'canyon') {
      const mesaMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });
      const capMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
      const archMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
      const cactusMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
      for (let i = 0; i < tm.sampleCount; i += 10) {
        const s = tm.samples[i];
        const side = i % 20 === 0 ? -1 : 1;
        const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 18 + (i % 12)));
        const h = 22 + (i % 18);
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(7, 12, h, 7), mesaMat);
        mesa.position.set(pos.x, h * 0.5 - 1, pos.z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 2.2, 7), capMat);
        cap.position.set(pos.x, h - 1, pos.z);
        scenery.add(mesa, cap);

        const cPos = s.position.clone().addScaledVector(s.right, -side * (s.width * 0.5 + 9));
        const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 4.2, 6), cactusMat);
        cactus.position.set(cPos.x, 2.0, cPos.z);
        scenery.add(cactus);
      }
      for (const t of [0.25, 0.68]) {
        const s = tm.getSampleAtT(t);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.78, 2.6, 7, 12, Math.PI), archMat);
        arch.position.copy(s.position);
        arch.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
        scenery.add(arch);
      }
      return scenery;
    }

    if (env === 'neon') {
      const towerMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      const pinkMat = new THREE.MeshBasicMaterial({ color: 0xec4899 });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      for (let i = 0; i < tm.sampleCount; i += 8) {
        const s = tm.samples[i];
        for (const side of [-1, 1] as const) {
          const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 14 + (i % 14)));
          const h = 20 + ((i * 5) % 38);
          const tower = new THREE.Mesh(new THREE.BoxGeometry(8, h, 8), towerMat);
          tower.position.set(pos.x, h * 0.5 - 2, pos.z);
          const stripMat = i % 24 === 0 ? cyanMat : i % 16 === 0 ? pinkMat : goldMat;
          const strip1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.9, 8.4), stripMat);
          strip1.position.set(pos.x, h - 4, pos.z);
          const strip2 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.6, 8.4), stripMat);
          strip2.position.set(pos.x, h * 0.55, pos.z);
          scenery.add(tower, strip1, strip2);
        }
      }
      return scenery;
    }

    // Skyway Apex: layered 3D clouds + giant glowing planetary ring + stars
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 });
    for (let i = 0; i < 54; i++) {
      const angle = (i / 54) * Math.PI * 2;
      const r = 95 + (i % 5) * 42;
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(11 + (i % 6) * 2.5, 8, 6), cloudMat);
      cloud.scale.set(1.9, 0.55, 1.3);
      cloud.position.set(95 + Math.cos(angle) * r, -10 + (i % 4) * 11, 20 + Math.sin(angle) * r);
      scenery.add(cloud);
    }
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(42, 16, 12),
      new THREE.MeshLambertMaterial({ color: 0x6366f1, emissive: 0x312e81 }),
    );
    planet.position.set(290, 95, -240);
    const planetRing = new THREE.Mesh(
      new THREE.TorusGeometry(68, 4.5, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    planetRing.position.copy(planet.position);
    planetRing.rotation.set(1.1, 0.4, 0.2);
    scenery.add(planet, planetRing);

    const starPos: number[] = [];
    for (let i = 0; i < 420; i++) {
      starPos.push((Math.random() - 0.5) * 950, 35 + Math.random() * 280, (Math.random() - 0.5) * 950);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    scenery.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfef08a, size: 2.4 })));
    return scenery;
  }
}
