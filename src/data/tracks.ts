export interface TrackControlPoint {
  x: number;
  y: number;
  z: number;
  width: number;
  banking: number; // radians
  guardrailLeft: boolean;
  guardrailRight: boolean;
}

export interface BoostPadDef {
  t: number; // normalized [0, 1) along spline
  lateralOffset: number; // meters from center (- left, + right)
  length: number;
  width: number;
}

export interface TrackTheme {
  skyColor: number;
  fogColor: number;
  groundColor: number;
  asphaltColor: number;
  curbPrimary: number;
  curbSecondary: number;
  sunColor: number;
  ambientColor: number;
}

export interface TrackDefinition {
  id: string;
  name: string;
  difficulty: 'Facile' | 'Media' | 'Medio-Difficile' | 'Difficile';
  offroadMargin: number; // max distance beyond road edge before guardrail / out-of-bounds
  controlPoints: TrackControlPoint[];
  boostPads: BoostPadDef[];
  theme: TrackTheme;
}

// Track 1: Circuito Solare (Facile — Giorno)
// Wide deformed oval with 2 gentle chicanes, 2 boost pads, and a grass shortcut before the finish line
export const CIRCUITO_SOLARE: TrackDefinition = {
  id: 'circuito-solare',
  name: 'Circuito Solare',
  difficulty: 'Facile',
  offroadMargin: 22,
  theme: {
    skyColor: 0x6ec6ff,
    fogColor: 0x9cd8ff,
    groundColor: 0x4ca64c,
    asphaltColor: 0x2e333b,
    curbPrimary: 0xe63946,
    curbSecondary: 0xf8fafc,
    sunColor: 0xfff6dc,
    ambientColor: 0x8ec5ff,
  },
  controlPoints: [
    // Start / Finish straight (heading along -Z)
    { x: 0, y: 0, z: 40, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 0, z: -40, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    // Wide Turn 1 (right sweeper)
    { x: 25, y: 0.6, z: -115, width: 19, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 95, y: 1.5, z: -140, width: 19, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    // Chicane 1 (gentle S)
    { x: 165, y: 1.8, z: -105, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 190, y: 1.2, z: -40, width: 18, banking: 0.04, guardrailLeft: true, guardrailRight: true },
    { x: 165, y: 0.4, z: 25, width: 18, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    // Back straight & Chicane 2
    { x: 180, y: 0, z: 95, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 140, y: 0.5, z: 155, width: 20, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    // Final sweeping turn with inner grass shortcut (left guardrail open on inside of turn!)
    { x: 65, y: 0.3, z: 160, width: 19, banking: -0.04, guardrailLeft: true, guardrailRight: false },
    { x: 18, y: 0, z: 115, width: 19, banking: -0.03, guardrailLeft: true, guardrailRight: false },
  ],
  boostPads: [
    { t: 0.24, lateralOffset: -2.5, length: 11, width: 4.5 },
    { t: 0.63, lateralOffset: 2.0, length: 11, width: 4.5 },
  ],
};

export const TRACKS: TrackDefinition[] = [CIRCUITO_SOLARE];
