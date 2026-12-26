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
  type ShardEffect,
} from './ItemEntities';

export interface RacerItemSlot {
  heldItem: ItemId | null;
  charges: number;
  reserveItem: ItemId | null;
  reserveCharges: number;
  rouletteTimer: number;
  rouletteDisplay: ItemId;
  pendingPrimary: ItemId | null;
  pendingReserve: ItemId | null;
  shieldActive: boolean;
  shieldMesh: THREE.Object3D | null;
  orbitMeshes: THREE.Object3D[];
  orbitAngle: number;
  aiUseDelay: number;
}

interface CoinPopEffect {
  mesh: THREE.Object3D;
  target: RacerEntry;
  life: number;
}

const BOX_RESPAWN_SEC = 3.0;
const ROULETTE_DURATION = 1.4;

export class ItemSystem {
  public readonly group = new THREE.Group();
  public readonly boxes: ItemBoxEntity[] = [];
  public readonly hazards: HazardEntity[] = [];
  public readonly projectiles: ProjectileEntity[] = [];
  public readonly slots = new Map<string, RacerItemSlot>();
  public empFlashTimer = 0;
  public playerInkTimer = 0;
  public incomingThreat: 'none' | 'seeker' | 'drone' = 'none';

  // One-frame audio event flags
  public hornJustTriggered = false;
  public inkJustTriggered = false;
  public explosionJustTriggered = false;

