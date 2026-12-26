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

// 1. Circuito Solare (~1,520m — Festival Grand Prix Park)
export const CIRCUITO_SOLARE: TrackDefinition = {
  id: 'circuito-solare',
  name: 'Circuito Solare',
  difficulty: 'Facile',
  environment: 'solar',
  description: 'Grande parco festival tra tribune in festa, ruota panoramica gigante, mongolfiere, chicane collinari e scorciatoia sull’erba.',
  offroadMargin: 18,
  theme: {
    skyColor: 0x4aa8f8,
    fogColor: 0xa5dcff,
    groundColor: 0x3b9b44,
    asphaltColor: 0x2a303c,
    curbPrimary: 0xe63946,
    curbSecondary: 0xf8fafc,
    sunColor: 0xfff6dc,
    ambientColor: 0x93c5fd,
  },
  controlPoints: [
    { x: 0, y: 0, z: 85, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 0, z: -85, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 55, y: 2.0, z: -185, width: 20, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 175, y: 4.5, z: -215, width: 20, banking: -0.07, guardrailLeft: true, guardrailRight: true },
    { x: 285, y: 7.5, z: -155, width: 19, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 250, y: 5.5, z: -55, width: 19, banking: 0.06, guardrailLeft: true, guardrailRight: true },
    { x: 325, y: 3.0, z: 25, width: 20, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 340, y: 1.5, z: 145, width: 20, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 265, y: 2.2, z: 240, width: 21, banking: -0.07, guardrailLeft: true, guardrailRight: true },
    { x: 165, y: 1.8, z: 220, width: 20, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 120, y: 0.8, z: 140, width: 19, banking: 0.05, guardrailLeft: true, guardrailRight: true },
    { x: 65, y: 0.4, z: 215, width: 20, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 14, y: 0, z: 170, width: 19, banking: -0.03, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.16, lateralOffset: -3.0, length: 12, width: 4.8 },
    { t: 0.38, lateralOffset: 2.8, length: 12, width: 4.8 },
    { t: 0.62, lateralOffset: -2.5, length: 12, width: 4.8 },
    { t: 0.86, lateralOffset: 0, length: 12, width: 5.0 },
  ],
  ramps: [
    { t: 0.28, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 13.2 },
    { t: 0.54, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 13.0 },
  ],
  obstacles: [],
};

// 2. Canyon Polvere (~1,620m — Red-Rock Badlands & Dino Fossil Gorge)
export const CANYON_POLVERE: TrackDefinition = {
  id: 'canyon-polvere',
  name: 'Canyon Polvere',
  difficulty: 'Media',
  environment: 'canyon',
  description: 'Lunghissimo canyon al tramonto tra mesa stratificate, tunnel fossile di dinosauro, cactus giganti e gola dei massi rotolanti.',
  offroadMargin: 18,
  theme: {
    skyColor: 0xea580c,
    fogColor: 0xfdba74,
    groundColor: 0xb4532a,
    asphaltColor: 0x3f3028,
    curbPrimary: 0xf59e0b,
    curbSecondary: 0x7c2d12,
    sunColor: 0xffedd5,
    ambientColor: 0xfb923c,
  },
  controlPoints: [
    { x: 0, y: 0, z: 90, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 3.0, z: -90, width: 19, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 65, y: 10.5, z: -200, width: 20, banking: -0.1, guardrailLeft: true, guardrailRight: true },
    { x: 190, y: 15.0, z: -235, width: 21, banking: -0.11, guardrailLeft: true, guardrailRight: true },
    { x: 315, y: 12.5, z: -180, width: 21, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 365, y: 5.5, z: -60, width: 24, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 345, y: 2.0, z: 70, width: 24, banking: 0.04, guardrailLeft: true, guardrailRight: true },
    { x: 255, y: 8.5, z: 145, width: 20, banking: -0.08, guardrailLeft: true, guardrailRight: true },
    { x: 285, y: 12.0, z: 245, width: 20, banking: -0.09, guardrailLeft: true, guardrailRight: true },
    { x: 175, y: 7.5, z: 280, width: 21, banking: -0.08, guardrailLeft: true, guardrailRight: true },
    { x: 75, y: 3.5, z: 235, width: 20, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 18, y: 1.0, z: 175, width: 19, banking: -0.03, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.24, lateralOffset: -3.2, length: 12, width: 4.8 },
    { t: 0.58, lateralOffset: 3.5, length: 12, width: 4.8 },
    { t: 0.88, lateralOffset: 0, length: 12, width: 5.0 },
  ],
  ramps: [
    { t: 0.13, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 13.8 },
    { t: 0.64, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 13.8 },
    { t: 0.79, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 13.4 },
  ],
  // Sensibly placed side rock outcrops inside the extra-wide 24m gorge (clear central + outer lanes!)
  obstacles: [
    { t: 0.41, lateralOffset: -7.2, radius: 2.1 },
    { t: 0.46, lateralOffset: 7.0, radius: 2.2 },
    { t: 0.51, lateralOffset: -6.8, radius: 2.1 },
  ],
};

