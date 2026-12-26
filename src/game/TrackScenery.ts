import * as THREE from 'three';
import type { TrackMath } from './TrackMath';

export interface AnimatedSpinner {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

export interface AnimatedBobber {
  obj: THREE.Object3D;
  baseY: number;
  amp: number;
  phase: number;
}

function createGroundTexture(baseHex: number, env: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 256, 256);

  if (env === 'neon') {
    // Cyberpunk harbor water waves & neon grid reflections
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else {
    // Subtle organic grass/sand patches for strong speed perception
    ctx.fillStyle = env === 'canyon' ? 'rgba(124, 45, 18, 0.22)' : 'rgba(22, 101, 52, 0.18)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 73) % 240, (i * 137) % 240, 14, 14);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  return tex;
}

export function buildRichScenery(
  tm: TrackMath,
  spinners: AnimatedSpinner[],
  bobbers: AnimatedBobber[],
): THREE.Group {
  const scenery = new THREE.Group();
  const { environment: env, theme } = tm.def;

  // Textured expansive outer ground / harbor water
  if (env !== 'skyway') {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(3400, 3400),
      new THREE.MeshLambertMaterial({
        map: createGroundTexture(theme.groundColor, env),
        emissive: env === 'neon' ? 0x051933 : 0x000000,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(170, env === 'neon' ? -2.2 : -0.3, 20);
    ground.receiveShadow = true;
    scenery.add(ground);
  }

  if (env === 'solar') {
    buildSolarScenery(tm, scenery, spinners, bobbers);
  } else if (env === 'canyon') {
    buildCanyonScenery(tm, scenery, spinners);
  } else if (env === 'neon') {
    buildNeonScenery(tm, scenery);
  } else {
    buildSkywayScenery(tm, scenery, spinners, bobbers);
  }

  return scenery;
}

function buildSolarScenery(
  tm: TrackMath,
  scenery: THREE.Group,
  spinners: AnimatedSpinner[],
  bobbers: AnimatedBobber[],
): void {
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
  const leafMats = [
    new THREE.MeshLambertMaterial({ color: 0x16a34a }),
    new THREE.MeshLambertMaterial({ color: 0x22c55e }),
    new THREE.MeshLambertMaterial({ color: 0xf472b6 }), // cherry blossom accent trees!
  ];

  // Lush varied trees (round oak clusters + tall pines) kept cleanly outside guardrails
  for (let i = 0; i < tm.sampleCount; i += 12) {
    const s = tm.samples[i];
    for (const side of [-1, 1] as const) {
      const dist = s.width * 0.5 + 15 + ((i * 11) % 26);
      const pos = s.position.clone().addScaledVector(s.right, side * dist);
      const tree = new THREE.Group();
      tree.position.set(pos.x, 0, pos.z);
      const sc = 0.9 + (i % 4) * 0.25;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 3.6 * sc, 7), trunkMat);
      trunk.position.y = 1.8 * sc;
      tree.add(trunk);

      if (i % 24 === 0) {
        // Multi-puff leafy/blossom tree
        const mat = leafMats[i % 36 === 0 ? 2 : 1];
        for (const [ox, oy, oz, r] of [
          [0, 5.0, 0, 2.5],
          [-1.3, 4.3, 0.6, 1.8],
          [1.3, 4.4, -0.5, 1.8],
        ]) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * sc, 1), mat);
          puff.position.set(ox * sc, oy * sc, oz * sc);
          tree.add(puff);
        }
      } else {
        // Layered 2-tier pine tree
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.8 * sc, 5.0 * sc, 7), leafMats[0]);
        c1.position.y = 4.6 * sc;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.1 * sc, 4.2 * sc, 7), leafMats[1]);
        c2.position.y = 6.8 * sc;
        tree.add(c1, c2);
      }
      scenery.add(tree);
    }
  }

  // Cheering Festival Grandstands with colorful spectators & flags!
  for (const [t, side] of [
    [0.03, -1],
    [0.95, 1],
    [0.64, 1],
  ] as const) {
    const s = tm.getSampleAtT(t);
    const stand = new THREE.Group();
    const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 11.5));
    stand.position.set(pos.x, pos.y, pos.z);
    stand.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z) + (side === 1 ? -Math.PI / 2 : Math.PI / 2);

    const frameMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0xe63946 });
    const crowdColors = [0xfacc15, 0x38bdf8, 0xef4444, 0x22c55e, 0xe879f9, 0xffffff];

    for (let tier = 0; tier < 3; tier++) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 2.6), frameMat);
      bench.position.set(0, 0.7 + tier * 1.45, -tier * 2.3);
      stand.add(bench);
      for (let c = -11; c <= 11; c += 2.2) {
        const fan = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 6, 6),
          new THREE.MeshBasicMaterial({ color: crowdColors[Math.abs(Math.round(c + tier)) % crowdColors.length] }),
        );
        fan.position.set(c, 1.85 + tier * 1.45, -tier * 2.3);
        stand.add(fan);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(30, 0.6, 9.5), roofMat);
    roof.position.set(0, 7.6, -2.5);
    roof.rotation.x = 0.16;
    stand.add(roof);
    scenery.add(stand);
  }

  // Giant Rotating Festival Ferris Wheel in the central park infield!
  const ferrisBase = new THREE.Group();
  ferrisBase.position.set(175, 0, 20);
  const legMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  for (const zOff of [-3.5, 3.5]) {
    for (const xTilt of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 40, 8), legMat);
      leg.position.set(xTilt * 9, 19, zOff);
      leg.rotation.z = xTilt * 0.24;
      ferrisBase.add(leg);
    }
  }
  const wheelRotor = new THREE.Group();
  wheelRotor.position.set(0, 36, 0);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(26, 0.85, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  wheelRotor.add(rim);
  const cabinColors = [0xef4444, 0x38bdf8, 0x22c55e, 0xe879f9, 0xf97316];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 52, 6), legMat);
    spoke.rotation.z = a;
    if (i < 5) wheelRotor.add(spoke);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 3.2, 3.2),
      new THREE.MeshLambertMaterial({ color: cabinColors[i % cabinColors.length] }),
    );
    cabin.position.set(Math.cos(a) * 26, Math.sin(a) * 26, 0);
    wheelRotor.add(cabin);
  }
  ferrisBase.add(wheelRotor);
  scenery.add(ferrisBase);
  spinners.push({ obj: wheelRotor, axis: 'z', speed: 0.35 });

  // Multi-part Hot-Air Balloons WITH wicker baskets & suspension ropes, bobbing in the sky!
  const bColors = [0xef4444, 0xfacc15, 0x3b82f6, 0xec4899, 0x22c55e, 0xf97316];
  const basketMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const balloonGroup = new THREE.Group();
    const baseY = 62 + (i % 3) * 18;
    balloonGroup.position.set(175 + Math.cos(a) * 270, baseY, 25 + Math.sin(a) * 270);

    const envMesh = new THREE.Mesh(
      new THREE.SphereGeometry(10.5, 14, 12),
      new THREE.MeshLambertMaterial({ color: bColors[i % bColors.length] }),
    );
    envMesh.scale.set(1, 1.18, 1);
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(10.3, 1.1, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    stripe.rotation.x = Math.PI / 2;
    const basket = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.2), basketMat);
    basket.position.y = -15.5;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.8, 6.5, 4, 1, true), ropeMat);
    rope.position.y = -11.2;
    balloonGroup.add(envMesh, stripe, rope, basket);
    scenery.add(balloonGroup);
    bobbers.push({ obj: balloonGroup, baseY, amp: 3.5, phase: i * 0.9 });
  }

  // Rolling horizon mountains & fluffy 3D clouds
  const hillMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(68 + (i % 3) * 24, 1), hillMat);
    hill.scale.set(1.4, 0.75, 1.2);
    hill.position.set(175 + Math.cos(a) * 560, 12, 25 + Math.sin(a) * 560);
    scenery.add(hill);

    if (i % 2 === 0) {
      const cg = new THREE.Group();
      cg.position.set(175 + Math.cos(a + 0.2) * 420, 105 + (i % 3) * 20, 25 + Math.sin(a + 0.2) * 420);
      for (const [ox, oy, r] of [
        [0, 0, 15],
        [-13, -3, 11],
        [13, -3, 11],
      ]) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cloudMat);
        p.position.set(ox, oy, 0);
        cg.add(p);
      }
      scenery.add(cg);
    }
  }
}

