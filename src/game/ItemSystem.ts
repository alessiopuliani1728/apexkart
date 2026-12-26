import * as THREE from 'three';
import { ITEMS, ITEM_LIST, rollItemForRank, type ItemId } from '../data/items';
import type { InputState } from '../input/InputManager';
import type { RacerEntry } from './RaceManager';
import type { TrackMath } from './TrackMath';
import {
  createItemBoxTexture,
  createItemMesh,
  type ExplosionEffect,
  type HazardEntity,
  type ItemBoxEntity,
  type ProjectileEntity,
} from './ItemEntities';

export interface RacerItemSlot {
  heldItem: ItemId | null;
  charges: number;
  rouletteTimer: number;
  rouletteDisplay: ItemId;
  pendingItem: ItemId | null;
  shieldActive: boolean;
  shieldMesh: THREE.Object3D | null;
  aiUseDelay: number;
}

const BOX_RESPAWN_SEC = 3.0;
const ROULETTE_DURATION = 1.5;

export class ItemSystem {
  public readonly group = new THREE.Group();
  public readonly boxes: ItemBoxEntity[] = [];
  public readonly hazards: HazardEntity[] = [];
  public readonly projectiles: ProjectileEntity[] = [];
  public readonly slots = new Map<string, RacerItemSlot>();
  public empFlashTimer = 0;
  public incomingThreat: 'none' | 'seeker' | 'drone' = 'none';

  private readonly explosions: ExplosionEffect[] = [];
  private nextEntityId = 1;

  constructor(trackMath: TrackMath, enableBoxes = true) {
    if (enableBoxes) {
      this.buildItemBoxes(trackMath);
    }
  }

  public registerRacers(racers: RacerEntry[]): void {
    this.slots.clear();
    for (const r of racers) {
      this.slots.set(r.id, {
        heldItem: null,
        charges: 0,
        rouletteTimer: 0,
        rouletteDisplay: 'nitro',
        pendingItem: null,
        shieldActive: false,
        shieldMesh: null,
        aiUseDelay: 0,
      });
    }
  }

  public giveItem(racerId: string, itemId: ItemId): void {
    const slot = this.slots.get(racerId);
    if (!slot) return;
    this.clearSlot(slot);
    slot.heldItem = itemId;
    slot.charges = ITEMS[itemId].charges;
  }

  public reset(): void {
    this.empFlashTimer = 0;
    this.incomingThreat = 'none';

    for (const b of this.boxes) {
      b.active = true;
      b.respawnTimer = 0;
      b.mesh.visible = true;
    }
    for (const h of this.hazards) this.group.remove(h.mesh);
    this.hazards.length = 0;
    for (const p of this.projectiles) this.group.remove(p.mesh);
    this.projectiles.length = 0;
    for (const e of this.explosions) this.group.remove(e.mesh);
    this.explosions.length = 0;

    for (const slot of this.slots.values()) {
      this.clearSlot(slot);
    }
  }

  private clearSlot(slot: RacerItemSlot): void {
    if (slot.shieldMesh) {
      this.group.remove(slot.shieldMesh);
      slot.shieldMesh = null;
    }
    slot.heldItem = null;
    slot.charges = 0;
    slot.rouletteTimer = 0;
    slot.pendingItem = null;
    slot.shieldActive = false;
    slot.aiUseDelay = 0;
  }

