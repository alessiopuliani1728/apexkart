import { CHARACTERS, type CharacterDef } from '../data/characters';
import { TRACKS, type TrackDefinition } from '../data/tracks';
import type { InputState } from '../input/InputManager';
import type { VehicleBodyStyle, VehicleConfig, WheelStyle } from '../render/KartMesh';
import { buildTrackPreviewSvg, getCharacterPortraitUrl } from './CharacterPortraits';

export type GameMode = 'gp' | 'single' | 'timetrial';
export type EngineClass = 100 | 150 | 200;
export type MenuScreen = 'none' | 'main' | 'character' | 'track' | 'pause' | 'gp_standings' | 'podium' | 'tt_finish';

export interface StandingRow {
  character: CharacterDef;
  isPlayer: boolean;
  lastRank: number;
  lastPoints: number;
  totalPoints: number;
  prevRank: number;
  finishTime: number;
}

export interface MenuAction {
  type: 'start_race' | 'resume' | 'restart' | 'next_gp_race' | 'to_main';
  mode?: GameMode;
  characterIndex?: number;
  trackIndex?: number;
  vehicle?: VehicleConfig;
  engineClass?: EngineClass;
}

const BEST_TIMES_KEY = 'apexkart_best_times_v1';

const BODY_STYLES: { id: VehicleBodyStyle; label: string }[] = [
  { id: 'kart', label: 'Kart Bilanciato' },
  { id: 'bike', label: 'Moto Agile' },
  { id: 'quad', label: 'Quad Pesante' },
];

const WHEEL_STYLES: { id: WheelStyle; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'slick', label: 'Slick Oro' },
  { id: 'monster', label: 'Monster' },
];

const GLIDER_COLORS: { hex: number; label: string }[] = [
  { hex: 0x38bdf8, label: 'Ciano' },
  { hex: 0xfacc15, label: 'Oro' },
  { hex: 0xe879f9, label: 'Fucsia' },
  { hex: 0x22c55e, label: 'Lime' },
];

const CC_OPTIONS: EngineClass[] = [100, 150, 200];
const TRACK_ACCENTS = ['#22c55e', '#f59e0b', '#22d3ee', '#a855f7'];

