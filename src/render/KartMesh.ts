import * as THREE from 'three';
import type { KartState } from '../game/KartPhysics';

export interface KartPalette {
  primary: number;
  secondary: number;
  helmet: number;
}

const DEFAULT_PALETTE: KartPalette = {
  primary: 0xe63946, // Volt Red
  secondary: 0xf8fafc, // White
  helmet: 0xf8fafc,
};

export class KartMesh {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly frontWheelPivots: THREE.Group[] = [];
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private readonly driverHead: THREE.Group;
  private readonly flameLeft: THREE.Mesh;
  private readonly flameRight: THREE.Mesh;
  private readonly sparkGlowLeft: THREE.Mesh;
  private readonly sparkGlowRight: THREE.Mesh;
  private readonly gliderGroup = new THREE.Group();
  private readonly trickRing: THREE.Mesh;
  private gliderOpen = 0;
  private wheelSpin = 0;

  constructor(palette: KartPalette = DEFAULT_PALETTE) {
    this.root.add(this.bodyGroup);

    const primaryMat = new THREE.MeshLambertMaterial({ color: palette.primary });
    const secondaryMat = new THREE.MeshLambertMaterial({ color: palette.secondary });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });

    // Lower chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 2.5), primaryMat);
    chassis.position.set(0, 0.45, 0);
    chassis.castShadow = true;
    this.bodyGroup.add(chassis);

    // Tapered nose cone
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.9), secondaryMat);
    nose.position.set(0, 0.48, -1.45);
    nose.castShadow = true;
    this.bodyGroup.add(nose);

    // Side pods
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 1.3), secondaryMat);
      pod.position.set(side * 0.85, 0.46, 0.1);
      pod.castShadow = true;
      this.bodyGroup.add(pod);
    }

    // Rear spoiler
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.12, 0.42), primaryMat);
    spoilerWing.position.set(0, 1.18, 1.15);
    spoilerWing.castShadow = true;
    this.bodyGroup.add(spoilerWing);

    for (const side of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.2), darkMat);
      strut.position.set(side, 0.9, 1.12);
      this.bodyGroup.add(strut);
    }

    // Procedural Hang Glider (pops open above chassis on Blue Glider Pads)
    this.gliderGroup.position.set(0, 2.35, 0.35);
    this.gliderGroup.scale.setScalar(0.001);
    this.gliderGroup.visible = false;
    const wingMat = new THREE.MeshLambertMaterial({ color: palette.primary, side: THREE.DoubleSide });
    const wingAccentMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.65), wingMat);
    leftWing.position.set(-1.05, 0.05, 0);
    leftWing.rotation.z = 0.12;
    leftWing.rotation.y = 0.18;
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.65), wingMat);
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

    // Radial Rainbow Trick Ring (expands on Trick Boost)
    this.trickRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.14, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 }),
    );
    this.trickRing.position.set(0, 1.0, 0);
    this.trickRing.visible = false;
    this.bodyGroup.add(this.trickRing);

    // Dual exhaust pipes + boost flames
    const pipeGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.55, 8);
    pipeGeo.rotateX(Math.PI / 2);
    const flameGeo = new THREE.ConeGeometry(0.18, 1.05, 6);
    flameGeo.rotateX(Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const leftPipe = new THREE.Mesh(pipeGeo, darkMat);
    leftPipe.position.set(-0.38, 0.56, 1.38);
    const rightPipe = leftPipe.clone();
    rightPipe.position.x = 0.38;
    this.bodyGroup.add(leftPipe, rightPipe);

    this.flameLeft = new THREE.Mesh(flameGeo, flameMat);
    this.flameLeft.position.set(-0.38, 0.56, 2.02);
    this.flameLeft.visible = false;
    this.flameRight = new THREE.Mesh(flameGeo, flameMat.clone());
    this.flameRight.position.set(0.38, 0.56, 2.02);
    this.flameRight.visible = false;
    this.bodyGroup.add(this.flameLeft, this.flameRight);

    // Rear tire drift charge glow halos (MK8D blue / orange / purple indicator)
    const glowGeo = new THREE.OctahedronGeometry(0.38, 0);
    this.sparkGlowLeft = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    this.sparkGlowLeft.position.set(-1.02, 0.26, 1.15);
    this.sparkGlowLeft.visible = false;
    this.sparkGlowRight = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    this.sparkGlowRight.position.set(1.02, 0.26, 1.15);
    this.sparkGlowRight.visible = false;
    this.bodyGroup.add(this.sparkGlowLeft, this.sparkGlowRight);

    // Stylized low-poly driver
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.65, 0.5), primaryMat);
    torso.position.set(0, 0.96, 0.18);
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    this.driverHead = new THREE.Group();
    this.driverHead.position.set(0, 1.48, 0.14);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8),
      new THREE.MeshLambertMaterial({ color: palette.helmet }),
    );
    helmet.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.18, 0.22),
      new THREE.MeshLambertMaterial({ color: 0x0f172a }),
    );
    visor.position.set(0, 0.03, -0.25);
    this.driverHead.add(helmet, visor);
    this.bodyGroup.add(this.driverHead);

    // 4 wheels (front steering pivots + rear wider tires)
    const wheelConfigs = [
      { x: -0.92, z: -0.92, front: true, r: 0.34, w: 0.28 },
      { x: 0.92, z: -0.92, front: true, r: 0.34, w: 0.28 },
      { x: -0.98, z: 0.85, front: false, r: 0.4, w: 0.36 },
      { x: 0.98, z: 0.85, front: false, r: 0.4, w: 0.36 },
    ];

    for (const cfg of wheelConfigs) {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, cfg.r, cfg.z);

      const tireGeo = new THREE.CylinderGeometry(cfg.r, cfg.r, cfg.w, 12);
      tireGeo.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(tireGeo, tireMat);
      wheel.castShadow = true;

      const rimGeo = new THREE.CylinderGeometry(cfg.r * 0.55, cfg.r * 0.55, cfg.w + 0.02, 8);
      rimGeo.rotateZ(Math.PI / 2);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheel.add(rim);

      pivot.add(wheel);
      this.bodyGroup.add(pivot);
      this.wheelMeshes.push(wheel);
      if (cfg.front) this.frontWheelPivots.push(pivot);
    }
  }

  public sync(state: KartState, dt: number): void {
    this.root.position.copy(state.position);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = state.moveYaw;
    this.root.rotation.x = state.roadPitch;
    this.root.rotation.z = state.roadRoll;

    // Spinout visual rotation or real 2-vector drift slip angle (bodyYaw - moveYaw)
    if (state.spinoutTimer > 0) {
      this.bodyGroup.rotation.y += dt * 15;
    } else {
      this.bodyGroup.rotation.y = state.visualYawOffset;
    }

    // Airborne Trick flip OR glider pitch OR subtle MK8D hop/boost nose pitch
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

    // Smooth Glider wing open/close animation
    const targetGlider = state.gliding ? 1 : 0;
    this.gliderOpen = THREE.MathUtils.lerp(this.gliderOpen, targetGlider, Math.min(1, dt * 12));
    this.gliderGroup.visible = this.gliderOpen > 0.04;
    if (this.gliderGroup.visible) {
      this.gliderGroup.scale.setScalar(this.gliderOpen);
      this.gliderGroup.rotation.z = -state.steerVisual * 0.28;
    }

    // Radial Rainbow Trick Ring expansion & color cycle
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

    // EMP shrink scale (0.65x) + subtle suspension squash on hop/ramp landing
    const baseScale = state.empTimer > 0 ? 0.65 : 1.0;
    const curScale = THREE.MathUtils.lerp(this.root.scale.x, baseScale, Math.min(1, dt * 10));
    const squashY = 1 - state.landingSquash * 0.16;
    const stretchXZ = 1 + state.landingSquash * 0.08;
    this.root.scale.set(curScale * stretchXZ, curScale * squashY, curScale * stretchXZ);

    // Hyper Star rainbow glow on kart materials
    const starActive = state.starTimer > 0;
    const rainbowHue = (performance.now() * 0.0025) % 1;
    this.bodyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshLambertMaterial) {
        if (starActive) {
          obj.material.emissive.setHSL(rainbowHue, 1, 0.42);
        } else if (obj.material.emissive.getHex() !== 0) {
          obj.material.emissive.setHex(0x000000);
        }
      }
    });

    // Dynamic body & driver lean into turns (stronger in drift and gliding)
    const driftRoll = state.driftDir !== 0 ? -state.driftDir * 0.16 : 0;
    const glideRoll = state.gliding ? -state.steerVisual * 0.22 : 0;
    const targetRoll = -state.steerVisual * 0.1 + driftRoll + glideRoll;
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, targetRoll, dt * 12);
    this.driverHead.rotation.y = -state.steerVisual * 0.48;
    this.driverHead.rotation.z = -state.steerVisual * 0.22;

    if (state.stallTimer > 0) {
      this.bodyGroup.position.x = (Math.random() - 0.5) * 0.1;
    } else {
      this.bodyGroup.position.x = 0;
    }

    // Rear tire glowing charge orbs during drift (level 1 Blue, 2 Orange, 3 Intense Purple/Magenta)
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

    // Steer front wheels and spin all wheels
    for (const p of this.frontWheelPivots) {
      p.rotation.y = -state.steerVisual * 0.45;
    }
    this.wheelSpin -= state.speed * dt * 2.4;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }

    // Exhaust boost flames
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

    // Blinking visibility during respawn / invulnerability
    if (state.respawnTimer > 0) {
      this.root.visible = Math.floor(state.respawnTimer * 12) % 2 === 0;
    } else if (state.invulnerableTimer > 0 && !starActive) {
      this.root.visible = Math.floor(state.invulnerableTimer * 16) % 2 === 0;
    } else {
      this.root.visible = true;
    }
  }
}
