import * as THREE from 'three';
import { TrackMath } from './TrackMath';

function createAsphaltTexture(asphaltHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = `#${asphaltHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Side white edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(6, 0, 6, 256);
  ctx.fillRect(244, 0, 6, 256);

  // Dashed center line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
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

  // Glowing chevrons pointing forward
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
    const { theme } = trackMath.def;
    const boostTextures: THREE.CanvasTexture[] = [];

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(1400, 1400);
    const groundMat = new THREE.MeshLambertMaterial({ color: theme.groundColor });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.25;
    ground.receiveShadow = true;
    group.add(ground);

    // Road ribbon mesh
    group.add(this.buildRoadRibbon(trackMath));
    // Red/white curbs
    group.add(this.buildCurbs(trackMath));
    // Guardrails
    group.add(this.buildGuardrails(trackMath));
    // Start/Finish arch & line
    group.add(this.buildStartGate(trackMath));
    // Boost pads
    const padTex = createBoostPadTexture();
    boostTextures.push(padTex);
    group.add(this.buildBoostPads(trackMath, padTex));
    // Low-poly environment props (trees, grandstands)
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

    const mat = new THREE.MeshLambertMaterial({
      map: createAsphaltTexture(tm.def.theme.asphaltColor),
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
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
          if (side === 1) {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      curbGroup.add(new THREE.Mesh(geo, mat));
    }

    return curbGroup;
  }

  private static buildGuardrails(tm: TrackMath): THREE.Group {
    const railGroup = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
    const n = tm.sampleCount;

    for (const side of [-1, 1] as const) {
      for (let i = 0; i < n; i += 2) {
        const s0 = tm.samples[i];
        const s1 = tm.samples[(i + 2) % n];
        const hasRail = side === -1 ? s0.guardrailLeft : s0.guardrailRight;
        if (!hasRail) continue;

        const dist0 = s0.width * 0.5 + 6.5;
        const dist1 = s1.width * 0.5 + 6.5;
        const p0 = s0.position.clone().addScaledVector(s0.right, side * dist0);
        const p1 = s1.position.clone().addScaledVector(s1.right, side * dist1);
        const segLen = p0.distanceTo(p1);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, segLen + 0.15), mat);
        rail.position.set(mid.x, mid.y + 0.55, mid.z);
        rail.lookAt(p1.x, p1.y + 0.55, p1.z);
        rail.castShadow = true;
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
    const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);

    gate.position.copy(s.position);
    gate.rotation.y = yaw;

    // Checkered finish strip on road
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(s.width, 3.2),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    gate.add(strip);

    // Arch pillars & banner
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xe63946 });
    const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9, 1.4), pillarMat);
    leftPillar.position.set(-hw, 4.5, 0);
    leftPillar.castShadow = true;
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = hw;

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(hw * 2 + 1.6, 2.0, 1.6),
      new THREE.MeshLambertMaterial({ map: createCheckeredTexture() }),
    );
    banner.position.set(0, 8.6, 0);
    banner.castShadow = true;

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
      pos.y += 0.11;
      pad.position.copy(pos);
      const yaw = Math.atan2(-s.tangent.x, -s.tangent.z);
      pad.rotation.order = 'YXZ';
      pad.rotation.y = yaw;
      pad.rotation.x = -Math.PI / 2;
      pads.add(pad);
    }

    return pads;
  }

  private static buildScenery(tm: TrackMath): THREE.Group {
    const scenery = new THREE.Group();
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2d8a4e });
    const standMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });

    // Low-poly trees around outer perimeter
    for (let i = 0; i < tm.sampleCount; i += 9) {
      const s = tm.samples[i];
      for (const side of [-1, 1] as const) {
        // Keep grass shortcut area clear on final turn
        if (side === 1 && !s.guardrailRight) continue;

        const offset = s.width * 0.5 + 14 + ((i * 7) % 16);
        const pos = s.position.clone().addScaledVector(s.right, side * offset);
        const tree = new THREE.Group();
        tree.position.set(pos.x, 0, pos.z);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.2, 6), trunkMat);
        trunk.position.y = 1.6;
        const crown = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6.2, 7), leafMat);
        crown.position.y = 5.4;
        crown.castShadow = true;
        tree.add(trunk, crown);
        scenery.add(tree);
      }
    }

    // Two grandstands near start/finish straight
    for (const side of [-1, 1] as const) {
      const s = tm.samples[4];
      const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 15));
      const stand = new THREE.Group();
      stand.position.set(pos.x, 0, pos.z);
      stand.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

      const base = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 34), standMat);
      base.position.y = 2.25;
      base.castShadow = true;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.8, 36), roofMat);
      roof.position.y = 7.2;
      stand.add(base, roof);
      scenery.add(stand);
    }

    return scenery;
  }
}
