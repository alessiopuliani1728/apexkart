import * as THREE from 'three';
import type { KartState } from '../game/KartPhysics';
import type { TrackTheme } from '../data/tracks';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const BASE_FOV = 65;
const BOOST_FOV = 77;
const PARTICLE_POOL_SIZE = 72;

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly particles: Particle[] = [];
  private particleCursor = 0;
  private readonly camPos = new THREE.Vector3(0, 6, 12);
  private readonly camLook = new THREE.Vector3(0, 1.5, 0);
  private camYaw = 0;
  private initializedCamera = false;

  constructor(container: HTMLElement, theme: TrackTheme) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(theme.skyColor);
    this.scene.fog = new THREE.Fog(theme.fogColor, 260, 1050);

    this.camera = new THREE.PerspectiveCamera(
      BASE_FOV,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.2,
      1500,
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(theme.ambientColor, 0x3b5c3b, 0.88);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, 1.18);
    this.sunLight.position.set(170, 240, 120);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 780;
    const d = 340;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    this.initParticlePool();
    window.addEventListener('resize', this.onResize);
  }

  public applyTheme(theme: TrackTheme): void {
    this.scene.background = new THREE.Color(theme.skyColor);
    this.scene.fog = new THREE.Fog(theme.fogColor, 260, 1050);
    this.hemiLight.color.setHex(theme.ambientColor);
    this.sunLight.color.setHex(theme.sunColor);
  }

  public resetCamera(): void {
    this.initializedCamera = false;
  }

  private initParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.3 });
    }
  }

  private spawnParticle(pos: THREE.Vector3, vel: THREE.Vector3, colorHex: number, maxLife: number, scale = 1): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.mesh.position.copy(pos);
    p.mesh.scale.setScalar(scale);
    (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    p.mesh.visible = true;
    p.vel.copy(vel);
    p.life = maxLife;
    p.maxLife = maxLife;
  }

  public updateEffects(state: KartState, dt: number): void {
    // Emit bright MK8D drift sparks under rear wheels + big burst when tier upgrades
    if (state.driftDir !== 0 && state.respawnTimer <= 0) {
      const sparkColors = [0xe2e8f0, 0x38bdf8, 0xf97316, 0xe879f9];
      const color = sparkColors[state.driftLevel];
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);

      const burstCount = state.driftLevelJustUp > 0 ? 10 : 0;
      for (const side of [-0.98, 0.98]) {
        const wx = state.position.x + cos * side + sin * 0.95;
        const wz = state.position.z - sin * side + cos * 0.95;

        // Continuous sparks (denser & bigger at higher Mini-Turbo levels)
        const rate = state.driftLevel === 0 ? 0.55 : state.driftLevel === 1 ? 0.85 : 1.0;
        if (Math.random() <= rate) {
          const pos = new THREE.Vector3(wx, state.position.y + 0.2, wz);
          const vel = new THREE.Vector3(
            (Math.random() - 0.5) * 5 + sin * 7,
            2.2 + Math.random() * 3.0,
            (Math.random() - 0.5) * 5 + cos * 7,
          );
          const scale = state.driftLevel === 0 ? 0.85 : 1.15 + state.driftLevel * 0.35;
          this.spawnParticle(pos, vel, color, 0.3, scale);
        }

        // Tier-up flash burst (Blue / Orange / Purple)
        for (let b = 0; b < burstCount / 2; b++) {
          const pos = new THREE.Vector3(wx, state.position.y + 0.3, wz);
          const angle = Math.random() * Math.PI * 2;
          const vel = new THREE.Vector3(Math.cos(angle) * 7, 3.5 + Math.random() * 3, Math.sin(angle) * 7);
          this.spawnParticle(pos, vel, color, 0.38, 2.0);
        }
      }
    }

    // Emit exhaust boost & Hyper Star rainbow trail particles
    if ((state.boostTimer > 0 || state.starTimer > 0) && state.respawnTimer <= 0 && Math.random() < 0.85) {
      const sin = Math.sin(state.moveYaw);
      const cos = Math.cos(state.moveYaw);
      const pos = new THREE.Vector3(
        state.position.x + sin * 1.65 + (Math.random() - 0.5) * 0.7,
        state.position.y + 0.45 + Math.random() * 0.2,
        state.position.z + cos * 1.65 + (Math.random() - 0.5) * 0.7,
      );
      const vel = new THREE.Vector3(sin * 9 + (Math.random() - 0.5) * 3, 1.2 + Math.random() * 1.8, cos * 9 + (Math.random() - 0.5) * 3);
      const rainbow = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xe879f9];
      const col =
        state.starTimer > 0
          ? rainbow[Math.floor(Math.random() * rainbow.length)]
          : state.boostKind === 'mini3'
            ? 0xe879f9
            : state.boostKind === 'mini2'
              ? 0xf97316
              : 0x38bdf8;
      this.spawnParticle(pos, vel, col, 0.28, 1.35);
    }

    // Emit dark smoke during engine stall
    if (state.stallTimer > 0 && Math.random() < 0.7) {
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);
      const pos = new THREE.Vector3(
        state.position.x + sin * 1.4,
        state.position.y + 0.65,
        state.position.z + cos * 1.4,
      );
      const vel = new THREE.Vector3((Math.random() - 0.5) * 1.5, 2.4 + Math.random(), (Math.random() - 0.5) * 1.5);
      this.spawnParticle(pos, vel, 0x475569, 0.55, 2.0);
    }

    // Update active particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 7.5 * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, ratio));
    }
  }

  public updateCamera(state: KartState, lookBack: boolean, dt: number): void {
    const dirSign = lookBack ? -1 : 1;

    // Smoothly track true travel angle (moveYaw) with MK8D elastic lag during drift
    if (!this.initializedCamera || lookBack) {
      this.camYaw = state.moveYaw;
    } else {
      const yawDiff = Math.atan2(Math.sin(state.moveYaw - this.camYaw), Math.cos(state.moveYaw - this.camYaw));
      const yawFollow = state.driftDir !== 0 ? 5.8 : 9.5;
      this.camYaw += yawDiff * (1 - Math.exp(-yawFollow * dt));
    }

    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    const rightX = cos;
    const rightZ = -sin;

    // Subtle outward shift during drift so the sliding kart & rear sparks are framed cleanly
    const driftShift = !lookBack && state.driftDir !== 0 ? -state.driftDir * 1.15 : 0;
    const boostPull = state.boostTimer > 0 || state.starTimer > 0 ? 1.5 : 0;
    const followDist = lookBack ? 6.8 : 8.2 + boostPull + (state.gliding ? 1.4 : 0);
    const followHeight = lookBack ? 2.45 : 3.75 + (state.gliding ? 1.35 : 0);

    const desiredPos = new THREE.Vector3(
      state.position.x + sin * followDist * dirSign + rightX * driftShift,
      state.position.y + followHeight,
      state.position.z + cos * followDist * dirSign + rightZ * driftShift,
    );

    const desiredLook = new THREE.Vector3(
      state.position.x - sin * (lookBack ? -1.2 : 6.5) * dirSign,
      state.position.y + (lookBack ? 1.35 : 1.45),
      state.position.z - cos * (lookBack ? -1.2 : 6.5) * dirSign,
    );

    if (!this.initializedCamera || lookBack) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this.initializedCamera = true;
    } else {
      const alpha = 1 - Math.exp(-9.5 * dt);
      this.camPos.lerp(desiredPos, alpha);
      this.camLook.lerp(desiredLook, 1 - Math.exp(-13 * dt));
    }

    // Apply subtle camera shake on off-road / wall hit / stall
    if (state.cameraShake > 0.01) {
      const amp = state.cameraShake * 0.28;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * amp,
        this.camPos.y + (Math.random() - 0.5) * amp,
        this.camPos.z + (Math.random() - 0.5) * amp,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }

    this.camera.lookAt(this.camLook);

    // Dynamic FOV during boost & glider dive
    const targetFov =
      state.boostKind === 'mini3'
        ? 82
        : state.boostTimer > 0 || state.starTimer > 0
          ? BOOST_FOV
          : state.gliding
            ? 72
            : BASE_FOV;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-7.5 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
