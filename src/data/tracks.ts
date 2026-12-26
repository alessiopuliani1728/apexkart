export type TrackEnvironment = 'solar' | 'canyon' | 'neon' | 'skyway';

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

export interface RampDef {
  t: number;
  lateralOffset: number;
  length: number;
  width: number;
  launchVelY: number;
}

export interface ObstacleDef {
  t: number;
  lateralOffset: number;
  radius: number;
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
  translucentRoad?: boolean;
  fallOnNoGuardrail?: boolean; // Neon Docks water & Skyway Apex void
}

export interface TrackDefinition {
  id: string;
  name: string;
  difficulty: 'Facile' | 'Media' | 'Medio-Difficile' | 'Difficile';
  environment: TrackEnvironment;
  description: string;
  offroadMargin: number;
  controlPoints: TrackControlPoint[];
  boostPads: BoostPadDef[];
  ramps: RampDef[];
  obstacles: ObstacleDef[];
  theme: TrackTheme;
}

// 1. Circuito Solare (Facile — Giorno)
export const CIRCUITO_SOLARE: TrackDefinition = {
  id: 'circuito-solare',
  name: 'Circuito Solare',
  difficulty: 'Facile',
  environment: 'solar',
  description: 'Pista ampia diurna con 2 chicane morbide e scorciatoia erbosa finale.',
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
    { x: 0, y: 0, z: 40, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 0, z: -40, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 25, y: 0.6, z: -115, width: 19, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 95, y: 1.5, z: -140, width: 19, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 165, y: 1.8, z: -105, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 190, y: 1.2, z: -40, width: 18, banking: 0.04, guardrailLeft: true, guardrailRight: true },
    { x: 165, y: 0.4, z: 25, width: 18, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 180, y: 0, z: 95, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 140, y: 0.5, z: 155, width: 20, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 65, y: 0.3, z: 160, width: 19, banking: -0.04, guardrailLeft: true, guardrailRight: false },
    { x: 18, y: 0, z: 115, width: 19, banking: -0.03, guardrailLeft: true, guardrailRight: false },
  ],
  boostPads: [
    { t: 0.24, lateralOffset: -2.5, length: 11, width: 4.5 },
    { t: 0.63, lateralOffset: 2.0, length: 11, width: 4.5 },
  ],
  ramps: [],
  obstacles: [],
};

// 2. Canyon Polvere (Media — Tramonto)
export const CANYON_POLVERE: TrackDefinition = {
  id: 'canyon-polvere',
  name: 'Canyon Polvere',
  difficulty: 'Media',
  environment: 'canyon',
  description: 'Curve sopraelevate al tramonto, saliscendi, 2 rampe Trick e massi fissi.',
  offroadMargin: 24,
  theme: {
    skyColor: 0xf97316,
    fogColor: 0xfdba74,
    groundColor: 0xc26a3a,
    asphaltColor: 0x4b3b34,
    curbPrimary: 0xf59e0b,
    curbSecondary: 0x7c2d12,
    sunColor: 0xffedd5,
    ambientColor: 0xfb923c,
  },
  controlPoints: [
    { x: 0, y: 0, z: 50, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 2.0, z: -45, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 45, y: 7.5, z: -125, width: 20, banking: -0.1, guardrailLeft: true, guardrailRight: true },
    { x: 135, y: 9.0, z: -140, width: 20, banking: -0.1, guardrailLeft: true, guardrailRight: true },
    { x: 215, y: 4.0, z: -85, width: 24, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 205, y: 1.5, z: 15, width: 24, banking: 0.05, guardrailLeft: true, guardrailRight: true },
    { x: 140, y: 6.0, z: 80, width: 19, banking: -0.08, guardrailLeft: true, guardrailRight: true },
    { x: 165, y: 8.5, z: 160, width: 19, banking: -0.09, guardrailLeft: true, guardrailRight: true },
    { x: 85, y: 4.5, z: 185, width: 20, banking: -0.08, guardrailLeft: true, guardrailRight: true },
    { x: 15, y: 1.0, z: 125, width: 18, banking: -0.04, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.56, lateralOffset: -3.0, length: 11, width: 4.5 },
  ],
  ramps: [
    { t: 0.17, lateralOffset: 0, length: 10, width: 7.5, launchVelY: 13.5 },
    { t: 0.74, lateralOffset: 0, length: 10, width: 7.5, launchVelY: 13.5 },
  ],
  obstacles: [
    { t: 0.42, lateralOffset: -4.8, radius: 2.3 },
    { t: 0.45, lateralOffset: 4.2, radius: 2.5 },
    { t: 0.48, lateralOffset: -1.5, radius: 2.2 },
  ],
};

