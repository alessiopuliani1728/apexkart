import { ITEMS } from '../data/items';
import type { InputState } from '../input/InputManager';
import type { ItemSystem } from '../game/ItemSystem';
import type { RaceManager, RacerEntry } from '../game/RaceManager';
import type { TrackMath } from '../game/TrackMath';

interface MapBounds {
  minX: number;
  minZ: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export class HUD {
  private readonly root: HTMLDivElement;
  private readonly itemBoxEl: HTMLDivElement;
  private readonly itemIconEl: HTMLSpanElement;
  private readonly itemNameEl: HTMLDivElement;
  private readonly itemChargesEl: HTMLSpanElement;
  private readonly reserveBoxEl: HTMLDivElement;
  private readonly reserveIconEl: HTMLSpanElement;
  private readonly inkOverlayEl: HTMLDivElement;
  private readonly threatEl: HTMLDivElement;
  private readonly threatLabelEl: HTMLSpanElement;
  private readonly empFlashEl: HTMLDivElement;
  private readonly badgeEl: HTMLDivElement;
  private readonly badgeTextEl: HTMLSpanElement;
  private readonly lapEl: HTMLSpanElement;
  private readonly timeEl: HTMLSpanElement;
  private readonly coinPillEl: HTMLDivElement;
  private readonly coinsEl: HTMLSpanElement;
  private readonly rankBadgeEl: HTMLDivElement;
  private readonly rankEl: HTMLSpanElement;
  private readonly speedEl: HTMLSpanElement;
  private readonly statusEl: HTMLDivElement;
  private readonly wrongWayEl: HTMLDivElement;
  private readonly slipLinesEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly bannerMainEl: HTMLDivElement;
  private readonly bannerSubEl: HTMLDivElement;
  private readonly finishPanelEl: HTMLDivElement;
  private readonly finishListEl: HTMLDivElement;
  private readonly mapCanvas: HTMLCanvasElement;
  private readonly mapCtx: CanvasRenderingContext2D;
  private mapBounds: MapBounds;
  private lastRank = -1;

  constructor(parent: HTMLElement, trackMath: TrackMath) {
    this.root = document.createElement('div');
    this.root.className = 'hud-overlay';
    this.root.innerHTML = `
      <div class="slipstream-lines" data-role="slip-lines"></div>
      <div class="emp-flash" data-role="emp-flash"></div>
      <div class="ink-overlay" data-role="ink-overlay">
        <div class="ink-splat s1"></div>
        <div class="ink-splat s2"></div>
        <div class="ink-splat s3"></div>
        <div class="ink-splat s4"></div>
      </div>

      <!-- Top-Left: MK8 Dual Circular Item Slots (Reserve + Active) -->
      <div class="hud-top-left">
        <div class="mk8-item-cluster">
          <div class="item-circle reserve" data-role="reserve-box">
            <span class="item-icon-sm" data-role="reserve-icon">·</span>
          </div>
          <div class="item-circle active" data-role="item-box">
            <span class="item-icon" data-role="item-icon">—</span>
            <span class="item-charges" data-role="item-charges"></span>
          </div>
          <div class="item-name" data-role="item-name"></div>
        </div>
        <div class="input-badge inline" data-role="badge">
          <span class="input-dot"></span>
          <span data-role="badge-text">Tastiera</span>
        </div>
      </div>

      <!-- Top-Right: Compact Race Timer -->
      <div class="hud-top-right">
        <div class="hud-stat">
          <span class="hud-label">TEMPO</span>
          <span class="hud-val mono" data-role="time">00:00.00</span>
        </div>
      </div>

      <!-- Right-Center: MK8 Vertical Semi-Transparent Minimap -->
      <div class="minimap-wrap vertical">
        <canvas width="118" height="196" data-role="minimap"></canvas>
      </div>

      <div class="wrong-way" data-role="wrong-way">▲ CONTROMANO ▲</div>

      <!-- Bottom-Center: Circular Red Threat Alert with Directional Arrow -->
      <div class="threat-circle" data-role="threat">
        <span class="threat-ico" data-role="threat-label">!</span>
        <span class="threat-arrow">▼</span>
      </div>

      <div class="center-banner" data-role="banner">
        <div data-role="banner-main">3</div>
        <div class="center-sub" data-role="banner-sub"></div>
      </div>

      <div class="finish-panel" data-role="finish-panel">
        <h2>ARRIVO!</h2>
        <div class="finish-list" data-role="finish-list"></div>
        <div class="finish-hint">Premi <strong>A / R</strong> per rigiocare · <strong>B / Esc</strong> Menu</div>
      </div>

      <!-- Bottom-Left: MK8 Coins (00-10, gold at 10) + Checkered Flag Laps (1/3) -->
      <div class="hud-bottom-left">
        <div class="mk8-pill coin-pill" data-role="coin-pill">
          <span class="coin-icon">●</span>
          <span class="mk8-num mono" data-role="coins">00</span>
        </div>
        <div class="mk8-pill lap-pill">
          <span class="flag-icon">⚑</span>
          <span class="mk8-num mono" data-role="lap">1/3</span>
        </div>
      </div>

      <!-- Bottom-Right: Large Stylized Position (with Pop) + Compact Speedometer -->
      <div class="hud-bottom-right">
        <div class="speed-panel compact">
          <div>
            <span class="speed-value" data-role="speed">0</span>
            <span class="speed-unit">KM/H</span>
          </div>
          <div class="status-tag" data-role="status"></div>
        </div>
        <div class="rank-badge mk8-rank" data-role="rank-badge">
          <span class="rank-num" data-role="rank">1°</span>
          <span class="rank-total">/ 6</span>
        </div>
      </div>
    `;
    parent.appendChild(this.root);

    this.itemBoxEl = this.root.querySelector('[data-role="item-box"]') as HTMLDivElement;
    this.itemIconEl = this.root.querySelector('[data-role="item-icon"]') as HTMLSpanElement;
    this.itemNameEl = this.root.querySelector('[data-role="item-name"]') as HTMLDivElement;
    this.itemChargesEl = this.root.querySelector('[data-role="item-charges"]') as HTMLSpanElement;
    this.reserveBoxEl = this.root.querySelector('[data-role="reserve-box"]') as HTMLDivElement;
    this.reserveIconEl = this.root.querySelector('[data-role="reserve-icon"]') as HTMLSpanElement;
    this.inkOverlayEl = this.root.querySelector('[data-role="ink-overlay"]') as HTMLDivElement;
    this.threatEl = this.root.querySelector('[data-role="threat"]') as HTMLDivElement;
    this.threatLabelEl = this.root.querySelector('[data-role="threat-label"]') as HTMLSpanElement;
    this.empFlashEl = this.root.querySelector('[data-role="emp-flash"]') as HTMLDivElement;
    this.badgeEl = this.root.querySelector('[data-role="badge"]') as HTMLDivElement;
    this.badgeTextEl = this.root.querySelector('[data-role="badge-text"]') as HTMLSpanElement;
    this.lapEl = this.root.querySelector('[data-role="lap"]') as HTMLSpanElement;
    this.timeEl = this.root.querySelector('[data-role="time"]') as HTMLSpanElement;
    this.coinPillEl = this.root.querySelector('[data-role="coin-pill"]') as HTMLDivElement;
    this.coinsEl = this.root.querySelector('[data-role="coins"]') as HTMLSpanElement;
    this.rankBadgeEl = this.root.querySelector('[data-role="rank-badge"]') as HTMLDivElement;
    this.rankEl = this.root.querySelector('[data-role="rank"]') as HTMLSpanElement;
    this.speedEl = this.root.querySelector('[data-role="speed"]') as HTMLSpanElement;
    this.statusEl = this.root.querySelector('[data-role="status"]') as HTMLDivElement;
    this.wrongWayEl = this.root.querySelector('[data-role="wrong-way"]') as HTMLDivElement;
    this.slipLinesEl = this.root.querySelector('[data-role="slip-lines"]') as HTMLDivElement;
    this.bannerEl = this.root.querySelector('[data-role="banner"]') as HTMLDivElement;
    this.bannerMainEl = this.root.querySelector('[data-role="banner-main"]') as HTMLDivElement;
    this.bannerSubEl = this.root.querySelector('[data-role="banner-sub"]') as HTMLDivElement;
    this.finishPanelEl = this.root.querySelector('[data-role="finish-panel"]') as HTMLDivElement;
    this.finishListEl = this.root.querySelector('[data-role="finish-list"]') as HTMLDivElement;
    this.mapCanvas = this.root.querySelector('[data-role="minimap"]') as HTMLCanvasElement;
    this.mapCtx = this.mapCanvas.getContext('2d')!;
    this.mapBounds = this.computeMapBounds(trackMath);
  }

  private computeMapBounds(tm: TrackMath): MapBounds {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of tm.samples) {
      if (s.position.x < minX) minX = s.position.x;
      if (s.position.x > maxX) maxX = s.position.x;
      if (s.position.z < minZ) minZ = s.position.z;
      if (s.position.z > maxZ) maxZ = s.position.z;
    }
    const pad = 14;
    const w = this.mapCanvas.width - pad * 2;
    const h = this.mapCanvas.height - pad * 2;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.min(w / spanX, h / spanZ);
    return {
      minX,
      minZ,
      scale,
      offsetX: pad + (w - spanX * scale) * 0.5,
      offsetY: pad + (h - spanZ * scale) * 0.5,
    };
  }

