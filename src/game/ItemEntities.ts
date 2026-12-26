import * as THREE from 'three';
import type { ItemId } from '../data/items';

export interface ItemBoxEntity {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  isDouble: boolean;
  active: boolean;
  respawnTimer: number;
}

export interface HazardEntity {
  id: number;
  kind: 'slick_oil' | 'blast_bomb';
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  vel: THREE.Vector3;
  grounded: boolean;
  ownerId: string;
  graceTimer: number;
  life: number;
  fuseTimer: number; // for blast_bomb
}

export interface ProjectileEntity {
  id: number;
  kind: 'green_pulse' | 'homing_seeker' | 'apex_drone';
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  vel: THREE.Vector3;
  ownerId: string;
  targetId: string | null;
  sampleIndex: number;
  bouncesLeft: number;
  graceTimer: number;
  life: number;
  diving: boolean;
}

export interface ExplosionEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxRadius: number;
}

export interface ShardEffect {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export function createItemBoxTexture(isDouble = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  if (isDouble) {
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.5, '#f43f5e');
    grad.addColorStop(1, '#38bdf8');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#a855f7');
    grad.addColorStop(1, '#f43f5e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = isDouble ? '#fef08a' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isDouble ? '??' : '?', 64, 68);

  return new THREE.CanvasTexture(canvas);
}

export function createItemMesh(kind: ItemId): THREE.Object3D {
  if (kind === 'slick_oil') {
    const g = new THREE.Group();
    const puddle = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.25, 0.16, 12),
      new THREE.MeshLambertMaterial({ color: 0x0f172a, emissive: 0x1e1b4b }),
    );
    puddle.position.y = 0.08;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.72, 10),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    );
    barrel.position.y = 0.42;
    g.add(puddle, barrel);
    return g;
  }

  if (kind === 'blast_bomb') {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 12, 10),
      new THREE.MeshLambertMaterial({ color: 0x1e293b, emissive: 0x7c2d12 }),
    );
    body.position.y = 0.78;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.25, 8),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
    );
    cap.position.y = 1.52;
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
    );
    spark.position.y = 1.75;
    g.add(body, cap, spark);
    return g;
  }

  if (kind === 'green_pulse' || kind === 'triple_pulse') {
    const sphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.65, 1),
      new THREE.MeshLambertMaterial({ color: 0x22c55e, emissive: 0x15803d }),
    );
    sphere.position.y = 0.7;
    return sphere;
  }

  if (kind === 'homing_seeker') {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.68, 1),
      new THREE.MeshLambertMaterial({ color: 0xef4444, emissive: 0x991b1b }),
    );
    core.position.y = 0.7;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.1, 6, 14),
      new THREE.MeshBasicMaterial({ color: 0xfca5a5 }),
    );
    ring.position.y = 0.7;
    ring.rotation.x = Math.PI / 2;
    g.add(core, ring);
    return g;
  }

  if (kind === 'coin_item') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.16, 12),
      new THREE.MeshLambertMaterial({ color: 0xfde047, emissive: 0xa16207 }),
    );
    coin.rotation.x = Math.PI / 2;
    return coin;
  }

  // Apex Drone
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 0),
    new THREE.MeshLambertMaterial({ color: 0x2563eb, emissive: 0x1d4ed8 }),
  );
  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 0.65),
    new THREE.MeshLambertMaterial({ color: 0x93c5fd }),
  );
  g.add(body, wing);
  return g;
}