// 3. Neon Docks (~1,580m — Cyberpunk Harbor & Container Skybridge)
export const NEON_DOCKS: TrackDefinition = {
  id: 'neon-docks',
  name: 'Neon Docks',
  difficulty: 'Medio-Difficile',
  environment: 'neon',
  description: 'Porto cyberpunk esteso tra gru cargo giganti, navi al neon, autostrada a corsie con navette illuminate, skybridge e triplo turbo finale.',
  offroadMargin: 13,
  theme: {
    skyColor: 0x070b1a,
    fogColor: 0x111a3a,
    groundColor: 0x061b34,
    asphaltColor: 0x1a2236,
    curbPrimary: 0x06b6d4,
    curbSecondary: 0xec4899,
    sunColor: 0x7dd3fc,
    ambientColor: 0x818cf8,
  },
  controlPoints: [
    { x: 0, y: 3.5, z: 95, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 3.5, z: -90, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 75, y: 3.5, z: -185, width: 19, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 195, y: 3.5, z: -195, width: 21, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 310, y: 4.0, z: -155, width: 21, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 345, y: 4.0, z: -35, width: 21, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 265, y: 5.0, z: 25, width: 18, banking: 0.06, guardrailLeft: true, guardrailRight: true },
    { x: 335, y: 8.5, z: 115, width: 18, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 305, y: 11.0, z: 225, width: 18, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 190, y: 8.5, z: 255, width: 18, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 125, y: 5.5, z: 185, width: 18, banking: 0.05, guardrailLeft: true, guardrailRight: true },
    { x: 70, y: 3.8, z: 245, width: 18, banking: -0.05, guardrailLeft: true, guardrailRight: true },
    { x: 12, y: 3.5, z: 185, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.48, lateralOffset: -3.5, length: 12, width: 4.8 },
    { t: 0.91, lateralOffset: 0, length: 11, width: 5.2 },
    { t: 0.95, lateralOffset: 0, length: 11, width: 5.2 },
    { t: 0.985, lateralOffset: 0, length: 11, width: 5.2 },
  ],
  ramps: [
    { t: 0.56, lateralOffset: 0, length: 11, width: 7.8, launchVelY: 13.5 },
    { t: 0.72, lateralOffset: 0, length: 11, width: 7.8, launchVelY: 13.5 },
  ],
  obstacles: [],
};

// 4. Skyway Apex (~1,680m — Rainbow Star Citadel & Cloud Sea)
export const SKYWAY_APEX: TrackDefinition = {
  id: 'skyway-apex',
  name: 'Skyway Apex',
  difficulty: 'Difficile',
  environment: 'skyway',
  description: 'Pista celeste ispirata alle vie stellari: anelli giroscopici rotanti, torri di cristallo sospese, grande spirale e viale a doppia corsia.',
  offroadMargin: 13,
  theme: {
    skyColor: 0x090e26,
    fogColor: 0x1b2856,
    groundColor: 0x1e293b,
    asphaltColor: 0x1d4ed8,
    curbPrimary: 0xfacc15,
    curbSecondary: 0xec4899,
    sunColor: 0xfef08a,
    ambientColor: 0xa5b4fc,
    translucentRoad: true,
  },
  controlPoints: [
    { x: 0, y: 14, z: 95, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 0, y: 20, z: -95, width: 18, banking: 0, guardrailLeft: true, guardrailRight: true },
    { x: 75, y: 29, z: -205, width: 18, banking: -0.09, guardrailLeft: true, guardrailRight: true },
    { x: 210, y: 36, z: -235, width: 18, banking: -0.1, guardrailLeft: true, guardrailRight: true },
    { x: 335, y: 34, z: -175, width: 18, banking: -0.12, guardrailLeft: true, guardrailRight: true },
    { x: 375, y: 24, z: -45, width: 19, banking: -0.14, guardrailLeft: true, guardrailRight: true },
    { x: 315, y: 14, z: 75, width: 20, banking: -0.1, guardrailLeft: true, guardrailRight: true },
    { x: 295, y: 9, z: 195, width: 24, banking: -0.04, guardrailLeft: true, guardrailRight: true },
    { x: 195, y: 10, z: 265, width: 24, banking: -0.06, guardrailLeft: true, guardrailRight: true },
    { x: 105, y: 12, z: 220, width: 19, banking: 0.05, guardrailLeft: true, guardrailRight: true },
    { x: 22, y: 13.5, z: 180, width: 18, banking: -0.04, guardrailLeft: true, guardrailRight: true },
  ],
  boostPads: [
    { t: 0.25, lateralOffset: 0, length: 12, width: 5.0 },
    { t: 0.64, lateralOffset: 6.2, length: 12, width: 4.8 },
    { t: 0.71, lateralOffset: 6.2, length: 12, width: 4.8 },
    { t: 0.90, lateralOffset: 0, length: 12, width: 5.0 },
  ],
  ramps: [
    { t: 0.11, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 14.2 },
    { t: 0.43, lateralOffset: 0, length: 11, width: 8.0, launchVelY: 14.0 },
    { t: 0.82, lateralOffset: 0, length: 11, width: 7.8, launchVelY: 13.8 },
  ],
  obstacles: [],
};

export const TRACKS: TrackDefinition[] = [
  CIRCUITO_SOLARE,
  CANYON_POLVERE,
  NEON_DOCKS,
  SKYWAY_APEX,
];
