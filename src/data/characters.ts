import type { KartStats } from '../game/KartPhysics';
import type { KartPalette } from '../render/KartMesh';

export type CharacterPerkId =
  | 'sparkStart'
  | 'quickDrift'
  | 'trailGrip'
  | 'aeroHunter'
  | 'heavyArmor'
  | 'momentum';

export interface CharacterDef {
  id: string;
  name: string;
  weightClass: 'Leggero' | 'Medio' | 'Pesante';
  stats: KartStats;
  perkId: CharacterPerkId;
  perkName: string;
  perkDesc: string;
  palette: KartPalette;
  dotColor: string; // CSS hex for 2D minimap
}

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'volt',
    name: 'Volt',
    weightClass: 'Medio',
    stats: { vel: 3, acc: 3, man: 3, pes: 3, mtb: 3 },
    perkId: 'sparkStart',
    perkName: 'Spark Start',
    perkDesc: '+15% durata di Rocket Start e Boost Pad.',
    palette: { primary: 0xe63946, secondary: 0xf8fafc, helmet: 0xf8fafc },
    dotColor: '#ef4444',
  },
  {
    id: 'pip',
    name: 'Pip',
    weightClass: 'Leggero',
    stats: { vel: 2, acc: 5, man: 5, pes: 1, mtb: 4 },
    perkId: 'quickDrift',
    perkName: 'Quick Drift',
    perkDesc: 'Carica i livelli di Mini-Turbo il 15% più velocemente.',
    palette: { primary: 0xfacc15, secondary: 0x06b6d4, helmet: 0x22d3ee },
    dotColor: '#facc15',
  },
  {
    id: 'kora',
    name: 'Kora',
    weightClass: 'Leggero',
    stats: { vel: 2, acc: 4, man: 5, pes: 2, mtb: 4 },
    perkId: 'trailGrip',
    perkName: 'Trail Grip',
    perkDesc: 'Rallenta meno sullo sterrato leggero (70% invece di 55%).',
    palette: { primary: 0x16a34a, secondary: 0xa3e635, helmet: 0xbef264 },
    dotColor: '#22c55e',
  },
  {
    id: 'nyx',
    name: 'Nyx',
    weightClass: 'Medio',
    stats: { vel: 4, acc: 3, man: 3, pes: 3, mtb: 3 },
    perkId: 'aeroHunter',
    perkName: 'Aero Hunter',
    perkDesc: 'Attiva la scia (Slipstream) in 1.0s invece di 1.5s.',
    palette: { primary: 0x7c3aed, secondary: 0xe879f9, helmet: 0xc084fc },
    dotColor: '#a855f7',
  },
  {
    id: 'rex',
    name: 'Rex',
    weightClass: 'Pesante',
    stats: { vel: 5, acc: 2, man: 2, pes: 5, mtb: 2 },
    perkId: 'heavyArmor',
    perkName: 'Heavy Armor',
    perkDesc: 'Riduce del 30% la durata di testacoda ed effetti EMP.',
    palette: { primary: 0xf97316, secondary: 0x1e293b, helmet: 0xfb923c },
    dotColor: '#f97316',
  },
  {
    id: 'bram',
    name: 'Bram',
    weightClass: 'Pesante',
    stats: { vel: 5, acc: 2, man: 2, pes: 5, mtb: 3 },
    perkId: 'momentum',
    perkName: 'Momentum',
    perkDesc: 'Recupera la velocità più rapidamente dopo uno stallo/impatto.',
    palette: { primary: 0x2563eb, secondary: 0xeab308, helmet: 0x60a5fa },
    dotColor: '#3b82f6',
  },
];
