import * as THREE from 'three';
import type { KartState } from '../game/KartPhysics';
import { getCharacterFaceTexture } from '../ui/CharacterPortraits';

export type VehicleBodyStyle = 'kart' | 'bike' | 'quad';
export type WheelStyle = 'standard' | 'slick' | 'monster';

export interface VehicleConfig {
  bodyStyle: VehicleBodyStyle;
  wheelStyle: WheelStyle;
  gliderColor: number;
}

export const DEFAULT_VEHICLE_CONFIG: VehicleConfig = {
  bodyStyle: 'kart',
  wheelStyle: 'standard',
  gliderColor: 0x38bdf8,
};

export interface KartPalette {
  primary: number;
  secondary: number;
  helmet: number;
}

const DEFAULT_PALETTE: KartPalette = {
  primary: 0xe63946,
  secondary: 0xf8fafc,
  helmet: 0xf8fafc,
};

export class KartMesh {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly frontWheelPivots: THREE.Group[] = [];
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private readonly driverHead: THREE.Group;
  private readonly steeringGroup = new THREE.Group();
  private readonly flameLeft: THREE.Mesh;
  private readonly flameRight: THREE.Mesh;
  private readonly sparkGlowLeft: THREE.Mesh;
  private readonly sparkGlowRight: THREE.Mesh;
  private readonly gliderGroup = new THREE.Group();
  private readonly trickRing: THREE.Mesh;
  private readonly isBike: boolean;
  private gliderOpen = 0;
  private wheelSpin = 0;
  private cheerPhase = 0;

