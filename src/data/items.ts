export type ItemId =
  | 'nitro'
  | 'triple_nitro'
  | 'slick_oil'
  | 'green_pulse'
  | 'homing_seeker'
  | 'apex_drone'
  | 'hyper_star'
  | 'emp_storm';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortLabel: string;
  color: string;
  hex: number;
  charges: number;
  canShield: boolean;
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
};

export const ITEM_LIST: ItemId[] = [
  'slick_oil',
  'green_pulse',
  'nitro',
  'homing_seeker',
  'triple_nitro',
  'hyper_star',
  'apex_drone',
  'emp_storm',
];

type WeightTable = [ItemId, number][];

// Exact probability table by race rank (Section 5)
const PROB_1ST: WeightTable = [
  ['slick_oil', 45],
  ['green_pulse', 40],
  ['nitro', 15],
];

const PROB_2_3: WeightTable = [
  ['slick_oil', 20],
  ['green_pulse', 25],
  ['nitro', 25],
  ['homing_seeker', 25],
  ['triple_nitro', 5],
];

const PROB_4_5: WeightTable = [
  ['slick_oil', 5],
  ['green_pulse', 10],
  ['nitro', 20],
  ['homing_seeker', 25],
  ['triple_nitro', 25],
  ['hyper_star', 10],
  ['apex_drone', 5],
];

const PROB_6TH: WeightTable = [
  ['nitro', 10],
  ['homing_seeker', 15],
  ['triple_nitro', 30],
  ['hyper_star', 20],
  ['apex_drone', 15],
  ['emp_storm', 10],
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