function buildCanyonScenery(
  tm: TrackMath,
  scenery: THREE.Group,
  spinners: AnimatedSpinner[],
): void {
  const mesaMat = new THREE.MeshLambertMaterial({ color: 0x9a3412 });
  const strataMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
  const archMat = new THREE.MeshLambertMaterial({ color: 0xb45309 });
  const cactusMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const boneMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });

  // Stepped Red-Rock Mesas & Multi-Armed Saguaro Cacti!
  for (let i = 0; i < tm.sampleCount; i += 16) {
    const s = tm.samples[i];
    const side = i % 32 === 0 ? -1 : 1;
    const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 24 + (i % 18)));
    const h = 28 + (i % 26);
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(9, 16, h, 7), mesaMat);
    mesa.position.set(pos.x, h * 0.5 - 1, pos.z);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.5, 3.5, 7), strataMat);
    band.position.set(pos.x, h * 0.62, pos.z);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 2.8, 7), strataMat);
    cap.position.set(pos.x, h - 1, pos.z);
    scenery.add(mesa, band, cap);

    // Multi-armed Saguaro Cactus on the opposite roadside
    const cPos = s.position.clone().addScaledVector(s.right, -side * (s.width * 0.5 + 11 + (i % 7)));
    const saguaro = new THREE.Group();
    saguaro.position.set(cPos.x, 0, cPos.z);
    saguaro.rotation.y = i * 0.7;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 6.2, 7), cactusMat);
    trunk.position.y = 3.1;
    const armL1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.8, 6), cactusMat);
    armL1.rotation.z = Math.PI / 2;
    armL1.position.set(-0.9, 3.4, 0);
    const armL2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.1, 6), cactusMat);
    armL2.position.set(-1.7, 4.3, 0);
    const armR1 = armL1.clone();
    armR1.position.set(0.9, 2.6, 0);
    const armR2 = armL2.clone();
    armR2.position.set(1.7, 3.6, 0);
    saguaro.add(trunk, armL1, armL2, armR1, armR2);
    scenery.add(saguaro);
  }

  // CURIOUS LANDMARK: Giant Dinosaur Ribcage Fossil Tunnel arching right over the road!
  for (let r = 0; r < 7; r++) {
    const t = 0.28 + r * 0.012;
    const s = tm.getSampleAtT(t);
    const ribArch = new THREE.Group();
    ribArch.position.copy(s.position);
    ribArch.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    const radius = s.width * 0.68;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.75, 7, 16, Math.PI), boneMat);
    const vertebra = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.6), boneMat);
    vertebra.position.set(0, radius + 0.5, 0);
    ribArch.add(rib, vertebra);
    scenery.add(ribArch);
  }

  // Natural Canyon Stone Arches + Western Desert Windmill Pump
  for (const t of [0.16, 0.72]) {
    const s = tm.getSampleAtT(t);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.85, 3.2, 7, 14, Math.PI), archMat);
    arch.position.copy(s.position);
    arch.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    scenery.add(arch);
  }

  const mill = new THREE.Group();
  mill.position.set(155, 0, 45);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 4.5, 28, 4, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x78350f, wireframe: false }),
  );
  tower.position.y = 14;
  const blades = new THREE.Group();
  blades.position.set(0, 27, 2.2);
  for (let b = 0; b < 6; b++) {
    const vane = new THREE.Mesh(new THREE.BoxGeometry(1.1, 14, 0.25), boneMat);
    vane.rotation.z = (b / 6) * Math.PI;
    blades.add(vane);
  }
  mill.add(tower, blades);
  scenery.add(mill);
  spinners.push({ obj: blades, axis: 'z', speed: 1.8 });

  // Glowing Sunset Sun Disc on the western horizon
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(52, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  sunDisc.position.set(520, 130, -420);
  scenery.add(sunDisc);
}

