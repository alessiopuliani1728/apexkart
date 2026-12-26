import * as THREE from 'three';
import type { KartState } from '../game/KartPhysics';

function createSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);
  return new THREE.CanvasTexture(canvas);
}

export class RefereeDrone {
  public readonly root = new THREE.Group();
  private readonly lightsGroup = new THREE.Group();
  private readonly lightMats: THREE.MeshBasicMaterial[] = [];
  private readonly signMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private signTimer = 0;
  private bobTime = 0;

  constructor() {
    // Cloud/Drone hover base
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc, emissive: 0x334155 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), cloudMat);
      puff.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
      this.root.add(puff);
    }

    // Referee Drone head + visor
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
    );
    head.position.set(0, 0.75, 0);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 0.26),
      new THREE.MeshBasicMaterial({ color: 0x0f172a }),
    );
    visor.position.set(0, 0.78, 0.38);
    this.root.add(head, visor);

    // Suspended 3-light traffic pole for 3-2-1-GO!
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.5, 0.35),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    housing.position.set(1.15, 0.2, 0);
    this.lightsGroup.add(housing);

    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat);
      bulb.position.set(1.15, 0.65 - i * 0.45, 0.16);
      this.lightsGroup.add(bulb);
      this.lightMats.push(mat);
    }
    this.root.add(this.lightsGroup);

    // Floating lap / FINISH sign
    this.signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.3),
      new THREE.MeshBasicMaterial({ map: createSignTexture('2/3', '#0284c7', '#ffffff'), side: THREE.DoubleSide }),
    );
    this.signMesh.position.set(-1.35, 0.35, 0);
    this.signMesh.visible = false;
    this.root.add(this.signMesh);

    // Tractor beam cable for out-of-bounds rescue
    this.beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.85, 4.8, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    this.beamMesh.position.set(0, -2.5, 0);
    this.beamMesh.visible = false;
    this.root.add(this.beamMesh);

    this.root.visible = false;
  }

  public showSign(text: string, bg = '#0284c7'): void {
    (this.signMesh.material as THREE.MeshBasicMaterial).map = createSignTexture(text, bg, '#ffffff');
    (this.signMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    this.signTimer = 2.0;
  }

  public update(
    dt: number,
    playerState: KartState,
    countdownDigit: number, // 3, 2, 1, 0 (GO), or -1 (inactive)
    isPostRace: boolean,
  ): void {
    this.bobTime += dt * 4.5;
    if (this.signTimer > 0) this.signTimer = Math.max(0, this.signTimer - dt);

    const rescuing = playerState.respawnTimer > 0;
    const counting = countdownDigit >= 0;
    const showingSign = this.signTimer > 0 || isPostRace;

    this.root.visible = counting || rescuing || showingSign;
    if (!this.root.visible) return;

    const fwdX = -Math.sin(playerState.moveYaw);
    const fwdZ = -Math.cos(playerState.moveYaw);
    const bobY = Math.sin(this.bobTime) * 0.22;

    if (rescuing) {
      // Hover directly above kart with glowing rescue beam
      this.root.position.set(playerState.position.x, playerState.position.y + 4.8 + bobY, playerState.position.z);
      this.lightsGroup.visible = false;
      this.signMesh.visible = false;
      this.beamMesh.visible = true;
    } else {
      // Fly cleanly in front-right of player so center HUD countdown text never overlaps!
      const dist = counting ? 5.8 : 6.5;
      const rightX = Math.cos(playerState.moveYaw);
      const rightZ = -Math.sin(playerState.moveYaw);
      const sideShift = counting ? 1.85 : 1.4;
      this.root.position.set(
        playerState.position.x + fwdX * dist + rightX * sideShift,
        playerState.position.y + 2.85 + bobY,
        playerState.position.z + fwdZ * dist + rightZ * sideShift,
      );
      this.beamMesh.visible = false;
      this.lightsGroup.visible = counting;
      this.signMesh.visible = showingSign && !counting;

      if (counting) {
        const go = countdownDigit === 0;
        this.lightMats[0].color.setHex(go ? 0x22c55e : countdownDigit <= 3 ? 0xef4444 : 0x334155);
        this.lightMats[1].color.setHex(go ? 0x22c55e : countdownDigit <= 2 ? 0xfacc15 : 0x334155);
        this.lightMats[2].color.setHex(go ? 0x22c55e : countdownDigit <= 1 ? 0xfacc15 : 0x334155);
      }
    }

    this.root.rotation.y = playerState.moveYaw;
  }
}

export function createGoldenTrophy(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, emissive: 0x854d0e });
  const baseMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.65, 12), baseMat);
  base.position.y = 0.32;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 1.2, 10), goldMat);
  stem.position.y = 1.2;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 1.65, 14), goldMat);
  cup.position.y = 2.55;
  const handleL = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 6, 12), goldMat);
  handleL.position.set(-1.05, 2.6, 0);
  const handleR = handleL.clone();
  handleR.position.x = 1.05;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  star.position.y = 3.85;

  g.add(base, stem, cup, handleL, handleR, star);
  return g;
}
