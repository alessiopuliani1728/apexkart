export type InputSource = 'gamepad' | 'keyboard';

export interface InputState {
  steer: number; // -1 (left) to +1 (right)
  pitch: number; // -1 (stick up / dive) to +1 (stick down / pull up) for glider
  accelerate: number; // 0 to 1
  brake: number; // 0 to 1
  driftHeld: boolean;
  driftPressed: boolean;
  itemHeld: boolean;
  itemPressed: boolean;
  itemReleased: boolean;
  itemDir: -1 | 0 | 1; // -1 backward throw, +1 forward throw
  lookBack: boolean;
  pausePressed: boolean;
  restartPressed: boolean;
  // Menu navigation (prepared for Phase 4)
  menuUp: boolean;
  menuDown: boolean;
  menuLeft: boolean;
  menuRight: boolean;
  menuConfirm: boolean;
  menuBack: boolean;
  source: InputSource;
  gamepadConnected: boolean;
  gamepadName: string;
}

const STICK_DEADZONE = 0.12;
const STICK_EXPONENT = 1.25;

function applyStickCurve(raw: number): number {
  const abs = Math.abs(raw);
  if (abs < STICK_DEADZONE) return 0;
  const norm = Math.min(1, (abs - STICK_DEADZONE) / (1 - STICK_DEADZONE));
  return Math.sign(raw) * Math.pow(norm, STICK_EXPONENT);
}