  private readonly explosions: ExplosionEffect[] = [];
  private readonly shards: ShardEffect[] = [];
  private readonly coinPops: CoinPopEffect[] = [];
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
        reserveItem: null,
        reserveCharges: 0,
        rouletteTimer: 0,
        rouletteDisplay: 'nitro',
        pendingPrimary: null,
        pendingReserve: null,
        shieldActive: false,
        shieldMesh: null,
        orbitMeshes: [],
        orbitAngle: 0,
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
    this.syncOrbitMeshes(slot);
  }

  public reset(): void {
    this.empFlashTimer = 0;
    this.playerInkTimer = 0;
    this.incomingThreat = 'none';
    this.hornJustTriggered = false;
    this.inkJustTriggered = false;
    this.explosionJustTriggered = false;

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
    for (const sh of this.shards) this.group.remove(sh.mesh);
    this.shards.length = 0;
    for (const cp of this.coinPops) this.group.remove(cp.mesh);
    this.coinPops.length = 0;

    for (const slot of this.slots.values()) {
      this.clearSlot(slot);
    }
  }

  private clearSlot(slot: RacerItemSlot): void {
    this.removeShieldMesh(slot);
    this.clearOrbitMeshes(slot);
    slot.heldItem = null;
    slot.charges = 0;
    slot.reserveItem = null;
    slot.reserveCharges = 0;
    slot.rouletteTimer = 0;
    slot.pendingPrimary = null;
    slot.pendingReserve = null;
    slot.aiUseDelay = 0;
  }

  private clearOrbitMeshes(slot: RacerItemSlot): void {
    for (const m of slot.orbitMeshes) this.group.remove(m);
    slot.orbitMeshes.length = 0;
  }

  private syncOrbitMeshes(slot: RacerItemSlot): void {
    const need = slot.heldItem && ITEMS[slot.heldItem].orbiting ? slot.charges : 0;
    while (slot.orbitMeshes.length > need) {
      const m = slot.orbitMeshes.pop()!;
      this.group.remove(m);
    }
    while (slot.orbitMeshes.length < need && slot.heldItem) {
      const m = createItemMesh(slot.heldItem);
      this.group.add(m);
      slot.orbitMeshes.push(m);
    }
  }

  private buildItemBoxes(trackMath: TrackMath): void {
    const singleTex = createItemBoxTexture(false);
    const doubleTex = createItemBoxTexture(true);
    const geo = new THREE.BoxGeometry(1.65, 1.65, 1.65);
    const singleMat = new THREE.MeshLambertMaterial({ map: singleTex, transparent: true, opacity: 0.9 });
    const doubleMat = new THREE.MeshLambertMaterial({ map: doubleTex, transparent: true, opacity: 0.94, emissive: 0x3b1f05 });

    const rows = [0.15, 0.42, 0.68, 0.88];
    const offsets = [-5.4, -1.8, 1.8, 5.4];

    rows.forEach((t, rowIdx) => {
      const s = trackMath.getSampleAtT(t);
      offsets.forEach((lat, colIdx) => {
        // Place Double Item Boxes at key spots (outer/center alternating)
        const isDouble = (rowIdx + colIdx) % 3 === 1;
        const pos = s.position.clone().addScaledVector(s.right, lat);
        pos.y += 1.45;

        let mesh: THREE.Object3D;
        if (isDouble) {
          const stack = new THREE.Group();
          const lower = new THREE.Mesh(geo, doubleMat);
          const upper = new THREE.Mesh(geo, doubleMat);
          upper.position.set(0.35, 1.5, 0.35);
          upper.rotation.y = Math.PI / 4;
          stack.add(lower, upper);
          stack.position.copy(pos);
          mesh = stack;
        } else {
          const cube = new THREE.Mesh(geo, singleMat);
          cube.position.copy(pos);
          mesh = cube;
        }

        this.group.add(mesh);
        this.boxes.push({ mesh, position: pos, isDouble, active: true, respawnTimer: 0 });
      });
    });
  }

  private spawnGlassShards(pos: THREE.Vector3, isDouble: boolean): void {
    const colors = isDouble ? [0xfacc15, 0xf43f5e, 0x38bdf8] : [0x38bdf8, 0xa855f7, 0xf43f5e];
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    for (let i = 0; i < (isDouble ? 10 : 7); i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const vel = new THREE.Vector3(Math.cos(angle) * (5 + Math.random() * 4), 4 + Math.random() * 4, Math.sin(angle) * (5 + Math.random() * 4));
      this.group.add(mesh);
      this.shards.push({ mesh, vel, life: 0.55, maxLife: 0.55 });
    }
  }

  public step(
    dt: number,
    racers: RacerEntry[],
    playerInput: InputState,
    trackMath: TrackMath,
    isRacing: boolean,
  ): void {
    this.hornJustTriggered = false;
    this.inkJustTriggered = false;
    this.explosionJustTriggered = false;

    if (this.empFlashTimer > 0) this.empFlashTimer = Math.max(0, this.empFlashTimer - dt);

    // Ink splash decay (or instant clear when player boosts!)
    const player = racers.find((r) => r.isPlayer);
    if (this.playerInkTimer > 0) {
      if (player && (player.physics.state.boostTimer > 0 || player.physics.state.starTimer > 0)) {
        this.playerInkTimer = Math.max(0, this.playerInkTimer - dt * 10);
      } else {
        this.playerInkTimer = Math.max(0, this.playerInkTimer - dt);
      }
    }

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
        if (!b.isDouble) b.mesh.rotation.x += dt * 1.1;
      }
    }

    // Update glass shards
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        this.group.remove(sh.mesh);
        this.shards.splice(i, 1);
      } else {
        sh.mesh.position.addScaledVector(sh.vel, dt);
        sh.vel.y -= 18 * dt;
        sh.mesh.rotation.x += dt * 10;
        sh.mesh.rotation.y += dt * 8;
        (sh.mesh.material as THREE.MeshBasicMaterial).opacity = sh.life / sh.maxLife;
      }
    }

    // Update Coin-Item pop animations
    for (let i = this.coinPops.length - 1; i >= 0; i--) {
      const cp = this.coinPops[i];
      cp.life -= dt;
      if (cp.life <= 0) {
        this.group.remove(cp.mesh);
        this.coinPops.splice(i, 1);
      } else {
        const p = 1 - cp.life / 0.65;
        const tp = cp.target.physics.state.position;
        cp.mesh.position.set(tp.x, tp.y + 2.2 + Math.sin(p * Math.PI) * 2.2, tp.z);
        cp.mesh.rotation.y += dt * 14;
      }
    }

    if (!isRacing) return;

    for (const r of racers) {
      const slot = this.slots.get(r.id);
      if (!slot) continue;
      this.updateRacerSlot(dt, r, slot, racers, r.isPlayer ? playerInput : null);
    }

    this.updateHazards(dt, racers, trackMath);
    this.updateProjectiles(dt, racers, trackMath);

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.group.remove(ex.mesh);
        this.explosions.splice(i, 1);
      } else {
        const p = 1 - ex.life / ex.maxLife;
        ex.mesh.scale.setScalar(0.5 + p * ex.maxRadius);
        (ex.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.78;
      }
    }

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

    // Item Box collision pickup (fills empty primary and/or reserve slot!)
    const hasFreeSlot = !slot.heldItem || !slot.reserveItem;
    if (hasFreeSlot && slot.rouletteTimer <= 0 && st.respawnTimer <= 0) {
      for (const b of this.boxes) {
        if (!b.active) continue;
        const dx = st.position.x - b.position.x;
        const dz = st.position.z - b.position.z;
        if (dx * dx + dz * dz < 4.6) {
          b.active = false;
          b.respawnTimer = BOX_RESPAWN_SEC;
          b.mesh.visible = false;
          this.spawnGlassShards(b.position, b.isDouble);
          slot.rouletteTimer = ROULETTE_DURATION;
          if (!slot.heldItem) {
            slot.pendingPrimary = rollItemForRank(r.rank);
            if (b.isDouble && !slot.reserveItem) {
              slot.pendingReserve = rollItemForRank(r.rank);
            }
          } else if (!slot.reserveItem) {
            slot.pendingReserve = rollItemForRank(r.rank);
          }
          slot.aiUseDelay = 1.0 + Math.random() * 1.8;
          break;
        }
      }
    }

    // Roulette countdown
    if (slot.rouletteTimer > 0) {
      slot.rouletteTimer -= dt;
      if (input && input.itemPressed && slot.rouletteTimer < ROULETTE_DURATION - 0.35) {
        slot.rouletteTimer = 0;
      }
      const idx = Math.floor(slot.rouletteTimer * 15) % ITEM_LIST.length;
      slot.rouletteDisplay = ITEM_LIST[Math.abs(idx)];
      if (slot.rouletteTimer <= 0) {
        if (slot.pendingPrimary) {
          slot.heldItem = slot.pendingPrimary;
          slot.charges = ITEMS[slot.pendingPrimary].charges;
          slot.pendingPrimary = null;
        }
        if (slot.pendingReserve) {
          slot.reserveItem = slot.pendingReserve;
          slot.reserveCharges = ITEMS[slot.pendingReserve].charges;
          slot.pendingReserve = null;
        }
        this.syncOrbitMeshes(slot);
      }
    }

    // Update orbiting triple items around kart & check rival contact
    if (slot.orbitMeshes.length > 0 && st.respawnTimer <= 0) {
      slot.orbitAngle += dt * 4.4;
      const count = slot.orbitMeshes.length;
      for (let i = 0; i < count; i++) {
        const ang = slot.orbitAngle + (i / count) * Math.PI * 2;
        const ox = st.position.x + Math.cos(ang) * 2.4;
        const oz = st.position.z + Math.sin(ang) * 2.4;
        slot.orbitMeshes[i].position.set(ox, st.position.y + 0.1, oz);

        // Orbiting defense hits nearby rival karts!
        for (const other of racers) {
          if (other.id === r.id || other.physics.state.respawnTimer > 0) continue;
          const dx = other.physics.state.position.x - ox;
          const dz = other.physics.state.position.z - oz;
          if (dx * dx + dz * dz < 2.9) {
            if (other.physics.applyHit(1.1)) {
              this.consumeCharge(slot);
              this.spawnExplosion(new THREE.Vector3(ox, st.position.y + 0.7, oz), 0x22c55e, 2.2);
              break;
            }
          }
        }
        if (slot.orbitMeshes.length !== count) break;
      }
    }

    if (!slot.heldItem || st.respawnTimer > 0) {
      this.removeShieldMesh(slot);
      return;
    }

    const def = ITEMS[slot.heldItem];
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

    if (r.finished) return;
    slot.aiUseDelay -= dt;
    if (slot.aiUseDelay <= 0) {
      const dir: -1 | 0 | 1 = slot.heldItem === 'green_pulse' && r.rank === 1 ? -1 : 0;
      this.useItem(r, slot, racers, dir);
      slot.aiUseDelay = 1.2 + Math.random() * 1.6;
    }
  }

  private consumeCharge(slot: RacerItemSlot): void {
    slot.charges -= 1;
    if (slot.charges <= 0) {
      this.removeShieldMesh(slot);
      if (slot.reserveItem) {
        // Promote reserve slot into active slot!
        slot.heldItem = slot.reserveItem;
        slot.charges = slot.reserveCharges;
        slot.reserveItem = null;
        slot.reserveCharges = 0;
      } else {
        slot.heldItem = null;
        slot.charges = 0;
      }
    }
    this.syncOrbitMeshes(slot);
  }

  private positionShield(mesh: THREE.Object3D, pos: THREE.Vector3, yaw: number): void {
    mesh.position.set(pos.x + Math.sin(yaw) * 2.55, pos.y + 0.1, pos.z + Math.cos(yaw) * 2.55);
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
    const fwdX = -Math.sin(st.moveYaw);
    const fwdZ = -Math.cos(st.moveYaw);

    if (item === 'nitro' || item === 'triple_nitro') {
      r.physics.applyBoost(1.3, 1.32, 'nitro');
    } else if (item === 'hyper_star') {
      r.physics.applyStar(7.0);
    } else if (item === 'coin_item') {
      st.coins = Math.min(10, st.coins + 2);
      r.physics.applyBoost(0.32, 1.12, 'mini1');
      const cm = createItemMesh('coin_item');
      cm.position.copy(st.position);
      this.group.add(cm);
      this.coinPops.push({ mesh: cm, target: r, life: 0.65 });
    } else if (item === 'sonic_horn') {
      this.hornJustTriggered = true;
      this.spawnExplosion(st.position, 0xfbbf24, 9.5);
      // Spin out nearby rivals
      for (const other of racers) {
        if (other.id === r.id) continue;
        if (other.physics.state.position.distanceTo(st.position) <= 9.5) {
          other.physics.applyHit(1.3);
        }
      }
      // Destroy nearby projectiles — INCLUDING Apex Drone & Homing Seeker!
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (this.projectiles[i].position.distanceTo(st.position) <= 12.5) {
          this.group.remove(this.projectiles[i].mesh);
          this.projectiles.splice(i, 1);
        }
      }
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        if (this.hazards[i].position.distanceTo(st.position) <= 10.5) {
          this.group.remove(this.hazards[i].mesh);
          this.hazards.splice(i, 1);
        }
      }
    } else if (item === 'ink_splash') {
      this.inkJustTriggered = true;
      for (const other of racers) {
        if (other.id === r.id || other.rank >= r.rank) continue;
        if (other.isPlayer && other.physics.state.starTimer <= 0) {
          this.playerInkTimer = 5.5;
        }
      }
    } else if (item === 'emp_storm') {
      this.empFlashTimer = 0.45;
      for (const other of racers) {
        if (other.id === r.id || other.rank >= r.rank) continue;
        if (other.physics.applyEmp(4.5)) {
          const otherSlot = this.slots.get(other.id);
          if (otherSlot) this.clearSlot(otherSlot);
        }
      }
    } else if (item === 'slick_oil' || item === 'blast_bomb') {
      const isBomb = item === 'blast_bomb';
      const mesh = createItemMesh(item);
      const throwForward = isBomb ? dir !== -1 : dir === 1;
      const startPos = st.position.clone().add(
        new THREE.Vector3(fwdX * (throwForward ? 2.5 : -2.6), 0.2, fwdZ * (throwForward ? 2.5 : -2.6)),
      );
      mesh.position.copy(startPos);
      this.group.add(mesh);
      this.hazards.push({
        id: this.nextEntityId++,
        kind: item,
        mesh,
        position: startPos,
        vel: throwForward ? new THREE.Vector3(fwdX * 34, 9.5, fwdZ * 34) : new THREE.Vector3(),
        grounded: !throwForward,
        ownerId: r.id,
        graceTimer: 0.35,
        life: isBomb ? 4.0 : 35,
        fuseTimer: isBomb ? 2.2 : 0,
      });
    } else if (item === 'green_pulse' || item === 'triple_pulse') {
      const sign = dir === -1 ? -1 : 1;
      const speed = 74;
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

    this.consumeCharge(slot);
  }

  private detonateBomb(pos: THREE.Vector3, racers: RacerEntry[]): void {
    this.explosionJustTriggered = true;
    this.spawnExplosion(pos, 0xf97316, 8.5);
    for (const v of racers) {
      if (v.physics.state.position.distanceTo(pos) <= 8.5) {
        v.physics.applyHit(1.5);
      }
    }
  }

  private updateHazards(dt: number, racers: RacerEntry[], trackMath: TrackMath): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.graceTimer > 0) h.graceTimer -= dt;

      if (!h.grounded) {
        h.position.addScaledVector(h.vel, dt);
        h.vel.y -= 26 * dt;
        const q = trackMath.querySurface(h.position);
        if (h.position.y <= q.groundY + 0.05) {
          h.position.y = q.groundY + 0.05;
          h.grounded = true;
          h.vel.set(0, 0, 0);
        }
        h.mesh.position.copy(h.position);
      }

      // Blast Bomb blinking & timed detonation
      if (h.kind === 'blast_bomb') {
        h.fuseTimer -= dt;
        const blink = Math.floor(h.fuseTimer * 14) % 2 === 0;
        h.mesh.scale.setScalar(blink ? 1.12 : 0.96);
        if (h.fuseTimer <= 0 || h.life <= 0) {
          this.detonateBomb(h.position, racers);
          this.group.remove(h.mesh);
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.life <= 0) {
        this.group.remove(h.mesh);
        this.hazards.splice(i, 1);
        continue;
      }

      for (const r of racers) {
        if (h.graceTimer > 0 && r.id === h.ownerId) continue;
        const st = r.physics.state;
        const dx = st.position.x - h.position.x;
        const dz = st.position.z - h.position.z;
        if (dx * dx + dz * dz < 4.2) {
          if (h.kind === 'blast_bomb') {
            this.detonateBomb(h.position, racers);
          } else {
            r.physics.applyHit(1.2);
          }
          this.group.remove(h.mesh);
          this.hazards.splice(i, 1);
          break;
        }
      }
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
          const nx = q.sample.right.x * -q.guardrailHit;
          const nz = q.sample.right.z * -q.guardrailHit;
          const dot = p.vel.x * nx + p.vel.z * nz;
          p.vel.x -= 2 * dot * nx;
          p.vel.z -= 2 * dot * nz;
          p.position.x += nx * 0.9;
          p.position.z += nz * 0.9;
        }
      } else {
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

      let hit = false;
      for (const r of racers) {
        if (p.graceTimer > 0 && r.id === p.ownerId) continue;
        if (p.kind === 'apex_drone' && !p.diving) continue;

        const slot = this.slots.get(r.id);
        // Rear shield OR orbiting triple defense blocks incoming green_pulse / homing_seeker
        if (p.kind !== 'apex_drone' && slot) {
          if (slot.shieldActive && slot.shieldMesh) {
            const sdx = slot.shieldMesh.position.x - p.position.x;
            const sdz = slot.shieldMesh.position.z - p.position.z;
            if (sdx * sdx + sdz * sdz < 3.8) {
              this.consumeCharge(slot);
              this.spawnExplosion(p.position, 0x38bdf8, 2.5);
              hit = true;
              break;
            }
          } else if (slot.orbitMeshes.length > 0) {
            for (const om of slot.orbitMeshes) {
              const odx = om.position.x - p.position.x;
              const odz = om.position.z - p.position.z;
              if (odx * odx + odz * odz < 3.4) {
                this.consumeCharge(slot);
                this.spawnExplosion(p.position, 0x22c55e, 2.5);
                hit = true;
                break;
              }
            }
            if (hit) break;
          }
        }

        const st = r.physics.state;
        const dx = st.position.x - p.position.x;
        const dz = st.position.z - p.position.z;
        const hitRadiusSq = p.kind === 'apex_drone' ? 12.25 : 4.2;

        if (dx * dx + dz * dz < hitRadiusSq) {
          if (p.kind === 'apex_drone') {
            this.explosionJustTriggered = true;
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
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 }),
    );
    mesh.position.copy(pos);
    mesh.position.y += 0.6;
    this.group.add(mesh);
    this.explosions.push({ mesh, life: 0.48, maxLife: 0.48, maxRadius });
  }
}
