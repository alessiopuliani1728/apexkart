import * as THREE from 'three';
import { TrackMath } from './TrackMath';

function createAsphaltTexture(asphaltHex: number, neon = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = `#${asphaltHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 500; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  ctx.fillStyle = neon ? '#22d3ee' : '#e2e8f0';
  ctx.fillRect(6, 0, 7, 256);
  ctx.fillRect(243, 0, 7, 256);

  ctx.fillStyle = neon ? 'rgba(236, 72, 153, 0.8)' : 'rgba(255, 255, 255, 0.65)';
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
      const dark = ((x / size) + (y / size)) % 2 === 0;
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

    // Ground or Water plane (Skyway floats in space/clouds with no floor)
    if (environment !== 'skyway') {
      const groundGeo = new THREE.PlaneGeometry(1600, 1600);
      const groundMat = new THREE.MeshLambertMaterial({
        color: theme.groundColor,
        emissive: environment === 'neon' ? 0x041326 : 0x000000,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = environment === 'neon' ? -1.8 : -0.25;
      ground.receiveShadow = true;
      group.add(ground);
    }

    group.add(this.buildRoadRibbon(trackMath));
    group.add(this.buildCurbs(trackMath));
    group.add(this.buildGuardrails(trackMath));
    group.add(this.buildStartGate(trackMath));

    const padTex = createBoostPadTexture();
    boostTextures.push(padTex);
    group.add(this.buildBoostPads(trackMath, padTex));
    group.add(this.buildRamps(trackMath, boostTextures));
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
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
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
      opacity: translucent ? 0.84 : 1.0,
      emissive: translucent ? 0x0c4a6e : 0x000000,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private static buildCurbs(tm: TrackMath): THREE.Group {
    const curbGroup = new THREE.Group();
    const { curbPrimary, curbSecondary } = tm.def.theme;
    const curbWidth = 1.2;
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
        inner.y += 0.07;
        outer.y += 0.02;

        positions.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z);
        const col = Math.floor(i / 2) % 2 === 0 ? c1 : c2;
        colors.push(col.r, col.g, col.b, col.r, col.g, col.b);

        if (i < n) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          if (side === 1) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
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

  private static buildGuardrails(tm: TrackMath): THREE.Group {
    const railGroup = new THREE.Group();
    const isNeon = tm.def.environment === 'neon' || tm.def.environment === 'skyway';
    const mat = new THREE.MeshLambertMaterial({
      color: isNeon ? 0x22d3ee : 0xe2e8f0,
      emissive: isNeon ? 0x0891b2 : 0x000000,
    });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const railMargin = tm.def.theme.fallOnNoGuardrail ? 1.4 : 6.5;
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

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, segLen + 0.15), mat);
        rail.position.set(mid.x, mid.y + 0.55, mid.z);
        rail.lookAt(p1.x, p1.y + 0.55, p1.z);
        railGroup.add(rail);

        if (i % 6 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 0.28), postMat);
          post.position.set(p0.x, p0.y + 0.45, p0.z);
          railGroup.add(post);
        }
      }
    }
    return railGroup;
  }

  private static buildStartGate(tm: TrackMath): THREE.Group {
    const gate = new THREE.Group();
    const s = tm.samples[0];
    const hw = s.width * 0.5 + 1.4;
    gate.position.copy(s.position);
    gate.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, 3.2),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    gate.add(strip);

    const pillarMat = new THREE.MeshLambertMaterial({ color: tm.def.theme.curbPrimary });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9, 1.4), pillarMat);
    leftPillar.position.set(-hw, 4.5, 0);
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = hw;

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 1.6, 2.0, 1.6),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    banner.position.set(0, 8.6, 0);

    gate.add(leftPillar, rightPillar, banner);
    return gate;
  }

  private static buildBoostPads(tm: TrackMath, tex: THREE.CanvasTexture): THREE.Group {
    const pads = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    for (const def of tm.def.boostPads) {
      const s = tm.getSampleAtT(def.t);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(def.width, def.length), mat);
      const pos = s.position.clone().addScaledVector(s.right, def.lateralOffset);
      pos.y += 0.12;
      pad.position.copy(pos);
      pad.rotation.order = 'YXZ';
      pad.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
      pad.rotation.x = -Math.PI / 2;
      pads.add(pad);
    }
    return pads;
  }

  private static createGliderPadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#06b6d4');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let y = 55; y <= 215; y += 80) {
      ctx.beginPath();
      ctx.moveTo(20, y + 30);
      ctx.lineTo(64, y - 18);
      ctx.lineTo(108, y + 30);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private static buildRamps(tm: TrackMath, boostTextures: THREE.CanvasTexture[]): THREE.Group {
    const group = new THREE.Group();
    const trickMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0xa16207 });
    const trickEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    const gliderTex = this.createGliderPadTexture();
    boostTextures.push(gliderTex);
    const gliderMat = new THREE.MeshBasicMaterial({ map: gliderTex });
    const gliderEdgeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (const def of tm.def.ramps) {
      const s = tm.getSampleAtT(def.t);
      const ramp = new THREE.Group();
      const pos = s.position.clone().addScaledVector(s.right, def.lateralOffset);
      ramp.position.copy(pos);
      ramp.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(def.width, 0.38, def.length),
        def.isGlider ? gliderMat : trickMat,
      );
      deck.position.set(0, 0.95, 0);
      deck.rotation.x = def.isGlider ? 0.26 : 0.22;

      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(def.width + 0.35, 0.28, 0.55),
        def.isGlider ? gliderEdgeMat : trickEdgeMat,
      );
      lip.position.set(0, def.isGlider ? 2.25 : 2.0, -def.length * 0.48);

      ramp.add(deck, lip);
      group.add(ramp);
    }
    return group;
  }

  private static buildObstacles(tm: TrackMath): THREE.Group {
    const group = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
    for (const obs of tm.obstacles) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(obs.radius, 0), rockMat);
      rock.position.set(obs.position.x, obs.position.y + obs.radius * 0.72, obs.position.z);
      rock.castShadow = true;
      group.add(rock);
    }
    return group;
  }

  private static buildScenery(tm: TrackMath): THREE.Group {
    const scenery = new THREE.Group();
    const env = tm.def.environment;

    if (env === 'solar') {
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
      const leafMat = new THREE.MeshLambertMaterial({ color: 0x2d8a4e });
      for (let i = 0; i < tm.sampleCount; i += 9) {
        const s = tm.samples[i];
        for (const side of [-1, 1] as const) {
          if (side === 1 && !s.guardrailRight) continue;
          const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 14 + ((i * 7) % 16)));
          const tree = new THREE.Group();
          tree.position.set(pos.x, 0, pos.z);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.2, 6), trunkMat);
          trunk.position.y = 1.6;
          const crown = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6.2, 7), leafMat);
          crown.position.y = 5.4;
          tree.add(trunk, crown);
          scenery.add(tree);
        }
      }
      return scenery;
    }

    if (env === 'canyon') {
      const mesaMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });
      const archMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
      for (let i = 0; i < tm.sampleCount; i += 14) {
        const s = tm.samples[i];
        const side = i % 28 === 0 ? -1 : 1;
        const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 22));
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 18 + (i % 12), 7), mesaMat);
        mesa.position.set(pos.x, 8, pos.z);
        scenery.add(mesa);
      }
      // Rock arches over track
      for (const t of [0.25, 0.68]) {
        const s = tm.getSampleAtT(t);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.72, 2.2, 6, 10, Math.PI), archMat);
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
      for (let i = 0; i < tm.sampleCount; i += 12) {
        const s = tm.samples[i];
        for (const side of [-1, 1] as const) {
          const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 18 + (i % 10)));
          const h = 16 + ((i * 5) % 28);
          const tower = new THREE.Mesh(new THREE.BoxGeometry(7, h, 7), towerMat);
          tower.position.set(pos.x, h * 0.5 - 2, pos.z);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.7, 7.3), i % 24 === 0 ? cyanMat : pinkMat);
          strip.position.set(pos.x, h - 4, pos.z);
          scenery.add(tower, strip);
        }
      }
      return scenery;
    }

    // Skyway Apex: floating clouds & starfield
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const r = 110 + (i % 5) * 38;
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(9 + (i % 6) * 2.5, 8, 6), cloudMat);
      cloud.scale.set(1.8, 0.55, 1.3);
      cloud.position.set(95 + Math.cos(angle) * r, -8 + (i % 4) * 10, 20 + Math.sin(angle) * r);
      scenery.add(cloud);
    }

    const starPos: number[] = [];
    for (let i = 0; i < 400; i++) {
      starPos.push((Math.random() - 0.5) * 900, 35 + Math.random() * 260, (Math.random() - 0.5) * 900);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    scenery.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfef08a, size: 2.2 })));
    return scenery;
  }
}
