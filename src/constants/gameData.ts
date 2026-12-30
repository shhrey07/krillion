import { BuddyDefinition, TierId, TierMeta } from '../types/game';
export { ALL_TOPICS as THEMED_PACKS, TRENDING_TOPICS } from './topics';

export const TIERS: Record<TierId, TierMeta> = {
  miss: {
    id: 'miss',
    label: 'SURFACE MISS',
    shortLabel: 'Miss',
    points: 0,
    depthMeters: 0,
    color: '#3d4f6e',
    colorblindColor: '#a3b6d6',
    flavor: 'Time ran out at the surface.',
  },
  plankton: {
    id: 'plankton',
    label: 'PLANKTON',
    shortLabel: 'Plankton',
    points: 10,
    depthMeters: 100,
    color: '#d7e1f2',
    colorblindColor: '#e8f1ff',
    flavor: 'The answer everyone blurts out.',
  },
  tooclever: {
    id: 'tooclever',
    label: 'TOO CLEVER',
    shortLabel: 'Too Clever',
    points: 15,
    depthMeters: 150,
    color: '#ff9f43',
    colorblindColor: '#ffb35c',
    flavor: 'The pick that feels clever? The school thought of it too.',
  },
  schooler: {
    id: 'schooler',
    label: 'SCHOOLER',
    shortLabel: 'Schooler',
    points: 30,
    depthMeters: 300,
    color: '#4de3ff',
    colorblindColor: '#7deaff',
    flavor: 'Solid — swims with the school.',
  },
  rare: {
    id: 'rare',
    label: 'RARE',
    shortLabel: 'Rare',
    points: 60,
    depthMeters: 600,
    color: '#ff5d8f',
    colorblindColor: '#ff7bac',
    flavor: 'Genuinely uncommon. Nice pull.',
  },
  deepcut: {
    id: 'deepcut',
    label: 'DEEP CUT',
    shortLabel: 'Deep Cut',
    points: 85,
    depthMeters: 850,
    color: '#bfa7ff',
    colorblindColor: '#d4c2ff',
    flavor: 'Seriously deep cut.',
  },
  krillion: {
    id: 'krillion',
    label: 'ONE IN A KRILLION',
    shortLabel: 'Krillion',
    points: 100,
    depthMeters: 1000,
    color: '#ffd166',
    colorblindColor: '#ffe08a',
    flavor: 'Trench-level obscurity. Absurd pull.',
  },
};

export const DESCENT_TIER_LINES: TierId[] = [
  'plankton',
  'tooclever',
  'schooler',
  'rare',
  'deepcut',
  'krillion',
];

export interface OceanLandmark {
  depth: number;
  label: string;
}

export const OCEAN_LANDMARKS: OceanLandmark[] = [
  { depth: 200, label: 'most sunlight stops here' },
  { depth: 332, label: 'deepest scuba dive ever — 332m' },
  { depth: 500, label: 'emperor penguins dive this deep' },
  { depth: 670, label: 'pressure: 67x the surface' },
  { depth: 1000, label: 'THE MIDNIGHT ZONE · anglerfish territory' },
  { depth: 1400, label: 'sperm whales duel giant squid here' },
  { depth: 1800, label: 'giant squid territory' },
  { depth: 2200, label: 'colossal squid eyes: football-sized' },
  { depth: 2800, label: 'the water is 2°C and utterly black' },
  { depth: 3800, label: 'THE ABYSSAL ZONE · the Titanic rests here — 3,800m' },
  { depth: 4600, label: 'cusk eels patrol the plain' },
  { depth: 5400, label: 'deeper than most submarines survive' },
  { depth: 6000, label: 'THE HADAL ZONE · named for Hades. fitting.' },
  { depth: 7000, label: 'the trench floor — a perfect dive ends here' },
];

export function getBearingRank(score: number): { title: string; subtitle: string; color: string } {
  if (score <= 150) {
    return {
      title: 'Plankton',
      subtitle: 'Plenty of ocean left down there.',
      color: '#d7e1f2',
    };
  }
  if (score <= 250) {
    return {
      title: 'Schooler',
      subtitle: 'Swimming with the school.',
      color: '#4de3ff',
    };
  }
  if (score <= 350) {
    return {
      title: 'Rare',
      subtitle: 'Below the thermocline. Nice.',
      color: '#ff5d8f',
    };
  }
  if (score <= 449) {
    return {
      title: 'Deep cut',
      subtitle: 'Seriously deep dive.',
      color: '#bfa7ff',
    };
  }
  return {
    title: 'One in a krillion',
    subtitle: 'Trench dweller. Absurd.',
    color: '#ffd166',
  };
}

export const HOW_TO_PLAY_RULES: string[] = [
  'endless dives — questions keep coming until your dive ends.',
  '25 seconds to name one thing.',
  'rare answers score big. obvious ones float.',
  'miss 3 in a row and the dive ends — or hit END whenever you like.',
  'every point sinks you 10 metres. go as deep as you can.',
  'unlimited dives — no cooldowns, no accounts, nothing to set up.',
];

export const DIVE_BUDDIES: BuddyDefinition[] = [
  { id: 'krill', name: 'The Krill', unlockRequirement: 'Default buddy', minDives: 0, color: '#ff5d8f' },
  { id: 'schooler', name: 'Schooler', unlockRequirement: 'Complete 2 dives', minDives: 2, color: '#4de3ff' },
  { id: 'squid', name: 'Rare Squid', unlockRequirement: 'Complete 5 dives', minDives: 5, color: '#ff7bac' },
  { id: 'angler', name: 'Deep Cut Angler', unlockRequirement: 'Complete 8 dives', minDives: 8, color: '#bfa7ff' },
  { id: 'evil_krill', name: 'Evil Krill', unlockRequirement: 'Complete 12 dives', minDives: 12, color: '#ff3366' },
  { id: 'hackmanite', name: 'Hackmanite', unlockRequirement: 'Complete 15 dives', minDives: 15, color: '#9d7bff' },
  { id: 'fossil', name: 'Fossil Krill', unlockRequirement: 'Complete 20 dives', minDives: 20, color: '#d7e1f2' },
  { id: 'mantis', name: 'Mantis Shrimp', unlockRequirement: 'Complete 25 dives', minDives: 25, color: '#ffd166' },
  { id: 'leviathan', name: 'Leviathan', unlockRequirement: 'Complete 30 dives', minDives: 30, color: '#4de3ff' },
];

export const ROUND_DURATION_SECONDS = 25;
export const PROMPTS_PER_DIVE = 7;

// Approximate player counts per tier (out of 50,000), used as a fallback when
// the AI judge omits its own estimate.
export const TIER_PLAYER_ESTIMATES: Record<Exclude<TierId, 'miss'>, number> = {
  plankton: 18000,
  tooclever: 7500,
  schooler: 4200,
  rare: 1100,
  deepcut: 260,
  krillion: 40,
};