  private buildItemBoxes(trackMath: TrackMath): void {
    const tex = createItemBoxTexture();
    const geo = new THREE.BoxGeometry(1.7, 1.7, 1.7);
    const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.9 });

    // 4 rows of 4 rotating Item Boxes around the track
    const rows = [0.15, 0.42, 0.68, 0.88];
    const offsets = [-5.4, -1.8, 1.8, 5.4];

    for (const t of rows) {
      const s = trackMath.getSampleAtT(t);
      for (const lat of offsets) {
        const pos = s.position.clone().addScaledVector(s.right, lat);
        pos.y += 1.45;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        this.group.add(mesh);
        this.boxes.push({ mesh, position: pos, active: true, respawnTimer: 0 });
      }
    }
  }

  public step(
    dt: number,
    racers: RacerEntry[],
    playerInput: InputState,
    trackMath: TrackMath,
    isRacing: boolean,
  ): void {
    if (this.empFlashTimer > 0) this.empFlashTimer = Math.max(0, this.empFlashTimer - dt);

    // Animate & respawn Item Boxes
    for (const b of this.boxes) {
      if (!b.active) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          b.active = true;
          b.mesh.visible = true;
        }
      } else {
        b.mesh.rotation.y += dt * 2.0;
        b.mesh.rotation.x += dt * 1.1;
      }
    }

    if (!isRacing) return;

    // 1. Box pickup, roulette, shield & item usage per racer
    for (const r of racers) {
      const slot = this.slots.get(r.id);
      if (!slot) continue;
      this.updateRacerSlot(dt, r, slot, racers, r.isPlayer ? playerInput : null);
    }

    // 2. Update hazards (Slick Oil)
    this.updateHazards(dt, racers, trackMath);

    // 3. Update projectiles (Green Pulse, Homing Seeker, Apex Drone)
    this.updateProjectiles(dt, racers, trackMath);

    // 4. Update explosion visuals
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.group.remove(ex.mesh);
        this.explosions.splice(i, 1);
      } else {
        const p = 1 - ex.life / ex.maxLife;
        ex.mesh.scale.setScalar(0.5 + p * ex.maxRadius);
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.75;
      }
    }

    // 5. Detect incoming Homing Seeker / Apex Drone threat for player
    const player = racers.find((r) => r.isPlayer);
    this.incomingThreat = 'none';
    if (player && !player.finished) {
      for (const proj of this.projectiles) {
        if (proj.targetId !== player.id) continue;
        const distSq = proj.position.distanceToSquared(player.physics.state.position);
        if (distSq < 90 * 90) {
          this.incomingThreat = proj.kind === 'apex_drone' ? 'drone' : 'seeker';
          break;
        }
      }
    }
  }

  private updateRacerSlot(
    dt: number,
    r: RacerEntry,
    slot: RacerItemSlot,
    racers: RacerEntry[],
    input: InputState | null,
  ): void {
    const st = r.physics.state;

    // Item Box collision pickup (only when empty & not spinning)
    if (!slot.heldItem && slot.rouletteTimer <= 0 && st.respawnTimer <= 0) {
      for (const b of this.boxes) {
        if (!b.active) continue;
        const dx = st.position.x - b.position.x;
        const dz = st.position.z - b.position.z;
        if (dx * dx + dz * dz < 4.4) {
          b.active = false;
          b.respawnTimer = BOX_RESPAWN_SEC;
          b.mesh.visible = false;
          slot.rouletteTimer = ROULETTE_DURATION;
          slot.pendingItem = rollItemForRank(r.rank);
          slot.aiUseDelay = 1.0 + Math.random() * 2.0;
          break;
        }
      }
    }

    // Roulette countdown (player can speed it up by pressing Item after 0.35s)
    if (slot.rouletteTimer > 0) {
      slot.rouletteTimer -= dt;
      if (input && input.itemPressed && slot.rouletteTimer < ROULETTE_DURATION - 0.35) {
        slot.rouletteTimer = 0;
      }
      const idx = Math.floor(slot.rouletteTimer * 14) % ITEM_LIST.length;
      slot.rouletteDisplay = ITEM_LIST[Math.abs(idx)];
      if (slot.rouletteTimer <= 0 && slot.pendingItem) {
        slot.heldItem = slot.pendingItem;
        slot.charges = ITEMS[slot.pendingItem].charges;
        slot.pendingItem = null;
      }
      return;
    }

    if (!slot.heldItem || st.respawnTimer > 0) {
      if (slot.shieldMesh) {
        this.group.remove(slot.shieldMesh);
        slot.shieldMesh = null;
        slot.shieldActive = false;
      }
      return;
    }

    const def = ITEMS[slot.heldItem];

    // Player controls (Hold = rear shield for shieldable items, Release = fire/drop)
    if (input) {
      if (def.canShield) {
        if (input.itemHeld) {
          if (!slot.shieldActive) {
            slot.shieldActive = true;
            slot.shieldMesh = createItemMesh(def.id);
            this.group.add(slot.shieldMesh);
          }
          this.positionShield(slot.shieldMesh!, st.position, st.yaw);
        } else if (input.itemReleased && slot.shieldActive) {
          this.removeShieldMesh(slot);
          this.useItem(r, slot, racers, input.itemDir);
        }
      } else if (input.itemPressed) {
        this.useItem(r, slot, racers, input.itemDir);
      }
      return;
    }

    // CPU usage after natural 1-3s delay
    if (r.finished) return;
    slot.aiUseDelay -= dt;
    if (slot.aiUseDelay <= 0) {
      const dir: -1 | 0 | 1 = slot.heldItem === 'green_pulse' && r.rank === 1 ? -1 : 0;
      this.useItem(r, slot, racers, dir);
      slot.aiUseDelay = 1.2 + Math.random() * 1.5;
    }
  }

  private positionShield(mesh: THREE.Object3D, pos: THREE.Vector3, yaw: number): void {
    const backX = Math.sin(yaw) * 2.55;
    const backZ = Math.cos(yaw) * 2.55;
    mesh.position.set(pos.x + backX, pos.y + 0.1, pos.z + backZ);
    mesh.rotation.y = yaw;
  }

  private removeShieldMesh(slot: RacerItemSlot): void {
    if (slot.shieldMesh) {
      this.group.remove(slot.shieldMesh);
      slot.shieldMesh = null;
    }
    slot.shieldActive = false;
  }

  private useItem(r: RacerEntry, slot: RacerItemSlot, racers: RacerEntry[], dir: -1 | 0 | 1): void {
    const item = slot.heldItem;
    if (!item) return;

    const st = r.physics.state;
    const fwdX = -Math.sin(st.yaw);
    const fwdZ = -Math.cos(st.yaw);

    if (item === 'nitro' || item === 'triple_nitro') {
      r.physics.applyBoost(1.3, 1.32, 'nitro');
    } else if (item === 'hyper_star') {
      r.physics.applyStar(7.0);
    } else if (item === 'emp_storm') {
      this.empFlashTimer = 0.45;
      for (const other of racers) {
        if (other.id === r.id || other.rank >= r.rank) continue;
        if (other.physics.applyEmp(4.5)) {
          const otherSlot = this.slots.get(other.id);
          if (otherSlot) this.clearSlot(otherSlot);
        }
      }
    } else if (item === 'slick_oil') {
      const mesh = createItemMesh('slick_oil');
      const throwForward = dir === 1;
      const startPos = st.position.clone().add(
        new THREE.Vector3(fwdX * (throwForward ? 2.4 : -2.6), st.position.y > 0 ? 0.2 : 0.1, fwdZ * (throwForward ? 2.4 : -2.6)),
      );
      mesh.position.copy(startPos);
      this.group.add(mesh);
      this.hazards.push({
        id: this.nextEntityId++,
        kind: 'slick_oil',
        mesh,
        position: startPos,
        vel: throwForward ? new THREE.Vector3(fwdX * 30, 8.5, fwdZ * 30) : new THREE.Vector3(),
        grounded: !throwForward,
        ownerId: r.id,
        graceTimer: 0.35,
        life: 35,
      });
    } else if (item === 'green_pulse') {
      const sign = dir === -1 ? -1 : 1;
      const speed = 72;
      const mesh = createItemMesh('green_pulse');
      const startPos = st.position.clone().add(new THREE.Vector3(fwdX * sign * 2.8, 0, fwdZ * sign * 2.8));
      mesh.position.copy(startPos);
      this.group.add(mesh);
      this.projectiles.push({
        id: this.nextEntityId++,
        kind: 'green_pulse',
        mesh,
        position: startPos,
        vel: new THREE.Vector3(fwdX * sign * speed, 0, fwdZ * sign * speed),
        ownerId: r.id,
        targetId: null,
        sampleIndex: st.sampleIndex,
        bouncesLeft: 3,
        graceTimer: 0.25,
        life: 7.5,
        diving: false,
      });
    } else if (item === 'homing_seeker') {
      const target = racers.find((o) => o.rank === r.rank - 1) ?? racers.find((o) => o.id !== r.id) ?? null;
      const mesh = createItemMesh('homing_seeker');
      const startPos = st.position.clone().add(new THREE.Vector3(fwdX * 2.8, 0, fwdZ * 2.8));
      mesh.position.copy(startPos);
      this.group.add(mesh);
      this.projectiles.push({
        id: this.nextEntityId++,
        kind: 'homing_seeker',
        mesh,
        position: startPos,
        vel: new THREE.Vector3(fwdX * 70, 0, fwdZ * 70),
        ownerId: r.id,
        targetId: target ? target.id : null,
        sampleIndex: st.sampleIndex,
        bouncesLeft: 0,
        graceTimer: 0.2,
        life: 9.0,
        diving: false,
      });
    } else if (item === 'apex_drone') {
      const leader = racers.find((o) => o.rank === 1) ?? racers[0];
      const mesh = createItemMesh('apex_drone');
      const startPos = st.position.clone().add(new THREE.Vector3(fwdX * 2.5, 4.5, fwdZ * 2.5));
      mesh.position.copy(startPos);
      this.group.add(mesh);
      this.projectiles.push({
        id: this.nextEntityId++,
        kind: 'apex_drone',
        mesh,
        position: startPos,
        vel: new THREE.Vector3(fwdX * 86, 0, fwdZ * 86),
        ownerId: r.id,
        targetId: leader.id,
        sampleIndex: st.sampleIndex,
        bouncesLeft: 0,
        graceTimer: 0.3,
        life: 16.0,
        diving: false,
      });
    }

    slot.charges -= 1;
    if (slot.charges <= 0) {
      slot.heldItem = null;
      slot.charges = 0;
    }
  }

  private updateHazards(dt: number, racers: RacerEntry[], trackMath: TrackMath): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.graceTimer > 0) h.graceTimer -= dt;
      if (h.life <= 0) {
        this.group.remove(h.mesh);
        this.hazards.splice(i, 1);
        continue;
      }

      if (!h.grounded) {
        h.position.addScaledVector(h.vel, dt);
        h.vel.y -= 24 * dt;
        const q = trackMath.querySurface(h.position);
        if (h.position.y <= q.groundY + 0.05) {
          h.position.y = q.groundY + 0.05;
          h.grounded = true;
          h.vel.set(0, 0, 0);
        }
        h.mesh.position.copy(h.position);
      }

      let removed = false;
      for (const r of racers) {
        if (h.graceTimer > 0 && r.id === h.ownerId) continue;
        const st = r.physics.state;
        const dx = st.position.x - h.position.x;
        const dz = st.position.z - h.position.z;
        if (dx * dx + dz * dz < 4.0) {
          r.physics.applyHit(1.2);
          this.group.remove(h.mesh);
          this.hazards.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (removed) continue;
    }
  }

  private updateProjectiles(dt: number, racers: RacerEntry[], trackMath: TrackMath): void {
    const n = trackMath.sampleCount;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.graceTimer > 0) p.graceTimer -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'green_pulse') {
        p.position.addScaledVector(p.vel, dt);
        const q = trackMath.querySurface(p.position, p.sampleIndex);
        p.sampleIndex = q.sampleIndex;
        p.position.y = q.groundY;

        if (q.guardrailHit !== 0) {
          if (p.bouncesLeft <= 0) {
            this.group.remove(p.mesh);
            this.projectiles.splice(i, 1);
            continue;
          }
          p.bouncesLeft -= 1;
          // Reflect velocity across track right normal
          const nx = q.sample.right.x * -q.guardrailHit;
          const nz = q.sample.right.z * -q.guardrailHit;
          const dot = p.vel.x * nx + p.vel.z * nz;
          p.vel.x -= 2 * dot * nx;
          p.vel.z -= 2 * dot * nz;
          p.position.x += nx * 0.9;
          p.position.z += nz * 0.9;
        }
      } else {
        // Homing Seeker or Apex Drone: follow spline then home onto target
        const target = racers.find((r) => r.id === p.targetId);
        const q = trackMath.querySurface(p.position, p.sampleIndex);
        p.sampleIndex = q.sampleIndex;
        const speed = p.kind === 'apex_drone' ? 86 : 74;

        let desiredX = q.sample.tangent.x;
        let desiredZ = q.sample.tangent.z;
        let desiredY = q.groundY + (p.kind === 'apex_drone' ? 4.5 : 0);

        if (target) {
          const tPos = target.physics.state.position;
          const dx = tPos.x - p.position.x;
          const dz = tPos.z - p.position.z;
          const dist = Math.hypot(dx, dz);

          if (p.kind === 'homing_seeker' && dist < 42) {
            desiredX = dx / Math.max(0.1, dist);
            desiredZ = dz / Math.max(0.1, dist);
          } else if (p.kind === 'apex_drone' && dist < 24) {
            p.diving = true;
            desiredX = dx / Math.max(0.1, dist);
            desiredZ = dz / Math.max(0.1, dist);
            desiredY = tPos.y + 0.6;
          } else {
            const ahead = trackMath.samples[(p.sampleIndex + 8) % n].position;
            const adx = ahead.x - p.position.x;
            const adz = ahead.z - p.position.z;
            const ad = Math.max(0.1, Math.hypot(adx, adz));
            desiredX = adx / ad;
            desiredZ = adz / ad;
          }
        }

        p.vel.x = THREE.MathUtils.lerp(p.vel.x, desiredX * speed, Math.min(1, dt * 8));
        p.vel.z = THREE.MathUtils.lerp(p.vel.z, desiredZ * speed, Math.min(1, dt * 8));
        p.position.x += p.vel.x * dt;
        p.position.z += p.vel.z * dt;
        p.position.y = THREE.MathUtils.lerp(p.position.y, desiredY, Math.min(1, dt * 9));
      }

      p.mesh.position.copy(p.position);
      p.mesh.rotation.y += dt * 7;

      // Check rear shield interception & direct racer hit
      let hit = false;
      for (const r of racers) {
        if (p.graceTimer > 0 && r.id === p.ownerId) continue;
        if (p.kind === 'apex_drone' && !p.diving) continue;

        const slot = this.slots.get(r.id);
        // Rear shield blocks green_pulse and homing_seeker
        if (p.kind !== 'apex_drone' && slot?.shieldActive && slot.shieldMesh) {
          const sdx = slot.shieldMesh.position.x - p.position.x;
          const sdz = slot.shieldMesh.position.z - p.position.z;
          if (sdx * sdx + sdz * sdz < 3.6) {
            this.removeShieldMesh(slot);
            slot.charges -= 1;
            if (slot.charges <= 0) slot.heldItem = null;
            this.spawnExplosion(p.position, 0x38bdf8, 2.5);
            hit = true;
            break;
          }
        }

        const st = r.physics.state;
        const dx = st.position.x - p.position.x;
        const dz = st.position.z - p.position.z;
        const hitRadiusSq = p.kind === 'apex_drone' ? 12.25 : 4.2;

        if (dx * dx + dz * dz < hitRadiusSq) {
          if (p.kind === 'apex_drone') {
            this.spawnExplosion(p.position, 0x3b82f6, 8.0);
            for (const victim of racers) {
              if (victim.physics.state.position.distanceTo(p.position) <= 8.0) {
                victim.physics.applyHit(1.8);
              }
            }
          } else {
            r.physics.applyHit(1.2);
            this.spawnExplosion(p.position, p.kind === 'homing_seeker' ? 0xef4444 : 0x22c55e, 2.8);
          }
          hit = true;
          break;
        }
      }

      if (hit) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnExplosion(pos: THREE.Vector3, colorHex: number, maxRadius: number): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.75 }),
    );
    mesh.position.copy(pos);
    mesh.position.y += 0.6;
    this.group.add(mesh);
    this.explosions.push({ mesh, life: 0.45, maxLife: 0.45, maxRadius });
  }
}
