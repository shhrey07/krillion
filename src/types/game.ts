export type TierId =
  | 'miss'
  | 'plankton'
  | 'tooclever'
  | 'schooler'
  | 'rare'
  | 'deepcut'
  | 'krillion';

export interface TierMeta {
  id: TierId;
  label: string;
  shortLabel: string;
  points: number;
  depthMeters: number;
  color: string;
  colorblindColor: string;
  flavor: string;
}

export interface TierExample {
  answer: string;
  tier: Exclude<TierId, 'miss'>;
  points: number;
  note?: string;
}

export interface GeneratedPrompt {
  prompt: string;
  krillionAnswer: string;
  krillionNote: string;
  sampleAnswers: TierExample[];
}

export interface RoundResult {
  roundIndex: number;
  prompt: string;
  answer: string;
  tier: TierId;
  points: number;
  depthMeters: number;
  trivia: string;
  simulatedPlayers: number;
  totalSimulatedPool: number;
  tierExamples: TierExample[];
  timedOut?: boolean;
}

export type GamePhase =
  | 'landing'
  | 'about'
  | 'legal'
  | 'loading_dive'
  | 'countdown'
  | 'playing'
  | 'evaluating'
  | 'descending'
  | 'round_result'
  | 'summary';

export interface PackDefinition {
  id: string;
  name: string;
  subtitle: string;
  promptInstruction: string;
  badge?: string;
  category?: string;
  trending?: boolean;
}

export type AiProviderId =
  | 'local'
  | 'puter'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'openrouter'
  | 'deepseek'
  | 'mistral'
  | 'xai'
  | 'together'
  | 'fireworks'
  | 'cerebras'
  | 'ollama'
  | 'lmstudio'
  | 'custom';

export interface AiConfig {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface ProviderPreset {
  id: AiProviderId;
  name: string;
  category: 'cloud' | 'local';
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresKey: boolean;
  needsBaseUrl: boolean;
  keyUrl?: string;
  note?: string;
}

export interface EvaluatedAnswerResult {
  valid: boolean;
  canonicalAnswer: string;
  tier: Exclude<TierId, 'miss'>;
  trivia: string;
  simulatedPlayers: number;
  totalSimulatedPool: number;
  tierExamples: TierExample[];
  rejectReason?: string;
}

export interface GameSettings {
  lowPowerMode: boolean;
  colorblindMode: boolean;
  clearRejectedEntries: boolean;
  soundEnabled: boolean;
  selectedBuddy: string;
}

export interface DiveHistoryEntry {
  diveNumber: number;
  packName: string;
  score: number;
  depthMeters: number;
  timestamp: number;
  rounds: RoundResult[];
}

export interface LogbookStats {
  diveCount: number;
  bestScore: number;
  totalScore: number;
  streak: number;
  history: DiveHistoryEntry[];
  recentPrompts: string[];
}

export interface BuddyDefinition {
  id: string;
  name: string;
  unlockRequirement: string;
  minDives: number;
  color: string;
}
