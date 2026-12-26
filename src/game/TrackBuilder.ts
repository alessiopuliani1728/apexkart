import * as THREE from 'three';
import { TrackMath } from './TrackMath';
import { buildRichScenery, type AnimatedBobber, type AnimatedSpinner } from './TrackScenery';

function createAsphaltTexture(asphaltHex: number, env: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (env === 'skyway') {
    // Shimmering Rainbow Star-Road gradient!
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0.0, '#ec4899');
    grad.addColorStop(0.22, '#f59e0b');
    grad.addColorStop(0.45, '#22c55e');
    grad.addColorStop(0.68, '#06b6d4');
    grad.addColorStop(0.88, '#6366f1');
    grad.addColorStop(1.0, '#ec4899');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.fillRect(14, 0, 228, 256);
  } else {
    ctx.fillStyle = `#${asphaltHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 256, 256);
  }

  // Asphalt grain + subtle darker racing tire grooves
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 700; i++) {
    ctx.fillRect((i * 53) % 254, (i * 97) % 254, 2, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(62, 0, 26, 256);
  ctx.fillRect(168, 0, 26, 256);

  // Crisp outer shoulder lines
  const neon = env === 'neon' || env === 'skyway';
  ctx.fillStyle = neon ? '#22d3ee' : '#f8fafc';
  ctx.fillRect(8, 0, 8, 256);
  ctx.fillRect(240, 0, 8, 256);

  // Center dashed racing line
  ctx.fillStyle = env === 'neon' ? '#ec4899' : env === 'skyway' ? '#fef08a' : 'rgba(255, 255, 255, 0.82)';
  ctx.fillRect(124, 20, 8, 108);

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
  spinners: AnimatedSpinner[];
  bobbers: AnimatedBobber[];
}

export class TrackBuilder {
  public static build(trackMath: TrackMath): BuiltTrack {
    const group = new THREE.Group();
    const boostTextures: THREE.CanvasTexture[] = [];
    const spinners: AnimatedSpinner[] = [];
    const bobbers: AnimatedBobber[] = [];

    group.add(buildRichScenery(trackMath, spinners, bobbers));
    group.add(this.buildRoadRibbon(trackMath));
    group.add(this.buildContinuousUnderDeckAndPillars(trackMath));
    group.add(this.buildCurbs(trackMath));
    group.add(this.buildGuardrails(trackMath));
    group.add(this.buildStartGate(trackMath));
    group.add(this.buildTrackPortals(trackMath));

    const padTex = createBoostPadTexture();
    boostTextures.push(padTex);
    group.add(this.buildBoostPads(trackMath, padTex));
    group.add(this.buildRamps(trackMath));
    group.add(this.buildObstacles(trackMath));

    return { group, boostTextures, spinners, bobbers };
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
      left.y += 0.06 - hw * Math.sin(s.banking);
      right.y += 0.06 + hw * Math.sin(s.banking);

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      const v = (i / n) * (tm.totalLength / 14);
      uvs.push(0, v, 1, v);

      if (i < n) {
        const a = i * 2;
        // Correct upward (+Y) CCW front-face winding!
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const translucent = Boolean(tm.def.theme.translucentRoad);
    const mat = new THREE.MeshLambertMaterial({
      map: createAsphaltTexture(tm.def.theme.asphaltColor, tm.def.environment),
      transparent: translucent,
      opacity: translucent ? 0.9 : 1.0,
      emissive: translucent ? 0x1e3a8a : tm.def.environment === 'neon' ? 0x091020 : 0x000000,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  // Continuous solid 3D road under-slab + sleek bridge support piers (zero gaps!)
  private static buildContinuousUnderDeckAndPillars(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const env = tm.def.environment;
    const deckColor = env === 'skyway' ? 0x38bdf8 : env === 'neon' ? 0x1e293b : env === 'canyon' ? 0x7c2d12 : 0x475569;
    const deckMat = new THREE.MeshLambertMaterial({
      color: deckColor,
      emissive: env === 'skyway' ? 0x0369a1 : 0x000000,
      side: THREE.DoubleSide,
    });
    const pillarMat = new THREE.MeshLambertMaterial({ color: env === 'neon' ? 0x0f172a : 0x64748b });

    const n = tm.sampleCount;
    const slabThickness = 1.15;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= n; i++) {
      const s = tm.samples[i % n];
      const hw = s.width * 0.5 + 1.25;
      const lTop = s.position.clone().addScaledVector(s.right, -hw);
      const rTop = s.position.clone().addScaledVector(s.right, hw);
      lTop.y += 0.04 - hw * Math.sin(s.banking);
      rTop.y += 0.04 + hw * Math.sin(s.banking);

      positions.push(
        lTop.x, lTop.y, lTop.z,                     // 0: left top
        lTop.x, lTop.y - slabThickness, lTop.z,     // 1: left bottom
        rTop.x, rTop.y - slabThickness, rTop.z,     // 2: right bottom
        rTop.x, rTop.y, rTop.z,                     // 3: right top
      );

      if (i < n) {
        const a = i * 4;
        const b = (i + 1) * 4;
        // Left vertical skirt
        indices.push(a + 0, b + 0, a + 1, a + 1, b + 0, b + 1);
        // Bottom continuous soffit
        indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
        // Right vertical skirt
        indices.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      }

      // Bridge support columns on elevated sections
      if (i < n && s.position.y > 1.8 && i % 20 === 0 && env !== 'skyway') {
        const colH = s.position.y + 2.4;
        for (const side of [-0.38, 0.38]) {
          const p = s.position.clone().addScaledVector(s.right, side * s.width);
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, colH, 8), pillarMat);
          pillar.position.set(p.x, s.position.y - slabThickness - colH * 0.5 + 0.2, p.z);
          group.add(pillar);
        }
      }
    }

    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();
    group.add(new THREE.Mesh(deckGeo, deckMat));

    return group;
  }

  private static buildCurbs(tm: TrackMath): THREE.Group {
    const curbGroup = new THREE.Group();
    const { curbPrimary, curbSecondary } = tm.def.theme;
    const curbWidth = 1.3;
    const n = tm.sampleCount;

    const curbMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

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
        const bankYInner = side * hw * Math.sin(s.banking);
        const bankYOuter = side * (hw + curbWidth) * Math.sin(s.banking);
        inner.y += 0.12 + bankYInner;
        outer.y += 0.05 + bankYOuter;

        positions.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z);
        const col = Math.floor(i / 3) % 2 === 0 ? c1 : c2;
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);

        if (i < n) {
          const a = i * 2;
          if (side === 1) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          else indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      curbGroup.add(new THREE.Mesh(geo, curbMat));
    }
    return curbGroup;
  }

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
      for (let i = 0; i < n; i += 3) {
        const s0 = tm.samples[i];
        const s1 = tm.samples[(i + 3) % n];
        const hasRail = side === -1 ? s0.guardrailLeft : s0.guardrailRight;
        if (!hasRail) continue;

        const d0 = s0.width * 0.5 + railMargin;
        const d1 = s1.width * 0.5 + railMargin;
        const p0 = s0.position.clone().addScaledVector(s0.right, side * d0);
        const p1 = s1.position.clone().addScaledVector(s1.right, side * d1);
        p0.y += side * s0.width * 0.5 * Math.sin(s0.banking);
        p1.y += side * s1.width * 0.5 * Math.sin(s1.banking);

        const segLen = p0.distanceTo(p1);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);

        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 1.05, segLen + 0.2),
          Math.floor(i / 6) % 2 === 0 ? matA : matB,
        );
        rail.position.set(mid.x, mid.y + 0.62, mid.z);
        rail.lookAt(p1.x, p1.y + 0.62, p1.z);
        railGroup.add(rail);

        if (i % 9 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.28, 0.34), postMat);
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
    const hw = s.width * 0.5 + 1.6;
    gate.position.copy(s.position);
    gate.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, 3.8),
      new THREE.MeshLambertMaterial({
        map: createCheckeredTexture(),
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.14;
    gate.add(strip);

    const pillarMat = new THREE.MeshLambertMaterial({ color: tm.def.theme.curbPrimary });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 10.5, 1.7), pillarMat);
    leftPillar.position.set(-hw, 5.25, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = hw;

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 2.2, 2.4, 1.9),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    banner.position.set(0, 9.8, 0);

    gate.add(leftPillar, rightPillar, banner);
    return gate;
  }

  private static buildTrackPortals(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const env = tm.def.environment;
    const tPoints = [0.20, 0.40, 0.60, 0.80];

    for (const t of tPoints) {
      const s = tm.getSampleAtT(t);
      const portal = new THREE.Group();
      portal.position.copy(s.position);
      portal.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      const hw = s.width * 0.5 + 1.8;

      if (env === 'skyway') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(hw * 0.96, 0.5, 8, 22, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0xe879f9 }),
        );
        ring.position.y = 1.0;
        portal.add(ring);
      } else if (env === 'neon') {
        const mat = new THREE.MeshBasicMaterial({ color: t > 0.5 ? 0xec4899 : 0x22d3ee });
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 10.5, 0.85), mat);
        pL.position.set(-hw, 5.25, 0);
        const pR = pL.clone();
        pR.position.x = hw;
        const top = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.2, 0.95, 0.95), mat);
        top.position.set(0, 10.5, 0);
        portal.add(pL, pR, top);
      } else {
        const mat = new THREE.MeshLambertMaterial({ color: env === 'canyon' ? 0xb45309 : 0x2563eb });
        const topMat = new THREE.MeshLambertMaterial({ color: env === 'canyon' ? 0xf59e0b : 0xfacc15 });
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 9.5, 8), mat);
        pL.position.set(-hw, 4.75, 0);
        const pR = pL.clone();
        pR.position.x = hw;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.8, 1.5, 1.1), topMat);
        bar.position.set(0, 9.2, 0);
        portal.add(pL, pR, bar);
      }
      group.add(portal);
    }
    return group;
  }

  private static buildBoostPads(tm: TrackMath, tex: THREE.CanvasTexture): THREE.Group {
    const pads = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (const def of tm.def.boostPads) {
      const s = tm.getSampleAtT(def.t);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(def.width, def.length), mat);
      const pos = s.position.clone().addScaledVector(s.right, def.lateralOffset);
      pos.y += 0.16 + def.lateralOffset * Math.sin(s.banking);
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

      const deck = new THREE.Mesh(new THREE.BoxGeometry(def.width, 0.42, def.length), trickMat);
      deck.position.set(0, 0.95, 0);
      deck.rotation.x = 0.21;

      const lip = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.4, 0.3, 0.6), trickEdgeMat);
      lip.position.set(0, 2.02, -def.length * 0.48);

      ramp.add(deck, lip);
      group.add(ramp);
    }
    return group;
  }

  private static buildObstacles(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x92400e, emissive: 0x2a1004 });
    const capMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const obs of tm.obstacles) {
      const wrap = new THREE.Group();
      wrap.position.set(obs.position.x, obs.position.y, obs.position.z);
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius * 0.72, obs.radius, obs.radius * 2.1, 7), rockMat);
      rock.position.y = obs.radius * 1.05;
      rock.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(obs.radius * 0.8, obs.radius * 0.75, 0.5, 7), capMat);
      cap.position.y = obs.radius * 2.1;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(obs.radius * 1.08, 0.16, 6, 18), warnMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.16;
      wrap.add(rock, cap, ring);
      group.add(wrap);
    }
    return group;
  }
}