function buildNeonScenery(tm: TrackMath, scenery: THREE.Group): void {
  const towerMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const pinkMat = new THREE.MeshBasicMaterial({ color: 0xec4899 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const limeMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const containerMats = [
    new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
    new THREE.MeshLambertMaterial({ color: 0xe11d48 }),
    new THREE.MeshLambertMaterial({ color: 0xd97706 }),
    new THREE.MeshLambertMaterial({ color: 0x16a34a }),
  ];

  // Cyberpunk Skyscrapers + Harbor Shipping Container Stacks kept safely outside guardrails
  for (let i = 0; i < tm.sampleCount; i += 14) {
    const s = tm.samples[i];
    for (const side of [-1, 1] as const) {
      const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 22 + (i % 18)));
      const h = 28 + ((i * 7) % 52);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(11, h, 11), towerMat);
      tower.position.set(pos.x, h * 0.5 - 2, pos.z);
      const stripMat = i % 28 === 0 ? cyanMat : i % 21 === 0 ? pinkMat : i % 14 === 0 ? goldMat : limeMat;
      const strip1 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.1, 11.5), stripMat);
      strip1.position.set(pos.x, h - 4, pos.z);
      const strip2 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.7, 11.5), stripMat);
      strip2.position.set(pos.x, h * 0.55, pos.z);
      scenery.add(tower, strip1, strip2);

      // Colorful stacked cargo containers closer to dockside
      if (i % 28 === 0) {
        const cPos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 10.5));
        for (let st = 0; st < 2; st++) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 8.2), containerMats[(i + st) % 4]);
          box.position.set(cPos.x, 1.5 + st * 3.25, cPos.z);
          box.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
          scenery.add(box);
        }
      }
    }
  }

  // Towering Harbor Gantry Cranes overhanging the docks!
  const craneMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
  for (const t of [0.20, 0.44, 0.84]) {
    const s = tm.getSampleAtT(t);
    const crane = new THREE.Group();
    const pos = s.position.clone().addScaledVector(s.right, -(s.width * 0.5 + 14));
    crane.position.set(pos.x, 0, pos.z);
    crane.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 36, 2.2), craneMat);
    leg1.position.set(0, 18, -5);
    const leg2 = leg1.clone();
    leg2.position.z = 5;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(38, 2.4, 3.2), craneMat);
    boom.position.set(14, 35, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), pinkMat);
    beacon.position.set(32, 36.8, 0);
    crane.add(leg1, leg2, boom, beacon);
    scenery.add(crane);
  }

  // Moored Neon Cyber-Cargo Ships floating in the harbor water!
  for (const [sx, sz, rot] of [
    [165, -75, 0.3],
    [210, 120, -0.5],
  ]) {
    const ship = new THREE.Group();
    ship.position.set(sx, -1.5, sz);
    ship.rotation.y = rot;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 56), towerMat);
    hull.position.y = 3.5;
    const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.8, 56.6), cyanMat);
    neonTrim.position.y = 6.2;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 12), towerMat);
    bridge.position.set(0, 12, 16);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(14.4, 2.2, 12.4), goldMat);
    bridgeGlass.position.set(0, 15, 16);
    ship.add(hull, neonTrim, bridge, bridgeGlass);
    scenery.add(ship);
  }
}

