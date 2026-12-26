export type ItemId =
  | 'nitro'
  | 'triple_nitro'
  | 'slick_oil'
  | 'green_pulse'
  | 'triple_pulse'
  | 'homing_seeker'
  | 'apex_drone'
  | 'hyper_star'
  | 'emp_storm'
  | 'sonic_horn'
  | 'ink_splash'
  | 'blast_bomb'
  | 'glider_wing';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortLabel: string;
  color: string;
  hex: number;
  charges: number;
  canShield: boolean;
  orbiting?: boolean;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  nitro: {
    id: 'nitro',
    name: 'Nitro Cell',
    shortLabel: '⚡',
    color: '#38bdf8',
    hex: 0x38bdf8,
    charges: 1,
    canShield: false,
  },
  triple_nitro: {
    id: 'triple_nitro',
    name: 'Triple Nitro',
    shortLabel: '⚡',
    color: '#06b6d4',
    hex: 0x06b6d4,
    charges: 3,
    canShield: false,
  },
  slick_oil: {
    id: 'slick_oil',
    name: 'Slick Oil',
    shortLabel: '🛢',
    color: '#facc15',
    hex: 0x1e293b,
    charges: 1,
    canShield: true,
  },
  green_pulse: {
    id: 'green_pulse',
    name: 'Green Pulse',
    shortLabel: '●',
    color: '#22c55e',
    hex: 0x22c55e,
    charges: 1,
    canShield: true,
  },
  triple_pulse: {
    id: 'triple_pulse',
    name: 'Triple Pulse',
    shortLabel: '●●●',
    color: '#10b981',
    hex: 0x10b981,
    charges: 3,
    canShield: false,
    orbiting: true,
  },
  homing_seeker: {
    id: 'homing_seeker',
    name: 'Homing Seeker',
    shortLabel: '◎',
    color: '#ef4444',
    hex: 0xef4444,
    charges: 1,
    canShield: true,
  },
  apex_drone: {
    id: 'apex_drone',
    name: 'Apex Drone',
    shortLabel: '✈',
    color: '#3b82f6',
    hex: 0x3b82f6,
    charges: 1,
    canShield: false,
  },
  hyper_star: {
    id: 'hyper_star',
    name: 'Hyper Star',
    shortLabel: '★',
    color: '#f59e0b',
    hex: 0xfacc15,
    charges: 1,
    canShield: false,
  },
  emp_storm: {
    id: 'emp_storm',
    name: 'EMP Storm',
    shortLabel: '⚡!',
    color: '#c084fc',
    hex: 0xc084fc,
    charges: 1,
    canShield: false,
  },
  sonic_horn: {
    id: 'sonic_horn',
    name: 'Super Clacson',
    shortLabel: '🔊',
    color: '#fbbf24',
    hex: 0xfbbf24,
    charges: 1,
    canShield: false,
  },
  ink_splash: {
    id: 'ink_splash',
    name: 'Inchiostro',
    shortLabel: '💧',
    color: '#94a3b8',
    hex: 0x0f172a,
    charges: 1,
    canShield: false,
  },
  blast_bomb: {
    id: 'blast_bomb',
    name: 'Bomba',
    shortLabel: '💣',
    color: '#f97316',
    hex: 0xf97316,
    charges: 1,
    canShield: true,
  },
  glider_wing: {
    id: 'glider_wing',
    name: 'Deltaplano 10s',
    shortLabel: '🪂',
    color: '#38bdf8',
    hex: 0x38bdf8,
    charges: 1,
    canShield: false,
  },
};

export const ITEM_LIST: ItemId[] = Object.keys(ITEMS) as ItemId[];

type WeightTable = [ItemId, number][];

const PROB_1ST: WeightTable = [
  ['slick_oil', 32],
  ['green_pulse', 28],
  ['sonic_horn', 16],
  ['glider_wing', 14],
  ['nitro', 10],
];

const PROB_2_3: WeightTable = [
  ['green_pulse', 15],
  ['homing_seeker', 18],
  ['nitro', 14],
  ['glider_wing', 14],
  ['triple_pulse', 11],
  ['blast_bomb', 10],
  ['sonic_horn', 9],
  ['ink_splash', 9],
];

const PROB_4_5: WeightTable = [
  ['homing_seeker', 17],
  ['triple_nitro', 19],
  ['glider_wing', 14],
  ['triple_pulse', 12],
  ['blast_bomb', 11],
  ['ink_splash', 10],
  ['hyper_star', 10],
  ['apex_drone', 7],
];

const PROB_6TH: WeightTable = [
  ['triple_nitro', 26],
  ['hyper_star', 22],
  ['apex_drone', 16],
  ['glider_wing', 12],
  ['emp_storm', 12],
  ['homing_seeker', 12],
];

export function rollItemForRank(rank: number): ItemId {
  const table = rank <= 1 ? PROB_1ST : rank <= 3 ? PROB_2_3 : rank <= 5 ? PROB_4_5 : PROB_6TH;
  let roll = Math.random() * 100;
  for (let i = 0; i < table.length; i++) {
    roll -= table[i][1];
    if (roll <= 0) return table[i][0];
  }
  return table[table.length - 1][0];
}