export class InputManager {
  private keys = new Set<string>();
  private prevDrift = false;
  private prevItem = false;
  private prevPause = false;
  private prevRestart = false;
  private prevMenu = { up: false, down: false, left: false, right: false, confirm: false, back: false };
  private activeSource: InputSource = 'keyboard';
  private gamepadName = '';
  private gamepadConnected = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    this.activeSource = 'keyboard';
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
  };

  private onGamepadConnected = (e: GamepadEvent): void => {
    this.gamepadConnected = true;
    this.gamepadName = e.gamepad.id;
    this.activeSource = 'gamepad';
  };

  private onGamepadDisconnected = (): void => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const active = Array.from(pads).find((p): p is Gamepad => p !== null && p.connected);
    this.gamepadConnected = Boolean(active);
    this.gamepadName = active ? active.id : '';
    if (!active) this.activeSource = 'keyboard';
  };

  private getPrimaryGamepad(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        this.gamepadConnected = true;
        this.gamepadName = p.id;
        return p;
      }
    }
    this.gamepadConnected = false;
    this.gamepadName = '';
    return null;
  }

  private btnVal(gp: Gamepad | null, index: number): number {
    if (!gp || index >= gp.buttons.length) return 0;
    const b = gp.buttons[index];
    return typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0;
  }

  private btnDown(gp: Gamepad | null, index: number): boolean {
    if (!gp || index >= gp.buttons.length) return false;
    return gp.buttons[index].pressed || gp.buttons[index].value > 0.5;
  }

  public poll(): InputState {
    const gp = this.getPrimaryGamepad();

    // Keyboard inputs
    const kbLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const kbRight = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const kbSteer = (kbRight ? 1 : 0) - (kbLeft ? 1 : 0);
    const kbAccel = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbDrift = this.keys.has('Space') || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const kbItem = this.keys.has('KeyE') || this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const kbLookBack = this.keys.has('KeyC');
    const kbPause = this.keys.has('Escape') || this.keys.has('KeyP');
    const kbRestart = this.keys.has('KeyR');

    // Gamepad Standard Mapping (Xbox / PlayStation / USB)
    let gpSteer = 0;
    let gpPitch = 0;
    let gpAccel = 0;
    let gpBrake = 0;
    let gpDrift = false;
    let gpItem = false;
    let gpLookBack = false;
    let gpPause = false;
    let gpUp = false;
    let gpDown = false;
    let gpLeft = false;
    let gpRight = false;
    let gpConfirm = false;
    let gpBack = false;

    if (gp) {
      const stickX = gp.axes.length > 0 ? applyStickCurve(gp.axes[0]) : 0;
      const stickY = gp.axes.length > 1 ? applyStickCurve(gp.axes[1]) : 0;
      const dpadLeft = this.btnDown(gp, 14);
      const dpadRight = this.btnDown(gp, 15);
      const dpadSteer = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
      gpSteer = Math.abs(stickX) > 0 ? stickX : dpadSteer;
      const dpadPitch = (this.btnDown(gp, 13) ? 1 : 0) - (this.btnDown(gp, 12) ? 1 : 0);
      gpPitch = Math.abs(stickY) > 0 ? stickY : dpadPitch;

      // RT/R2 (btn 7) analog accelerate
      gpAccel = this.btnVal(gp, 7);
      // LT/L2 (btn 6) analog or B/Circle (btn 1) brake/reverse
      gpBrake = Math.max(this.btnVal(gp, 6), this.btnDown(gp, 1) ? 1 : 0);
      // A/Cross (btn 0) primary or RB/R1 (btn 5) secondary Hop / Drift / Trick
      gpDrift = this.btnDown(gp, 0) || this.btnDown(gp, 5);
      // LB/L1 (btn 4) or X/Square (btn 2)
      gpItem = this.btnDown(gp, 4) || this.btnDown(gp, 2);
      // Y/Triangle (btn 3)
      gpLookBack = this.btnDown(gp, 3);
      // Start/Options (btn 9)
      gpPause = this.btnDown(gp, 9);

      gpUp = this.btnDown(gp, 12) || stickY < -0.5;
      gpDown = this.btnDown(gp, 13) || stickY > 0.5;
      gpLeft = dpadLeft || stickX < -0.5;
      gpRight = dpadRight || stickX > 0.5;
      gpConfirm = this.btnDown(gp, 0);
      gpBack = this.btnDown(gp, 1);

      if (
        Math.abs(gpSteer) > 0.01 ||
        gpAccel > 0.05 ||
        gpBrake > 0.05 ||
        gpDrift ||
        gpItem ||
        gpLookBack ||
        gpPause
      ) {
        this.activeSource = 'gamepad';
      }
    }

    const steer = Math.abs(gpSteer) > 0.01 ? gpSteer : kbSteer;
    const accelerate = Math.max(gpAccel, kbAccel);
    const brake = Math.max(gpBrake, kbBrake);
    const driftHeld = gpDrift || kbDrift;
    const itemHeld = gpItem || kbItem;
    const lookBack = gpLookBack || kbLookBack;
    const pauseHeld = gpPause || kbPause;

    const menuUpRaw = gpUp || this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const menuDownRaw = gpDown || this.keys.has('ArrowDown') || this.keys.has('KeyS');
    const menuLeftRaw = gpLeft || kbLeft;
    const menuRightRaw = gpRight || kbRight;
    const menuConfirmRaw = gpConfirm || this.keys.has('Enter') || this.keys.has('Space');
    const menuBackRaw = gpBack || this.keys.has('Escape') || this.keys.has('Backspace');

    const itemDir: -1 | 0 | 1 =
      gpDown || this.keys.has('KeyS') || this.keys.has('ArrowDown')
        ? -1
        : gpUp || this.keys.has('KeyQ') || this.keys.has('KeyF')
          ? 1
          : 0;

    const kbPitch = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyQ') || this.keys.has('KeyF') ? 1 : 0);
    const pitch = Math.abs(gpPitch) > 0.01 ? gpPitch : kbPitch;

    const state: InputState = {
      steer,
      pitch,
      accelerate,
      brake,
      driftHeld,
      driftPressed: driftHeld && !this.prevDrift,
      itemHeld,
      itemPressed: itemHeld && !this.prevItem,
      itemReleased: !itemHeld && this.prevItem,
      itemDir,
      lookBack,
      pausePressed: pauseHeld && !this.prevPause,
      restartPressed: kbRestart && !this.prevRestart,
      menuUp: menuUpRaw && !this.prevMenu.up,
      menuDown: menuDownRaw && !this.prevMenu.down,
      menuLeft: menuLeftRaw && !this.prevMenu.left,
      menuRight: menuRightRaw && !this.prevMenu.right,
      menuConfirm: menuConfirmRaw && !this.prevMenu.confirm,
      menuBack: menuBackRaw && !this.prevMenu.back,
      source: this.activeSource,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
    };

    this.prevDrift = driftHeld;
    this.prevItem = itemHeld;
    this.prevPause = pauseHeld;
    this.prevRestart = kbRestart;
    this.prevMenu = {
      up: menuUpRaw,
      down: menuDownRaw,
      left: menuLeftRaw,
      right: menuRightRaw,
      confirm: menuConfirmRaw,
      back: menuBackRaw,
    };

    return state;
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
  }
}