function buildSkywayScenery(
  tm: TrackMath,
  scenery: THREE.Group,
  spinners: AnimatedSpinner[],
  bobbers: AnimatedBobber[],
): void {
  // Multi-puff 3D cloud clusters floating cleanly beneath and outside the celestial track
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.82 });
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const isOuterHigh = i % 6 === 0;
    const r = isOuterHigh ? 340 + (i % 3) * 45 : 85 + (i % 5) * 62;
    const y = isOuterHigh ? 24 + (i % 3) * 12 : -26 + (i % 4) * 5.5;
    const cluster = new THREE.Group();
    cluster.position.set(175 + Math.cos(angle) * r, y, 20 + Math.sin(angle) * r);
    const main = new THREE.Mesh(new THREE.SphereGeometry(14 + (i % 4) * 3, 9, 7), cloudMat);
    main.scale.set(1.9, 0.55, 1.3);
    const side = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), cloudMat);
    side.position.set(12, -2, 4);
    cluster.add(main, side);
    scenery.add(cluster);
  }

  // Giant Rotating Golden Celestial Gyroscope Rings around the highway!
  const goldRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const cyanRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const [idx, t] of [0.18, 0.48, 0.76].entries()) {
    const s = tm.getSampleAtT(t);
    const gyroWrap = new THREE.Group();
    gyroWrap.position.copy(s.position);
    gyroWrap.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);

    const outer = new THREE.Mesh(new THREE.TorusGeometry(s.width * 1.15, 0.85, 8, 28), goldRingMat);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(s.width * 0.96, 0.55, 8, 24), cyanRingMat);
    gyroWrap.add(outer, inner);
    scenery.add(gyroWrap);
    spinners.push({ obj: outer, axis: 'z', speed: 0.65 * (idx % 2 === 0 ? 1 : -1) });
    spinners.push({ obj: inner, axis: 'z', speed: -1.05 * (idx % 2 === 0 ? 1 : -1) });
  }

  // Floating Crystal Citadels / Spires bobbing gently beside the Star Road
  const crystalMats = [
    new THREE.MeshLambertMaterial({ color: 0x38bdf8, emissive: 0x0284c7 }),
    new THREE.MeshLambertMaterial({ color: 0xe879f9, emissive: 0x86198f }),
    new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0xa16207 }),
  ];
  for (let i = 0; i < 12; i++) {
    const s = tm.getSampleAtT(i / 12);
    const side = i % 2 === 0 ? -1 : 1;
    const pos = s.position.clone().addScaledVector(s.right, side * (s.width * 0.5 + 28 + (i % 3) * 10));
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(7 + (i % 3) * 2.5, 0), crystalMats[i % 3]);
    spire.scale.set(0.7, 2.2, 0.7);
    const baseY = pos.y + 4 + (i % 3) * 6;
    spire.position.set(pos.x, baseY, pos.z);
    scenery.add(spire);
    bobbers.push({ obj: spire, baseY, amp: 3.2, phase: i * 0.8 });
    spinners.push({ obj: spire, axis: 'y', speed: 0.5 });
  }

  // Giant Ringed Planet + Starfield
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(58, 18, 14),
    new THREE.MeshLambertMaterial({ color: 0x6366f1, emissive: 0x312e81 }),
  );
  planet.position.set(460, 145, -360);
  const planetRing = new THREE.Mesh(
    new THREE.TorusGeometry(96, 6.5, 6, 36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  planetRing.position.copy(planet.position);
  planetRing.rotation.set(1.1, 0.4, 0.2);
  scenery.add(planet, planetRing);

  const starPos: number[] = [];
  for (let i = 0; i < 650; i++) {
    starPos.push(175 + (Math.random() - 0.5) * 1500, -40 + Math.random() * 420, 20 + (Math.random() - 0.5) * 1500);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scenery.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfef08a, size: 2.8 })));
}
