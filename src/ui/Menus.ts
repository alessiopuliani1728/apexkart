import { CHARACTERS, type CharacterDef } from '../data/characters';
import { TRACKS, type TrackDefinition } from '../data/tracks';
import type { InputState } from '../input/InputManager';

export type GameMode = 'gp' | 'single' | 'timetrial';
export type MenuScreen = 'none' | 'main' | 'character' | 'track' | 'pause' | 'gp_standings' | 'podium' | 'tt_finish';

export interface StandingRow {
  character: CharacterDef;
  isPlayer: boolean;
  lastRank: number;
  lastPoints: number;
  totalPoints: number;
  finishTime: number;
}

export interface MenuAction {
  type:
    | 'start_race'
    | 'resume'
    | 'restart'
    | 'next_gp_race'
    | 'to_main';
  mode?: GameMode;
  characterIndex?: number;
  trackIndex?: number;
}

const BEST_TIMES_KEY = 'apexkart_best_times_v1';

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
  private cursor = 0;
  private gpRaceIndex = 0;
  private standings: StandingRow[] = [];
  private ttResult: { time: number; best: number | null; isRecord: boolean; trackName: string } | null = null;
  private pendingClickAction: MenuAction | null = null;
  private lastGamepadConnected = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'menu-overlay';
    parent.appendChild(this.root);
    this.render();
  }

  public show(screen: MenuScreen): void {
    this.screen = screen;
    this.cursor = 0;
    this.root.classList.toggle('hidden', screen === 'none');
    if (screen !== 'none') this.render();
  }

  public showGpResults(standings: StandingRow[], gpRaceIndex: number, isFinalPodium: boolean): void {
    this.standings = standings;
    this.gpRaceIndex = gpRaceIndex;
    this.show(isFinalPodium ? 'podium' : 'gp_standings');
  }

  public showTimeTrialFinish(trackName: string, time: number, best: number | null, isRecord: boolean): void {
    this.ttResult = { trackName, time, best, isRecord };
    this.show('tt_finish');
  }

  public update(input: InputState): MenuAction | null {
    if (this.screen === 'none') return null;

    if (input.gamepadConnected !== this.lastGamepadConnected) {
      this.lastGamepadConnected = input.gamepadConnected;
      this.render();
    }

    if (this.pendingClickAction) {
      const act = this.pendingClickAction;
      this.pendingClickAction = null;
      return act;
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
      const count = CHARACTERS.length;
      if (input.menuLeft || input.menuUp) { this.selectedChar = (this.selectedChar + count - 1) % count; this.render(); }
      if (input.menuRight || input.menuDown) { this.selectedChar = (this.selectedChar + 1) % count; this.render(); }
      if (input.menuBack) { this.show('main'); return null; }
      if (input.menuConfirm) {
        if (this.selectedMode === 'gp') {
          this.show('none');
          return { type: 'start_race', mode: 'gp', characterIndex: this.selectedChar, trackIndex: 0 };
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
      if (input.menuConfirm) { this.show('none'); return { type: 'next_gp_race' }; }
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
        { title: 'GRAN PREMIO — COPPA APEX', desc: '4 gare consecutive (3 giri) · 6 piloti · Classifica a punti e Podio' },
        { title: 'CORSA SINGOLA', desc: 'Scegli pilota e circuito contro 5 avversari CPU' },
        { title: 'PROVA A TEMPO (TIME TRIAL)', desc: 'Da solo in pista · 3 Nitro Cell · Salva i tuoi record' },
      ];
      body = `
        <div class="menu-card main-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">D-Pad/Stick · A Conferma · B Indietro</span></div>
          <h1 class="game-title">TURBO APEX KART</h1>
          <p class="game-sub">Arcade Kart Racing 3D</p>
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
      body = `
        <div class="menu-card wide-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">◀ ▶ Cambia Pilota · A Conferma · B Indietro</span></div>
          <h2>SCEGLI PILOTA</h2>
          <div class="char-grid">
            ${CHARACTERS.map(
              (c, i) => `
              <button class="char-tile ${this.selectedChar === i ? 'selected' : ''}" data-char="${i}">
                <span class="char-swatch" style="background:${c.dotColor}"></span>
                <span class="char-name">${c.name}</span>
                <span class="char-class">${c.weightClass}</span>
              </button>`,
            ).join('')}
          </div>
          <div class="char-detail">
            <div class="char-stats">
              ${statBar('VEL', ch.stats.vel)}
              ${statBar('ACC', ch.stats.acc)}
              ${statBar('MAN', ch.stats.man)}
              ${statBar('PES', ch.stats.pes)}
              ${statBar('MTB', ch.stats.mtb)}
            </div>
            <div class="char-perk">
              <div class="perk-title">PERK: ${ch.perkName}</div>
              <div class="perk-desc">${ch.perkDesc}</div>
              <button class="confirm-cta" data-confirm="1">CONFERMA ${ch.name.toUpperCase()} ▶</button>
            </div>
          </div>
        </div>`;
    } else if (this.screen === 'track') {
      const tr: TrackDefinition = TRACKS[this.selectedTrack];
      const best = getBestTime(tr.id);
      body = `
        <div class="menu-card wide-card">
          <div class="menu-top-bar">${this.badgeHtml()}<span class="menu-nav-tip">◀ ▶ Cambia Pista · A Avvia · B Indietro</span></div>
          <h2>SCEGLI CIRCUITO</h2>
          <div class="track-grid">
            ${TRACKS.map(
              (t, i) => `
              <button class="track-tile ${this.selectedTrack === i ? 'selected' : ''}" data-track="${i}">
                <div class="track-name">${i + 1}. ${t.name}</div>
                <div class="track-diff">${t.difficulty}</div>
              </button>`,
            ).join('')}
          </div>
          <div class="track-detail">
            <p>${tr.description}</p>
            <div class="track-meta">
              <span>Boost Pad: ${tr.boostPads.length} · Rampe Trick: ${tr.ramps.length}</span>
              <span>Miglior Tempo: <strong>${best !== null ? fmtTime(best) : '--:--.--'}</strong></span>
            </div>
            <button class="confirm-cta" data-confirm="1">AVVIA GARA ▶</button>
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
      const sorted = [...this.standings].sort((a, b) => b.totalPoints - a.totalPoints);
      const top3 = sorted.slice(0, 3);
      const podiumHtml = isPodium
        ? `<div class="podium-row">
            <div class="podium-step p2"><span>2°</span><strong>${top3[1]?.character.name ?? ''}</strong><small>${top3[1]?.totalPoints ?? 0} pt</small></div>
            <div class="podium-step p1"><span>🏆 1°</span><strong>${top3[0]?.character.name ?? ''}</strong><small>${top3[0]?.totalPoints ?? 0} pt</small></div>
            <div class="podium-step p3"><span>3°</span><strong>${top3[2]?.character.name ?? ''}</strong><small>${top3[2]?.totalPoints ?? 0} pt</small></div>
          </div>`
        : '';
      body = `
        <div class="menu-card wide-card">
          <h2>${isPodium ? 'PODIO FINALE — COPPA APEX' : `CLASSIFICA DOPO GARA ${this.gpRaceIndex + 1}/4`}</h2>
          ${podiumHtml}
          <div class="finish-list">
            ${sorted
              .map(
                (r, idx) => `
              <div class="finish-row ${r.isPlayer ? 'me' : ''}">
                <span>${idx + 1}°</span>
                <span class="dot" style="background:${r.character.dotColor}"></span>
                <span class="name">${r.character.name}${r.isPlayer ? ' (TU)' : ''}</span>
                <span class="mono">+${r.lastPoints} pt &nbsp;|&nbsp; <strong>${r.totalPoints} pt</strong></span>
              </div>`,
              )
              .join('')}
          </div>
          <button class="confirm-cta" data-gp-next="1">${isPodium ? 'TORNA AL MENU (A)' : 'PROSSIMA GARA ▶ (A)'}</button>
        </div>`;
    } else if (this.screen === 'tt_finish' && this.ttResult) {
      const r = this.ttResult;
      body = `
        <div class="menu-card pause-card">
          <h2>${r.isRecord ? '🏆 NUOVO RECORD!' : 'PROVA COMPLETATA'}</h2>
          <p class="game-sub">${r.trackName}</p>
          <div class="tt-time">${fmtTime(r.time)}</div>
          <p class="game-sub">Miglior Tempo: ${r.best !== null ? fmtTime(r.best) : fmtTime(r.time)}</p>
          <button class="confirm-cta" data-tt-retry="1">RIPROVA (A)</button>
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
    this.root.querySelectorAll('[data-char]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedChar = Number((el as HTMLElement).dataset.char);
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
        this.show('none');
        this.pendingClickAction = {
          type: 'start_race',
          mode: this.selectedMode,
          characterIndex: this.selectedChar,
          trackIndex: this.selectedMode === 'gp' ? 0 : this.selectedTrack,
        };
      }
    });
    this.root.querySelectorAll('[data-pause]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.pause);
        this.show('none');
        this.pendingClickAction = idx === 0 ? { type: 'resume' } : idx === 1 ? { type: 'restart' } : { type: 'to_main' };
      });
    });
    this.root.querySelector('[data-gp-next]')?.addEventListener('click', () => {
      const isPodium = this.screen === 'podium';
      this.show(isPodium ? 'main' : 'none');
      this.pendingClickAction = { type: isPodium ? 'to_main' : 'next_gp_race' };
    });
    this.root.querySelector('[data-tt-retry]')?.addEventListener('click', () => {
      this.show('none');
      this.pendingClickAction = { type: 'restart' };
    });
    this.root.querySelector('[data-tt-menu]')?.addEventListener('click', () => {
      this.show('main');
      this.pendingClickAction = { type: 'to_main' };
    });
  }
}