export function getBestTime(trackId: string): number | null {
  try {
    const raw = localStorage.getItem(BEST_TIMES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[trackId] === 'number' ? map[trackId] : null;
  } catch {
    return null;
  }
}

export function saveBestTime(trackId: string, timeSec: number): boolean {
  try {
    const raw = localStorage.getItem(BEST_TIMES_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const prev = map[trackId];
    if (prev === undefined || timeSec < prev) {
      map[trackId] = timeSec;
      localStorage.setItem(BEST_TIMES_KEY, JSON.stringify(map));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function statBar(label: string, val: number): string {
  return `<div class="stat-row"><span>${label}</span><div class="stat-track"><div class="stat-fill" style="width:${val * 20}%"></div></div></div>`;
}

export class Menus {
  private readonly root: HTMLDivElement;
  public screen: MenuScreen = 'main';
  public selectedMode: GameMode = 'gp';
  public selectedChar = 0;
  public selectedTrack = 0;
  public selectedBody = 0;
  public selectedWheels = 0;
  public selectedGlider = 0;
  public selectedCC = 1; // default 150cc

  public onPreviewChange: ((charIdx: number, vehicle: VehicleConfig, showGlider: boolean) => void) | null = null;

  private cursor = 0;
  private garageRow = 0; // 0=char, 1=body, 2=wheels, 3=glider, 4=cc
  private gpRaceIndex = 0;
  private standings: StandingRow[] = [];
  private isSinglePostRace = false;
  private ttResult: { time: number; best: number | null; isRecord: boolean; trackName: string } | null = null;
  private pendingClickAction: MenuAction | null = null;
  private lastGamepadConnected = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'menu-overlay';
    parent.appendChild(this.root);
    this.render();
  }

  public getVehicleConfig(): VehicleConfig {
    return {
      bodyStyle: BODY_STYLES[this.selectedBody].id,
      wheelStyle: WHEEL_STYLES[this.selectedWheels].id,
      gliderColor: GLIDER_COLORS[this.selectedGlider].hex,
    };
  }

  public getEngineClass(): EngineClass {
    return CC_OPTIONS[this.selectedCC];
  }

  private notifyPreview(): void {
    if (this.onPreviewChange) {
      this.onPreviewChange(this.selectedChar, this.getVehicleConfig(), this.garageRow === 3);
    }
  }

  public show(screen: MenuScreen): void {
    this.screen = screen;
    this.cursor = 0;
    this.garageRow = 0;
    this.root.classList.toggle('hidden', screen === 'none');
    const isSplit = screen === 'character' || screen === 'gp_standings' || screen === 'podium';
    this.root.classList.toggle('side-right', isSplit);
    if (screen === 'character') this.notifyPreview();
    if (screen !== 'none') this.render();
    else this.root.innerHTML = '';
  }

  public showGpResults(standings: StandingRow[], gpRaceIndex: number, isFinalPodium: boolean, isSingle = false): void {
    this.standings = standings;
    this.gpRaceIndex = gpRaceIndex;
    this.isSinglePostRace = isSingle;
    this.show(isFinalPodium ? 'podium' : 'gp_standings');
  }

  public showTimeTrialFinish(trackName: string, time: number, best: number | null, isRecord: boolean): void {
    this.ttResult = { trackName, time, best, isRecord };
    this.show('tt_finish');
  }

  public update(input: InputState): MenuAction | null {
    // Process pending mouse click actions BEFORE checking screen === 'none'!
    if (this.pendingClickAction) {
      const act = this.pendingClickAction;
      this.pendingClickAction = null;
      return act;
    }

    if (this.screen === 'none') return null;

    if (input.gamepadConnected !== this.lastGamepadConnected) {
      this.lastGamepadConnected = input.gamepadConnected;
      this.render();
    }

    if (this.screen === 'main') {
      const count = 3;
      if (input.menuUp) { this.cursor = (this.cursor + count - 1) % count; this.render(); }
      if (input.menuDown) { this.cursor = (this.cursor + 1) % count; this.render(); }
      if (input.menuConfirm) {
        this.selectedMode = (['gp', 'single', 'timetrial'] as GameMode[])[this.cursor];
        this.show('character');
      }
      return null;
    }

    if (this.screen === 'character') {
      if (input.menuUp) { this.garageRow = (this.garageRow + 4) % 5; this.notifyPreview(); this.render(); }
      if (input.menuDown) { this.garageRow = (this.garageRow + 1) % 5; this.notifyPreview(); this.render(); }
      const dir = input.menuRight ? 1 : input.menuLeft ? -1 : 0;
      if (dir !== 0) {
        if (this.garageRow === 0) this.selectedChar = (this.selectedChar + dir + CHARACTERS.length) % CHARACTERS.length;
        else if (this.garageRow === 1) this.selectedBody = (this.selectedBody + dir + BODY_STYLES.length) % BODY_STYLES.length;
        else if (this.garageRow === 2) this.selectedWheels = (this.selectedWheels + dir + WHEEL_STYLES.length) % WHEEL_STYLES.length;
        else if (this.garageRow === 3) this.selectedGlider = (this.selectedGlider + dir + GLIDER_COLORS.length) % GLIDER_COLORS.length;
        else if (this.garageRow === 4) this.selectedCC = (this.selectedCC + dir + CC_OPTIONS.length) % CC_OPTIONS.length;
        this.notifyPreview();
        this.render();
      }
      if (input.menuBack) { this.show('main'); return null; }
      if (input.menuConfirm) {
        if (this.selectedMode === 'gp') {
          this.show('none');
          return {
            type: 'start_race',
            mode: 'gp',
            characterIndex: this.selectedChar,
            trackIndex: 0,
            vehicle: this.getVehicleConfig(),
            engineClass: this.getEngineClass(),
          };
        }
        this.show('track');
      }
      return null;
    }

    if (this.screen === 'track') {
      const count = TRACKS.length;
      if (input.menuLeft || input.menuUp) { this.selectedTrack = (this.selectedTrack + count - 1) % count; this.render(); }
      if (input.menuRight || input.menuDown) { this.selectedTrack = (this.selectedTrack + 1) % count; this.render(); }
      if (input.menuBack) { this.show('character'); return null; }
      if (input.menuConfirm) {
        this.show('none');
        return {
          type: 'start_race',
          mode: this.selectedMode,
          characterIndex: this.selectedChar,
          trackIndex: this.selectedTrack,
          vehicle: this.getVehicleConfig(),
          engineClass: this.getEngineClass(),
        };
      }
      return null;
    }

    if (this.screen === 'pause') {
      const count = 3;
      if (input.menuUp) { this.cursor = (this.cursor + count - 1) % count; this.render(); }
      if (input.menuDown) { this.cursor = (this.cursor + 1) % count; this.render(); }
      if (input.menuBack || input.pausePressed) { this.show('none'); return { type: 'resume' }; }
      if (input.menuConfirm) {
        this.show('none');
        if (this.cursor === 0) return { type: 'resume' };
        if (this.cursor === 1) return { type: 'restart' };
        return { type: 'to_main' };
      }
      return null;
    }

    if (this.screen === 'gp_standings') {
      if (input.menuConfirm) {
        this.show('none');
        return { type: this.isSinglePostRace ? 'restart' : 'next_gp_race' };
      }
      if (input.menuBack) { this.show('main'); return { type: 'to_main' }; }
      return null;
    }

    if (this.screen === 'podium' || this.screen === 'tt_finish') {
      if (input.menuConfirm) {
        if (this.screen === 'tt_finish') { this.show('none'); return { type: 'restart' }; }
        this.show('main');
        return { type: 'to_main' };
      }
      if (input.menuBack) { this.show('main'); return { type: 'to_main' }; }
      return null;
    }

    return null;
  }

  private badgeHtml(): string {
    const cls = this.lastGamepadConnected ? 'input-badge gamepad' : 'input-badge';
    const label = this.lastGamepadConnected ? 'Gamepad Connesso' : 'Tastiera';
    return `<div class="${cls}"><span class="input-dot"></span><span>${label}</span></div>`;
  }

  private render(): void {
    if (this.screen === 'none') {
      this.root.innerHTML = '';
      return;
    }

    let body = '';
    if (this.screen === 'main') {
      const modes = [
        { title: 'GRAN PREMIO — COPPA APEX', desc: '4 circuiti estesi (3 giri) · 6 piloti · Classifica a punti e Podio 3D' },
        { title: 'CORSA SINGOLA', desc: 'Scegli pilota, veicolo, cilindrata e circuito contro 5 CPU' },
        { title: 'PROVA A TEMPO (TIME TRIAL)', desc: 'Da solo in pista · 3 Nitro Cell · Salva i tuoi record' },
      ];
      const rosterPreview = CHARACTERS.map(
        (c) => `<img class="roster-mini-face" src="${getCharacterPortraitUrl(c.id)}" alt="${c.name}" title="${c.name}" />`,
      ).join('');
      body = `
        <div class="menu-card main-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">D-Pad/Stick · A Conferma · B Indietro</span></div>
          <h1 class="game-title">TURBO APEX KART</h1>
          <p class="game-sub">Arcade Kart Racing 3D · Deluxe Edition</p>
          <div class="roster-strip-banner">${rosterPreview}</div>
          <div class="menu-list">
            ${modes
              .map(
                (m, i) => `
              <button class="menu-btn ${this.cursor === i ? 'selected' : ''}" data-main="${i}">
                <div class="btn-title">${m.title}</div>
                <div class="btn-desc">${m.desc}</div>
              </button>`,
              )
              .join('')}
          </div>
        </div>`;
    } else if (this.screen === 'character') {
      const ch = CHARACTERS[this.selectedChar];
      const rows = [
        { label: 'PILOTA', val: `${ch.name} (${ch.weightClass})` },
        { label: 'VEICOLO', val: BODY_STYLES[this.selectedBody].label },
        { label: 'RUOTE', val: WHEEL_STYLES[this.selectedWheels].label },
        { label: 'DELTAPLANO', val: GLIDER_COLORS[this.selectedGlider].label },
        { label: 'CILINDRATA', val: `${CC_OPTIONS[this.selectedCC]}cc` },
      ];
      const facesHtml = CHARACTERS.map(
        (c, idx) => `
          <button class="char-face-btn ${this.selectedChar === idx ? 'selected' : ''}" data-char-pick="${idx}" title="${c.name}">
            <img src="${getCharacterPortraitUrl(c.id)}" alt="${c.name}" />
            <span>${c.name}</span>
          </button>`,
      ).join('');

      body = `
        <div class="menu-card garage-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">▲▼ Riga · ◀▶ Cambia · A Avvia</span></div>
          <h2>GARAGE 3D</h2>
          <div class="char-face-grid">${facesHtml}</div>
          <div class="garage-rows">
            ${rows
              .map(
                (r, idx) => `
              <div class="garage-row ${this.garageRow === idx ? 'selected' : ''}" data-grow="${idx}">
                <span class="grow-label">${r.label}</span>
                <div class="grow-ctrl">
                  <button class="grow-arrow" data-gstep="${idx}:-1">◀</button>
                  <span class="grow-val">${r.val}</span>
                  <button class="grow-arrow" data-gstep="${idx}:1">▶</button>
                </div>
              </div>`,
              )
              .join('')}
          </div>
          <div class="char-detail compact">
            <div class="char-stats">
              ${statBar('VEL', ch.stats.vel)}
              ${statBar('ACC', ch.stats.acc)}
              ${statBar('MAN', ch.stats.man)}
              ${statBar('PES', ch.stats.pes)}
              ${statBar('MTB', ch.stats.mtb)}
            </div>
            <div class="char-perk">
              <div class="perk-header">
                <img class="char-avatar-lg" src="${getCharacterPortraitUrl(ch.id)}" alt="${ch.name}" />
                <div>
                  <div class="perk-title">${ch.perkName}</div>
                  <div class="perk-desc">${ch.perkDesc}</div>
                </div>
              </div>
              <button class="confirm-cta nowrap" data-confirm="1">CONFERMA (A) ▶</button>
            </div>
          </div>
        </div>`;
    } else if (this.screen === 'track') {
      const tr: TrackDefinition = TRACKS[this.selectedTrack];
      const best = getBestTime(tr.id);
      body = `
        <div class="menu-card wide-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">◀ ▶ Cambia Pista · A Avvia · B Indietro</span></div>
          <h2>SCEGLI CIRCUITO (${this.getEngineClass()}cc)</h2>
          <div class="track-grid">
            ${TRACKS.map(
              (t, i) => `
              <button class="track-tile ${this.selectedTrack === i ? 'selected' : ''}" data-track="${i}">
                <div class="track-tile-row">
                  <div>
                    <div class="track-name">${i + 1}. ${t.name}</div>
                    <div class="track-diff">${t.difficulty}</div>
                  </div>
                  ${buildTrackPreviewSvg(t.controlPoints, TRACK_ACCENTS[i % TRACK_ACCENTS.length])}
                </div>
              </button>`,
            ).join('')}
          </div>
          <div class="track-detail">
            <p>${tr.description}</p>
            <div class="track-meta">
              <span>Boost Pad: ${tr.boostPads.length} · Rampe Trick: ${tr.ramps.length}</span>
              <span>Miglior Tempo: <strong>${best !== null ? fmtTime(best) : '--:--.--'}</strong></span>
            </div>
            <button class="confirm-cta nowrap" data-confirm="1">AVVIA GARA ▶</button>
          </div>
        </div>`;
    } else if (this.screen === 'pause') {
      const items = ['RIPRENDI', 'RIAVVIA GARA', 'TORNA AL MENU'];
      body = `
        <div class="menu-card pause-card">
          <h2>PAUSA</h2>
          <div class="menu-list">
            ${items
              .map(
                (label, i) =>
                  `<button class="menu-btn ${this.cursor === i ? 'selected' : ''}" data-pause="${i}"><div class="btn-title">${label}</div></button>`,
              )
              .join('')}
          </div>
        </div>`;
    } else if (this.screen === 'gp_standings' || this.screen === 'podium') {
      const isPodium = this.screen === 'podium';
      const sorted = [...this.standings].sort((a, b) =>
        this.isSinglePostRace ? a.lastRank - b.lastRank : b.totalPoints - a.totalPoints,
      );
      const playerRow = sorted.find((r) => r.isPlayer);
      const playerPts = playerRow?.totalPoints ?? 0;
      const stars = playerPts >= 54 ? 3 : playerPts >= 42 ? 2 : playerPts >= 28 ? 1 : 0;
      const starsHtml = isPodium
        ? `<div class="star-rating">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>`
        : '';

      const title = isPodium
        ? '🏆 PODIO COPPA APEX'
        : this.isSinglePostRace
          ? 'RISULTATI GARA'
          : `CLASSIFICA GARA ${this.gpRaceIndex + 1}/4`;

      body = `
        <div class="menu-card side-drawer">
          <h2>${title}</h2>
          ${starsHtml}
          <div class="finish-list">
            ${sorted
              .map((r, idx) => {
                const newPos = idx + 1;
                const diff = r.prevRank - newPos;
                const arrow =
                  !this.isSinglePostRace && diff > 0
                    ? '<span class="arrow-up">▲</span>'
                    : !this.isSinglePostRace && diff < 0
                      ? '<span class="arrow-down">▼</span>'
                      : '';
                const ptsCol = this.isSinglePostRace
                  ? fmtTime(r.finishTime)
                  : `<span class="pts-gain">+${r.lastPoints}</span> <strong>${r.totalPoints} pt</strong> ${arrow}`;
                return `
                  <div class="finish-row slide-in ${r.isPlayer ? 'me' : ''}" style="animation-delay:${idx * 0.08}s">
                    <span>${newPos}°</span>
                    <img class="char-avatar-sm" src="${getCharacterPortraitUrl(r.character.id)}" alt="${r.character.name}" />
                    <span class="name">${r.character.name}${r.isPlayer ? ' (TU)' : ''}</span>
                    <span class="mono">${ptsCol}</span>
                  </div>`;
              })
              .join('')}
          </div>
          <button class="confirm-cta nowrap" data-gp-next="1">
            ${isPodium ? 'TORNA AL MENU (A)' : this.isSinglePostRace ? 'RIGIOCA (A)' : 'PROSSIMA GARA ▶ (A)'}
          </button>
          ${!isPodium ? '<button class="menu-btn compact-back" data-tt-menu="1"><div class="btn-title">MENU PRINCIPALE (B)</div></button>' : ''}
        </div>`;
    } else if (this.screen === 'tt_finish' && this.ttResult) {
      const r = this.ttResult;
      body = `
        <div class="menu-card pause-card">
          <h2>${r.isRecord ? '🏆 NUOVO RECORD!' : 'PROVA COMPLETATA'}</h2>
          <p class="game-sub">${r.trackName}</p>
          <div class="tt-time">${fmtTime(r.time)}</div>
          <p class="game-sub">Miglior Tempo: ${r.best !== null ? fmtTime(r.best) : fmtTime(r.time)}</p>
          <button class="confirm-cta nowrap" data-tt-retry="1">RIPROVA (A)</button>
          <button class="menu-btn" data-tt-menu="1"><div class="btn-title">TORNA AL MENU (B)</div></button>
        </div>`;
    }

    this.root.innerHTML = body;
    this.bindMouseClicks();
  }

  private bindMouseClicks(): void {
    this.root.querySelectorAll('[data-main]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.main);
        this.cursor = idx;
        this.selectedMode = (['gp', 'single', 'timetrial'] as GameMode[])[idx];
        this.show('character');
      });
    });
    this.root.querySelectorAll('[data-char-pick]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedChar = Number((el as HTMLElement).dataset.charPick);
        this.garageRow = 0;
        this.notifyPreview();
        this.render();
      });
    });
    this.root.querySelectorAll('[data-grow]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-gstep]')) return;
        this.garageRow = Number((el as HTMLElement).dataset.grow);
        this.notifyPreview();
        this.render();
      });
    });
    this.root.querySelectorAll('[data-gstep]').forEach((el) => {
      el.addEventListener('click', () => {
        const [rStr, dStr] = ((el as HTMLElement).dataset.gstep ?? '0:1').split(':');
        const row = Number(rStr);
        const dir = Number(dStr);
        this.garageRow = row;
        if (row === 0) this.selectedChar = (this.selectedChar + dir + CHARACTERS.length) % CHARACTERS.length;
        else if (row === 1) this.selectedBody = (this.selectedBody + dir + BODY_STYLES.length) % BODY_STYLES.length;
        else if (row === 2) this.selectedWheels = (this.selectedWheels + dir + WHEEL_STYLES.length) % WHEEL_STYLES.length;
        else if (row === 3) this.selectedGlider = (this.selectedGlider + dir + GLIDER_COLORS.length) % GLIDER_COLORS.length;
        else if (row === 4) this.selectedCC = (this.selectedCC + dir + CC_OPTIONS.length) % CC_OPTIONS.length;
        this.notifyPreview();
        this.render();
      });
    });
    this.root.querySelectorAll('[data-track]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedTrack = Number((el as HTMLElement).dataset.track);
        this.render();
      });
    });
    this.root.querySelector('[data-confirm]')?.addEventListener('click', () => {
      if (this.screen === 'character' && this.selectedMode !== 'gp') {
        this.show('track');
      } else {
        this.pendingClickAction = {
          type: 'start_race',
          mode: this.selectedMode,
          characterIndex: this.selectedChar,
          trackIndex: this.selectedMode === 'gp' ? 0 : this.selectedTrack,
          vehicle: this.getVehicleConfig(),
          engineClass: this.getEngineClass(),
        };
        this.show('none');
      }
    });
    this.root.querySelectorAll('[data-pause]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.pause);
        this.pendingClickAction = idx === 0 ? { type: 'resume' } : idx === 1 ? { type: 'restart' } : { type: 'to_main' };
        this.show('none');
      });
    });
    this.root.querySelector('[data-gp-next]')?.addEventListener('click', () => {
      const isPodium = this.screen === 'podium';
      this.pendingClickAction = {
        type: isPodium ? 'to_main' : this.isSinglePostRace ? 'restart' : 'next_gp_race',
      };
      this.show(isPodium ? 'main' : 'none');
    });
    this.root.querySelector('[data-tt-retry]')?.addEventListener('click', () => {
      this.pendingClickAction = { type: 'restart' };
      this.show('none');
    });
    this.root.querySelector('[data-tt-menu]')?.addEventListener('click', () => {
      this.pendingClickAction = { type: 'to_main' };
      this.show('main');
    });
  }
}
