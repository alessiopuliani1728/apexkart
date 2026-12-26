import type { InputState } from '../input/InputManager';
import type { KartState } from '../game/KartPhysics';

export class Phase1Overlay {
  private readonly root: HTMLDivElement;
  private readonly badgeEl: HTMLDivElement;
  private readonly badgeTextEl: HTMLSpanElement;
  private readonly speedEl: HTMLSpanElement;
  private readonly statusEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly bannerMainEl: HTMLDivElement;
  private readonly bannerSubEl: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-overlay';
    this.root.innerHTML = `
      <div class="input-badge" data-role="badge">
        <span class="input-dot"></span>
        <span data-role="badge-text">Tastiera</span>
      </div>
      <div class="center-banner" data-role="banner">
        <div data-role="banner-main">3</div>
        <div class="center-sub" data-role="banner-sub"></div>
      </div>
      <div class="controls-hint">
        <strong>Circuito Solare</strong> (Fase 1)<br/>
        Sterza: Stick Sx / A-D &nbsp;|&nbsp; Accelera: RT / A / W &nbsp;|&nbsp; Freno: LT / B / S<br/>
        Hop/Drift: RB / Spazio &nbsp;|&nbsp; Guarda Indietro: Y / C &nbsp;|&nbsp; Riavvia: R
      </div>
      <div class="speed-panel">
        <div>
          <span class="speed-value" data-role="speed">0</span>
          <span class="speed-unit">KM/H</span>
        </div>
        <div class="status-tag" data-role="status"></div>
      </div>
    `;
    parent.appendChild(this.root);

    this.badgeEl = this.root.querySelector('[data-role="badge"]') as HTMLDivElement;
    this.badgeTextEl = this.root.querySelector('[data-role="badge-text"]') as HTMLSpanElement;
    this.speedEl = this.root.querySelector('[data-role="speed"]') as HTMLSpanElement;
    this.statusEl = this.root.querySelector('[data-role="status"]') as HTMLDivElement;
    this.bannerEl = this.root.querySelector('[data-role="banner"]') as HTMLDivElement;
    this.bannerMainEl = this.root.querySelector('[data-role="banner-main"]') as HTMLDivElement;
    this.bannerSubEl = this.root.querySelector('[data-role="banner-sub"]') as HTMLDivElement;
  }

  public update(state: KartState, input: InputState, bannerText: string, bannerSub: string, bannerColor: string): void {
    // Connection badge
    this.badgeEl.classList.toggle('gamepad', input.gamepadConnected);
    this.badgeTextEl.textContent = input.gamepadConnected ? 'Gamepad Connesso' : 'Tastiera';

    // Speedometer (m/s -> km/h visual)
    const kmh = Math.round(Math.abs(state.speed) * 3.6);
    this.speedEl.textContent = String(kmh);

    // Status tag (boost / drift level / surface / stall)
    if (state.respawnTimer > 0) {
      this.statusEl.textContent = 'RECUPERO IN PISTA...';
      this.statusEl.style.color = '#fbbf24';
    } else if (state.stallTimer > 0) {
      this.statusEl.textContent = 'STALLO MOTORE!';
      this.statusEl.style.color = '#ef4444';
    } else if (state.boostTimer > 0) {
      const label =
        state.boostKind === 'rocket'
          ? 'ROCKET START!'
          : state.boostKind === 'pad'
            ? 'BOOST PAD!'
            : state.boostKind === 'mini3'
              ? 'ULTRA MINI-TURBO!'
              : state.boostKind === 'mini2'
                ? 'SUPER MINI-TURBO!'
                : 'MINI-TURBO!';
      this.statusEl.textContent = label;
      this.statusEl.style.color = state.boostKind === 'mini3' ? '#c084fc' : '#38bdf8';
    } else if (state.driftDir !== 0) {
      const labels = ['DRIFT...', 'DRIFT LV.1 (BLU)', 'DRIFT LV.2 (ARANCIO)', 'DRIFT LV.3 (VIOLA)'];
      const colors = ['#e2e8f0', '#38bdf8', '#fb923c', '#c084fc'];
      this.statusEl.textContent = labels[state.driftLevel];
      this.statusEl.style.color = colors[state.driftLevel];
    } else if (state.surface === 'offroad') {
      this.statusEl.textContent = 'FUORISTRADA';
      this.statusEl.style.color = '#86efac';
    } else {
      this.statusEl.textContent = '';
    }

    // Center banner (countdown / GO / Pause)
    if (bannerText) {
      this.bannerEl.classList.add('visible');
      this.bannerMainEl.textContent = bannerText;
      this.bannerMainEl.style.color = bannerColor;
      this.bannerSubEl.textContent = bannerSub;
    } else {
      this.bannerEl.classList.remove('visible');
    }
  }
}