  public setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
  }

  public setTrack(trackMath: TrackMath): void {
    this.mapBounds = this.computeMapBounds(trackMath);
    this.lastRank = -1;
  }

  public update(
    player: RacerEntry,
    race: RaceManager,
    items: ItemSystem,
    trackMath: TrackMath,
    input: InputState,
    bannerText: string,
    bannerSub: string,
    bannerColor: string,
    hideFinishPanel = true,
  ): void {
    const st = player.physics.state;

    this.badgeEl.classList.toggle('gamepad', input.gamepadConnected);
    this.badgeTextEl.textContent = input.gamepadConnected ? 'Gamepad Connesso' : 'Tastiera';

    this.lapEl.textContent = `${Math.min(player.lap, race.totalLaps)}/${race.totalLaps}`;
    this.timeEl.textContent = formatTime(player.finished ? player.finishTime : race.raceTime);
    this.coinsEl.textContent = String(st.coins).padStart(2, '0');
    this.coinPillEl.classList.toggle('max-coins', st.coins >= 10);

    // Stylized position with pop animation on rank change
    if (player.rank !== this.lastRank) {
      this.lastRank = player.rank;
      this.rankEl.textContent = `${player.rank}°`;
      this.rankBadgeEl.classList.remove('pop');
      void this.rankBadgeEl.offsetWidth;
      this.rankBadgeEl.classList.add('pop');
    }
    const rankTotalEl = this.root.querySelector('.rank-total');
    if (rankTotalEl) rankTotalEl.textContent = `/ ${race.racers.length}`;
    this.speedEl.textContent = String(Math.round(Math.abs(st.speed) * 3.6));

    // MK8 Circular Item Box
    const slot = items.slots.get(player.id);
    if (slot && slot.rouletteTimer > 0) {
      const def = ITEMS[slot.rouletteDisplay];
      this.itemBoxEl.classList.add('spinning');
      this.itemBoxEl.style.borderColor = def.color;
      this.itemIconEl.textContent = def.shortLabel;
      this.itemIconEl.style.color = def.color;
      this.itemChargesEl.textContent = '';
      this.itemNameEl.textContent = '...';
    } else if (slot && slot.heldItem) {
      const def = ITEMS[slot.heldItem];
      this.itemBoxEl.classList.remove('spinning');
      this.itemBoxEl.style.borderColor = slot.shieldActive ? '#ffffff' : def.color;
      this.itemIconEl.textContent = def.shortLabel;
      this.itemIconEl.style.color = def.color;
      this.itemChargesEl.textContent = slot.charges > 1 ? `x${slot.charges}` : '';
      this.itemNameEl.textContent = slot.shieldActive ? `SCUDO` : def.name;
    } else {
      this.itemBoxEl.classList.remove('spinning');
      this.itemBoxEl.style.borderColor = 'rgba(255, 255, 255, 0.32)';
      this.itemIconEl.textContent = '—';
      this.itemIconEl.style.color = 'rgba(255, 255, 255, 0.35)';
      this.itemChargesEl.textContent = '';
      this.itemNameEl.textContent = '';
    }

    // MK8 Reserve Circular Slot
    if (slot && slot.reserveItem) {
      const rdef = ITEMS[slot.reserveItem];
      this.reserveBoxEl.style.borderColor = rdef.color;
      this.reserveIconEl.textContent = rdef.shortLabel;
      this.reserveIconEl.style.color = rdef.color;
    } else if (slot && slot.rouletteTimer > 0 && slot.pendingReserve) {
      const rdef = ITEMS[slot.rouletteDisplay];
      this.reserveBoxEl.style.borderColor = rdef.color;
      this.reserveIconEl.textContent = rdef.shortLabel;
      this.reserveIconEl.style.color = rdef.color;
    } else {
      this.reserveBoxEl.style.borderColor = 'rgba(255, 255, 255, 0.3)';
      this.reserveIconEl.textContent = '·';
      this.reserveIconEl.style.color = 'rgba(255, 255, 255, 0.35)';
    }

    // Ink Splash screen splats (dissolve slowly or instantly on boost)
    const inkAlpha = Math.min(1, items.playerInkTimer / 2.2);
    this.inkOverlayEl.style.opacity = inkAlpha > 0.02 ? String(inkAlpha * 0.92) : '0';

    // Circular red threat alert with downward arrow
    const hasThreat = items.incomingThreat !== 'none';
    this.threatEl.classList.toggle('visible', hasThreat);
    if (hasThreat) {
      this.threatLabelEl.textContent = items.incomingThreat === 'drone' ? '✈' : '◎';
    }

    // EMP flash
    this.empFlashEl.style.opacity = items.empFlashTimer > 0 ? String(items.empFlashTimer * 1.6) : '0';

    // Radial speed lines around screen edges during boost / slipstream
    const airIntensity = st.boostTimer > 0 || st.starTimer > 0 ? 1.0 : st.slipstreamProgress;
    this.slipLinesEl.style.opacity = airIntensity > 0.08 ? String(airIntensity * 0.85) : '0';

    this.wrongWayEl.classList.toggle('visible', player.wrongWay);

    // Status tag
    if (st.respawnTimer > 0) {
      this.statusEl.textContent = 'RECUPERO...';
      this.statusEl.style.color = '#fbbf24';
    } else if (st.starTimer > 0) {
      this.statusEl.textContent = `HYPER STAR ${st.starTimer.toFixed(1)}s`;
      this.statusEl.style.color = '#facc15';
    } else if (st.empTimer > 0) {
      this.statusEl.textContent = `EMP -35% (${st.empTimer.toFixed(1)}s)`;
      this.statusEl.style.color = '#c084fc';
    } else if (st.spinoutTimer > 0) {
      this.statusEl.textContent = 'TESTACODA!';
      this.statusEl.style.color = '#ef4444';
    } else if (st.stallTimer > 0) {
      this.statusEl.textContent = 'STALLO!';
      this.statusEl.style.color = '#ef4444';
    } else if (st.gliding) {
      this.statusEl.textContent = st.trickPerformed ? 'PLANATA + TRICK!' : 'DELTAPLANO';
      this.statusEl.style.color = '#38bdf8';
    } else if (st.airborneFromRamp) {
      this.statusEl.textContent = st.trickPerformed ? 'TRICK OK!' : 'PREMI A!';
      this.statusEl.style.color = st.trickPerformed ? '#facc15' : '#38bdf8';
    } else if (st.boostTimer > 0) {
      const label =
        st.boostKind === 'trick'
          ? 'TRICK BOOST!'
          : st.boostKind === 'nitro'
            ? 'NITRO TURBO!'
            : st.boostKind === 'slipstream'
              ? 'SCIA TURBO!'
              : st.boostKind === 'rocket'
                ? 'ROCKET START!'
                : st.boostKind === 'pad'
                  ? 'BOOST PAD!'
                  : st.boostKind === 'mini3'
                    ? 'ULTRA MINI-TURBO!'
                    : st.boostKind === 'mini2'
                      ? 'SUPER MINI-TURBO!'
                      : 'MINI-TURBO!';
      this.statusEl.textContent = label;
      this.statusEl.style.color = st.boostKind === 'mini3' ? '#e879f9' : '#38bdf8';
    } else if (st.slipstreamProgress > 0.1) {
      this.statusEl.textContent = `SCIA ${Math.round(st.slipstreamProgress * 100)}%`;
      this.statusEl.style.color = '#7dd3fc';
    } else if (st.driftDir !== 0) {
      const labels = ['DRIFT...', 'DRIFT BLU', 'DRIFT ARANCIO', 'DRIFT VIOLA'];
      const colors = ['#e2e8f0', '#38bdf8', '#fb923c', '#e879f9'];
      this.statusEl.textContent = labels[st.driftLevel];
      this.statusEl.style.color = colors[st.driftLevel];
    } else if (st.surface === 'offroad') {
      this.statusEl.textContent = 'FUORISTRADA';
      this.statusEl.style.color = '#86efac';
    } else {
      this.statusEl.textContent = '';
    }

    if (bannerText) {
      this.bannerEl.classList.add('visible');
      this.bannerMainEl.textContent = bannerText;
      this.bannerMainEl.style.color = bannerColor;
      this.bannerSubEl.textContent = bannerSub;
    } else {
      this.bannerEl.classList.remove('visible');
    }

    if (player.finished && !hideFinishPanel) {
      this.finishPanelEl.classList.add('visible');
      const sorted = [...race.racers].sort((a, b) => a.rank - b.rank);
      this.finishListEl.innerHTML = sorted
        .map(
          (r) => `
          <div class="finish-row ${r.isPlayer ? 'me' : ''}">
            <span>${r.rank}°</span>
            <span class="dot" style="background:${r.character.dotColor}"></span>
            <span class="name">${r.character.name}${r.isPlayer ? ' (TU)' : ''}</span>
            <span class="mono">${r.finished ? formatTime(r.finishTime) : 'In gara'}</span>
          </div>`,
        )
        .join('');
    } else {
      this.finishPanelEl.classList.remove('visible');
    }

    this.drawMinimap(trackMath, race.racers);
  }

  private drawMinimap(tm: TrackMath, racers: RacerEntry[]): void {
    const ctx = this.mapCtx;
    const { minX, minZ, scale, offsetX, offsetY } = this.mapBounds;
    ctx.clearRect(0, 0, this.mapCanvas.width, this.mapCanvas.height);

    const toX = (x: number) => offsetX + (x - minX) * scale;
    const toY = (z: number) => offsetY + (z - minZ) * scale;

    ctx.beginPath();
    for (let i = 0; i < tm.samples.length; i += 2) {
      const p = tm.samples[i].position;
      if (i === 0) ctx.moveTo(toX(p.x), toY(p.z));
      else ctx.lineTo(toX(p.x), toY(p.z));
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    const s0 = tm.samples[0].position;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(toX(s0.x) - 4, toY(s0.z) - 4, 8, 8);

    const ordered = [...racers].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer));
    for (const r of ordered) {
      const p = r.physics.state.position;
      const x = toX(p.x);
      const y = toY(p.z);
      ctx.beginPath();
      ctx.arc(x, y, r.isPlayer ? 6.2 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = r.character.dotColor;
      ctx.fill();
      ctx.lineWidth = r.isPlayer ? 2.6 : 1.3;
      ctx.strokeStyle = r.isPlayer ? '#ffffff' : '#0f172a';
      ctx.stroke();
    }
  }
}