// 3. Neon Docks (Medio-Difficile — Notte)
export const NEON_DOCKS: TrackDefinition = {
  id: 'neon-docks',
  name: 'Neon Docks',
  difficulty: 'Medio-Difficile',
  environment: 'neon',
  description: 'Molo cyberpunk notturno: tornanti da drift, ponte senza barriere e 3 boost finali.',
  offroadMargin: 12,
  theme: {
    skyColor: 0x090d1f,
    fogColor: 0x131936,
    groundColor: 0x0a2540, // Dark water surface
    asphaltColor: 0x181e2c,
    curbPrimary: 0x06b6d4,
    curbSecondary: 0xec4899,
    sunColor: 0x38bdf8,
    ambientColor: 0x6366f1,
    fallOnNoGuardrail: true,
  },
  controlPoints: [
    { x: 0, y: 2.5, z: 65, width: 17, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 2.5, z: -55, width: 17, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 55, y: 2.5, z: -115, width: 16, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 135, y: 2.5, z: -115, width: 16, banking: 0, guardrailLeft: true, guardrailRight: true },
    // 180 hairpin
    { x: 175, y: 2.5, z: -60, width: 17, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 125, y: 2.5, z: -10, width: 16, banking: 0, guardrailLeft: true, guardrailRight: true },
    // Narrow open bridge without guardrails (water fall risk!)
    { x: 135, y: 4.2, z: 65, width: 12.5, banking: 0, guardrailLeft: false, guardrailRight: false },
    { x: 145, y: 4.2, z: 135, width: 12.5, banking: 0, guardrailLeft: false, guardrailRight: false },
    // 90 deg turn onto final straight
    { x: 75, y: 2.5, z: 165, width: 17, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 8, y: 2.5, z: 135, width: 17, banking: 0, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    // Chain of 3 boost pads on the final straight
    { t: 0.90, lateralOffset: 0, length: 10, width: 4.8 },
    { t: 0.94, lateralOffset: 0, length: 10, width: 4.8 },
    { t: 0.98, lateralOffset: 0, length: 10, width: 4.8 },
  ],
  ramps: [
    { t: 0.54, lateralOffset: 0, length: 9, width: 6.5, launchVelY: 12.5 },
  ],
  obstacles: [],
};

// 4. Skyway Apex (Difficile — Spazio/Nuvole)
export const SKYWAY_APEX: TrackDefinition = {
  id: 'skyway-apex',
  name: 'Skyway Apex',
  difficulty: 'Difficile',
  environment: 'skyway',
  description: 'Autostrada sospesa tra stelle e nuvole: spirale discendente, metà senza barriere e corsia rischio/ricompensa.',
  offroadMargin: 10,
  theme: {
    skyColor: 0x0b1026,
    fogColor: 0x1e2952,
    groundColor: 0x1e293b,
    asphaltColor: 0x38bdf8,
    curbPrimary: 0xfacc15,
    curbSecondary: 0xa855f7,
    sunColor: 0xfef08a,
    ambientColor: 0x818cf8,
    translucentRoad: true,
    fallOnNoGuardrail: true,
  },
  controlPoints: [
    { x: 0, y: 12, z: 55, width: 17, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 16, z: -45, width: 17, banking: 0, guardrailLeft: true, guardrailRight: true },
    // Climb & high open ridge (no guardrails)
    { x: 55, y: 24, z: -125, width: 15, banking: -0.08, guardrailLeft: false, guardrailRight: false },
    { x: 145, y: 26, z: -135, width: 15, banking: -0.08, guardrailLeft: false, guardrailRight: false },
    // Descending spiral curve (no guardrails on outside)
    { x: 210, y: 18, z: -70, width: 16, banking: -0.12, guardrailLeft: false, guardrailRight: false },
    { x: 195, y: 10, z: 15, width: 16, banking: -0.10, guardrailLeft: false, guardrailRight: false },
    // Strategic split wide section (safe left lane vs narrow risky right edge with 2 boost pads)
    { x: 150, y: 6, z: 105, width: 24, banking: 0, guardrailLeft: true, guardrailRight: false },
    { x: 95, y: 8, z: 165, width: 24, banking: -0.05, guardrailLeft: true, guardrailRight: false },
    { x: 22, y: 11, z: 130, width: 17, banking: -0.04, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.68, lateralOffset: 7.5, length: 11, width: 4.5 },
    { t: 0.75, lateralOffset: 7.5, length: 11, width: 4.5 },
  ],
  ramps: [
    { t: 0.14, lateralOffset: 0, length: 10, width: 7.0, launchVelY: 14.5 },
    { t: 0.86, lateralOffset: 0, length: 10, width: 7.0, launchVelY: 13.5 },
  ],
  obstacles: [],
};

export const TRACKS: TrackDefinition[] = [
  CIRCUITO_SOLARE,
  CANYON_POLVERE,
  NEON_DOCKS,
  SKYWAY_APEX,
];