  constructor(
    palette: KartPalette = DEFAULT_PALETTE,
    config: VehicleConfig = DEFAULT_VEHICLE_CONFIG,
    charId = 'volt',
  ) {
    this.root.add(this.bodyGroup);
    this.isBike = config.bodyStyle === 'bike';

    const primaryMat = new THREE.MeshLambertMaterial({ color: palette.primary });
    const secondaryMat = new THREE.MeshLambertMaterial({ color: palette.secondary });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x182232 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const rimMat = new THREE.MeshLambertMaterial({
      color: config.wheelStyle === 'slick' ? 0xfacc15 : config.wheelStyle === 'monster' ? 0xf97316 : 0xe2e8f0,
    });

    // Sleeker multi-part chassis according to bodyStyle: kart | bike | quad
    if (config.bodyStyle === 'bike') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 2.2), primaryMat);
      frame.position.set(0, 0.56, 0.05);
      frame.castShadow = true;
      const noseCowling = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 6), secondaryMat);
      noseCowling.rotation.x = -Math.PI / 2 + 0.22;
      noseCowling.position.set(0, 0.72, -1.25);
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.32, 0.45),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }),
      );
      windshield.position.set(0, 0.98, -0.92);
      windshield.rotation.x = 0.45;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), headlightMat);
      lamp.position.set(0, 0.68, -1.62);
      this.bodyGroup.add(frame, noseCowling, windshield, lamp);
    } else if (config.bodyStyle === 'quad') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.46, 2.45), primaryMat);
      body.position.set(0, 0.62, 0);
      body.castShadow = true;
      const bullbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.85, 8), darkMat);
      bullbar.rotation.z = Math.PI / 2;
      bullbar.position.set(0, 0.58, -1.38);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.28, 0.98), secondaryMat);
      hood.position.set(0, 0.9, -0.62);
      hood.rotation.x = 0.12;
      const rollbar = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 6, 12, Math.PI), darkMat);
      rollbar.position.set(0, 0.92, 0.74);
      for (const sx of [-0.52, 0.52]) {
        const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 10), headlightMat);
        spot.rotation.x = Math.PI / 2;
        spot.position.set(sx, 0.74, -1.34);
        this.bodyGroup.add(spot);
      }
      this.bodyGroup.add(body, bullbar, hood, rollbar);
    } else {
      // Sleek Aero Kart
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 2.35), primaryMat);
      chassis.position.set(0, 0.44, 0.05);
      chassis.castShadow = true;
      const noseCone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.64, 1.05, 6), secondaryMat);
      noseCone.rotation.x = -Math.PI / 2;
      noseCone.scale.set(1.15, 1, 0.48);
      noseCone.position.set(0, 0.45, -1.35);
      const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.09, 0.38), primaryMat);
      frontWing.position.set(0, 0.3, -1.68);
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 1.35, 8), secondaryMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(side * 0.82, 0.46, 0.1);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), headlightMat);
        lamp.position.set(side * 0.42, 0.52, -1.52);
        this.bodyGroup.add(pod, lamp);
      }
      const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.11, 0.44), secondaryMat);
      spoilerWing.position.set(0, 1.2, 1.15);
      spoilerWing.rotation.x = -0.14;
      for (const side of [-0.55, 0.55]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.18), darkMat);
        strut.position.set(side, 0.9, 1.12);
        this.bodyGroup.add(strut);
      }
      this.bodyGroup.add(chassis, noseCone, frontWing, spoilerWing);
    }

    // Steering Wheel / Handlebars + Gloved Hands
    const seatY = config.bodyStyle === 'quad' ? 1.12 : 0.96;
    this.steeringGroup.position.set(0, seatY + 0.14, -0.46);
    if (config.bodyStyle === 'bike') {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.98, 8), darkMat);
      bar.rotation.z = Math.PI / 2;
      this.steeringGroup.add(bar);
    } else {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.45, 8), darkMat);
      column.rotation.x = -0.65;
      column.position.set(0, -0.14, -0.12);
      const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14), darkMat);
      wheelRing.rotation.x = -0.55;
      this.steeringGroup.add(column, wheelRing);
    }
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const handX = config.bodyStyle === 'bike' ? 0.42 : 0.22;
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.54, 7), secondaryMat);
      arm.position.set(sx * (handX + 0.08), -0.02, 0.28);
      arm.rotation.x = 1.25;
      arm.rotation.z = sx * 0.22;
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), gloveMat);
      glove.position.set(sx * handX, 0.02, 0.02);
      this.steeringGroup.add(arm, glove);
    }
    this.bodyGroup.add(this.steeringGroup);

    // Stylized Driver Torso & Expressive 3D Character Head with Face
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.34, 0.62, 10), primaryMat);
    torso.position.set(0, seatY, 0.2);
    torso.castShadow = true;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 12), secondaryMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, seatY + 0.28, 0.18);
    this.bodyGroup.add(torso, collar);

    this.driverHead = new THREE.Group();
    this.driverHead.position.set(0, seatY + 0.58, 0.16);
    this.buildExpressiveHead(charId, palette);
    this.bodyGroup.add(this.driverHead);

    // Procedural Hang Glider (stowed until deployed!)
    this.gliderGroup.position.set(0, 2.4, 0.35);
    this.gliderGroup.scale.setScalar(0.001);
    this.gliderGroup.visible = false;
    const wingMat = new THREE.MeshLambertMaterial({ color: config.gliderColor, side: THREE.DoubleSide });
    const wingAccentMat = new THREE.MeshLambertMaterial({ color: palette.secondary, side: THREE.DoubleSide });
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 1.65), wingMat);
    leftWing.position.set(-1.05, 0.05, 0);
    leftWing.rotation.z = 0.12;
    leftWing.rotation.y = 0.18;
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.08, 1.65), wingMat);
    rightWing.position.set(1.05, 0.05, 0);
    rightWing.rotation.z = -0.12;
    rightWing.rotation.y = -0.18;
    const centerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.85), wingAccentMat);
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), darkMat);
    poleL.position.set(-0.45, -0.72, 0.1);
    poleL.rotation.z = 0.22;
    const poleR = poleL.clone();
    poleR.position.x = 0.45;
    poleR.rotation.z = -0.22;
    this.gliderGroup.add(leftWing, rightWing, centerPanel, poleL, poleR);
    this.bodyGroup.add(this.gliderGroup);

    // Radial Rainbow Trick Ring
    this.trickRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.14, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
    );
    this.trickRing.position.set(0, 1.0, 0);
    this.trickRing.visible = false;
    this.bodyGroup.add(this.trickRing);

    // Exhaust pipes + boost flames
    const pipeGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.58, 8);
    pipeGeo.rotateX(Math.PI / 2);
    const flameGeo = new THREE.ConeGeometry(0.19, 1.1, 6);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const exX = config.bodyStyle === 'bike' ? 0.22 : 0.38;
    const leftPipe = new THREE.Mesh(pipeGeo, rimMat);
    leftPipe.position.set(-exX, 0.58, 1.38);
    const rightPipe = leftPipe.clone();
    rightPipe.position.x = exX;
    this.bodyGroup.add(leftPipe, rightPipe);

    this.flameLeft = new THREE.Mesh(flameGeo, flameMat);
    this.flameLeft.position.set(-exX, 0.58, 2.04);
    this.flameLeft.visible = false;
    this.flameRight = new THREE.Mesh(flameGeo, flameMat.clone());
    this.flameRight.position.set(exX, 0.58, 2.04);
    this.flameRight.visible = false;
    this.bodyGroup.add(this.flameLeft, this.flameRight);

    // Rear tire drift charge glow halos
    const glowGeo = new THREE.OctahedronGeometry(0.38, 0);
    const glowX = config.bodyStyle === 'bike' ? 0.45 : 1.02;
    this.sparkGlowLeft = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    this.sparkGlowLeft.position.set(-glowX, 0.26, 1.15);
    this.sparkGlowLeft.visible = false;
    this.sparkGlowRight = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    this.sparkGlowRight.position.set(glowX, 0.26, 1.15);
    this.sparkGlowRight.visible = false;
    this.bodyGroup.add(this.sparkGlowLeft, this.sparkGlowRight);

    // Wheels with bright contrasting rims & racing sidewall stripe
    const rScale = config.wheelStyle === 'monster' ? 1.32 : config.wheelStyle === 'slick' ? 0.9 : 1.0;
    const wScale = config.wheelStyle === 'slick' ? 1.25 : config.wheelStyle === 'monster' ? 1.22 : 1.0;

    const wheelConfigs =
      config.bodyStyle === 'bike'
        ? [
            { x: 0, z: -1.12, front: true, r: 0.42 * rScale, w: 0.24 * wScale },
            { x: 0, z: 1.05, front: false, r: 0.44 * rScale, w: 0.30 * wScale },
          ]
        : [
            { x: config.bodyStyle === 'quad' ? -1.08 : -0.92, z: -0.92, front: true, r: 0.34 * rScale, w: 0.28 * wScale },
            { x: config.bodyStyle === 'quad' ? 1.08 : 0.92, z: -0.92, front: true, r: 0.34 * rScale, w: 0.28 * wScale },
            { x: config.bodyStyle === 'quad' ? -1.12 : -0.98, z: 0.85, front: false, r: 0.40 * rScale, w: 0.36 * wScale },
            { x: config.bodyStyle === 'quad' ? 1.12 : 0.98, z: 0.85, front: false, r: 0.40 * rScale, w: 0.36 * wScale },
          ];

    for (const cfg of wheelConfigs) {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, cfg.r, cfg.z);

      const tireGeo = new THREE.CylinderGeometry(cfg.r, cfg.r, cfg.w, 14);
      tireGeo.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(tireGeo, tireMat);
      wheel.castShadow = true;

      const rimGeo = new THREE.CylinderGeometry(cfg.r * 0.58, cfg.r * 0.58, cfg.w + 0.03, 8);
      rimGeo.rotateZ(Math.PI / 2);
      const rim = new THREE.Mesh(rimGeo, rimMat);

      const hubGeo = new THREE.CylinderGeometry(cfg.r * 0.22, cfg.r * 0.22, cfg.w + 0.06, 6);
      hubGeo.rotateZ(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, primaryMat);
      wheel.add(rim, hub);

      pivot.add(wheel);
      this.bodyGroup.add(pivot);
      this.wheelMeshes.push(wheel);
      if (cfg.front) this.frontWheelPivots.push(pivot);
    }
  }

  private buildExpressiveHead(charId: string, palette: KartPalette): void {
    const headBaseColor: Record<string, number> = {
      volt: 0xe63946,
      pip: 0xfacc15,
      kora: 0x15803d,
      nyx: 0x4c1d95,
      rex: 0xf97316,
      bram: 0x1d4ed8,
    };
    const skull = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 14, 12),
      new THREE.MeshLambertMaterial({ color: headBaseColor[charId] ?? palette.helmet }),
    );
    skull.castShadow = true;
    this.driverHead.add(skull);

    // Front expressive face plate (eyes, eyebrows, grin/beard/cyber-eyes!)
    const faceMat = new THREE.MeshBasicMaterial({ map: getCharacterFaceTexture(charId) });
    const faceGeo = new THREE.SphereGeometry(0.356, 14, 12, -Math.PI * 0.82, Math.PI * 0.64, Math.PI * 0.22, Math.PI * 0.58);
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    this.driverHead.add(faceMesh);

    // Character-specific 3D accessories visible from all angles (back, side & front!)
    if (charId === 'volt') {
      const brim = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.06, 0.28),
        new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
      );
      brim.position.set(0, 0.14, -0.32);
      brim.rotation.x = 0.12;
      const boltMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      for (const sx of [-0.36, 0.36]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), boltMat);
        wing.position.set(sx, 0.08, 0.05);
        wing.rotation.x = -0.7;
        wing.rotation.z = -sx * 0.4;
        this.driverHead.add(wing);
      }
      this.driverHead.add(brim);
    } else if (charId === 'pip') {
      const earMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      const tipMat = new THREE.MeshLambertMaterial({ color: 0x06b6d4 });
      for (const sx of [-0.23, 0.23]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 6), earMat);
        ear.position.set(sx, 0.38, 0.02);
        ear.rotation.z = -sx * 0.9;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), tipMat);
        tip.position.set(sx * 1.45, 0.54, 0.02);
        this.driverHead.add(ear, tip);
      }
    } else if (charId === 'kora') {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.048, 6, 16),
        new THREE.MeshLambertMaterial({ color: 0xa3e635 }),
      );
      band.rotation.x = Math.PI / 2 - 0.12;
      band.position.y = 0.12;
      const ponytail = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.46, 7),
        new THREE.MeshLambertMaterial({ color: 0x16a34a }),
      );
      ponytail.position.set(0, 0.1, 0.42);
      ponytail.rotation.x = 1.15;
      this.driverHead.add(band, ponytail);
    } else if (charId === 'nyx') {
      const hornMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
      for (const sx of [-0.22, 0.22]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.24), hornMat);
        fin.position.set(sx, 0.28, 0.08);
        fin.rotation.x = -0.45;
        this.driverHead.add(fin);
      }
    } else if (charId === 'rex') {
      const spikeMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      for (let i = 0; i < 3; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 5), spikeMat);
        const a = -0.25 + i * 0.6;
        spike.position.set(0, Math.cos(a) * 0.38, Math.sin(a) * 0.38);
        spike.rotation.x = a;
        this.driverHead.add(spike);
      }
    } else if (charId === 'bram') {
      const goldMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      for (const sx of [-0.36, 0.36]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), goldMat);
        horn.position.set(sx, 0.22, 0);
        horn.rotation.z = -sx * 1.6;
        this.driverHead.add(horn);
      }
      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 7), goldMat);
      beard.position.set(0, -0.24, -0.22);
      beard.rotation.x = Math.PI - 0.35;
      this.driverHead.add(beard);
    }
  }

  public sync(state: KartState, dt: number): void {
    this.cheerPhase += dt * 11;
    this.root.position.copy(state.position);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = state.moveYaw;
    this.root.rotation.x = state.roadPitch;
    this.root.rotation.z = state.roadRoll;

    if (state.spinoutTimer > 0) {
      this.bodyGroup.rotation.y += dt * 15;
    } else {
      this.bodyGroup.rotation.y = state.visualYawOffset;
    }

    if (state.trickSpin > 0.01) {
      this.bodyGroup.rotation.x = state.trickSpin;
    } else {
      const targetPitch = state.gliding
        ? state.gliderPitch
        : state.hopY > 0.02
          ? 0.14
          : state.boostTimer > 0
            ? 0.085
            : 0;
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, targetPitch, dt * 14);
    }

    const targetGlider = state.gliding ? 1 : 0;
    this.gliderOpen = THREE.MathUtils.lerp(this.gliderOpen, targetGlider, Math.min(1, dt * 12));
    this.gliderGroup.visible = this.gliderOpen > 0.04;
    if (this.gliderGroup.visible) {
      this.gliderGroup.scale.setScalar(this.gliderOpen);
      this.gliderGroup.rotation.z = -state.steerVisual * 0.28;
    }

    if (state.trickRingTimer > 0) {
      this.trickRing.visible = true;
      const p = 1 - state.trickRingTimer / 0.55;
      this.trickRing.scale.setScalar(0.6 + p * 2.4);
      this.trickRing.rotation.z += dt * 12;
      const mat = this.trickRing.material as THREE.MeshBasicMaterial;
      mat.color.setHSL((p * 1.4) % 1, 1, 0.58);
      mat.opacity = Math.max(0, (1 - p) * 0.95);
    } else {
      this.trickRing.visible = false;
    }

    const baseScale = state.empTimer > 0 ? 0.65 : 1.0;
    const curScale = THREE.MathUtils.lerp(this.root.scale.x, baseScale, Math.min(1, dt * 10));
    const squashY = 1 - state.landingSquash * 0.16;
    const stretchXZ = 1 + state.landingSquash * 0.08;
    this.root.scale.set(curScale * stretchXZ, curScale * squashY, curScale * stretchXZ);

    const starActive = state.starTimer > 0;
    const rainbowHue = (performance.now() * 0.0025) % 1;
    this.bodyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshLambertMaterial) {
        if (starActive) obj.material.emissive.setHSL(rainbowHue, 1, 0.42);
        else if (obj.material.emissive.getHex() !== 0) obj.material.emissive.setHex(0x000000);
      }
    });

    const leanScale = this.isBike ? 2.1 : 1.0;
    const driftRoll = state.driftDir !== 0 ? -state.driftDir * 0.16 * leanScale : 0;
    const glideRoll = state.gliding ? -state.steerVisual * 0.22 : 0;
    const targetRoll = -state.steerVisual * 0.1 * leanScale + driftRoll + glideRoll;
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, targetRoll, dt * 12);

    // Expressive driver head & steering animation
    this.steeringGroup.rotation.z = -state.steerVisual * 0.55;
    this.driverHead.rotation.y = -state.steerVisual * 0.52;
    this.driverHead.rotation.z = -state.steerVisual * 0.24;
    this.driverHead.rotation.x = state.boostTimer > 0 || state.trickRingTimer > 0 ? Math.sin(this.cheerPhase) * 0.18 : 0;

    this.bodyGroup.position.x = state.stallTimer > 0 ? (Math.random() - 0.5) * 0.1 : 0;

    const showGlow = state.driftDir !== 0 && state.driftLevel > 0 && state.respawnTimer <= 0;
    this.sparkGlowLeft.visible = showGlow;
    this.sparkGlowRight.visible = showGlow;
    if (showGlow) {
      const colors = [0xffffff, 0x38bdf8, 0xf97316, 0xd946ef];
      const baseScales = [0.5, 1.05, 1.45, 1.95];
      const col = colors[state.driftLevel];
      const pulse = baseScales[state.driftLevel] * (0.85 + Math.random() * 0.45);
      (this.sparkGlowLeft.material as THREE.MeshBasicMaterial).color.setHex(col);
      (this.sparkGlowRight.material as THREE.MeshBasicMaterial).color.setHex(col);
      this.sparkGlowLeft.scale.setScalar(pulse);
      this.sparkGlowRight.scale.setScalar(pulse);
      this.sparkGlowLeft.rotation.y += dt * 18;
      this.sparkGlowRight.rotation.y -= dt * 18;
    }

    for (const p of this.frontWheelPivots) p.rotation.y = -state.steerVisual * 0.45;
    this.wheelSpin -= state.speed * dt * 2.4;
    for (const w of this.wheelMeshes) w.rotation.x = this.wheelSpin;

    const boosting = state.boostTimer > 0 || starActive;
    this.flameLeft.visible = boosting;
    this.flameRight.visible = boosting;
    if (boosting) {
      const pulse = 0.95 + Math.random() * 0.65;
      this.flameLeft.scale.set(1.1, 1.1, pulse);
      this.flameRight.scale.set(1.1, 1.1, pulse);
      const color = starActive
        ? 0xfacc15
        : state.boostKind === 'mini3'
          ? 0xe879f9
          : state.boostKind === 'mini2'
            ? 0xf97316
            : 0x38bdf8;
      (this.flameLeft.material as THREE.MeshBasicMaterial).color.setHex(color);
      (this.flameRight.material as THREE.MeshBasicMaterial).color.setHex(color);
    }

    if (state.respawnTimer > 0) this.root.visible = Math.floor(state.respawnTimer * 12) % 2 === 0;
    else if (state.invulnerableTimer > 0 && !starActive) this.root.visible = Math.floor(state.invulnerableTimer * 16) % 2 === 0;
    else this.root.visible = true;
  }

  public setGliderPreview(open: boolean): void {
    this.gliderGroup.visible = open;
    this.gliderGroup.scale.setScalar(open ? 0.85 : 0.001);
    this.gliderGroup.rotation.x = open ? 0.12 : 0;
  }
}
