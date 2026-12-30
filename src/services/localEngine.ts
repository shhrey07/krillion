import { PROMPTS_PER_DIVE, TIER_PLAYER_ESTIMATES, TIERS } from '../constants/gameData';
import { KEYWORD_MAP, LOCAL_PROMPT_BANK, LocalPromptEntry } from '../constants/promptBank';
import { EvaluatedAnswerResult, GeneratedPrompt, TierExample, TierId } from '../types/game';
import { COMMON_ANSWERS, hashString, looksLikeGibberish, normalizeAnswerKey } from '../utils/text';

type ValidTier = Exclude<TierId, 'miss'>;

const TIER_TRIVIA: Record<ValidTier, string> = {
  plankton: 'About as obvious as it gets — the whole school said this one.',
  tooclever: 'The "clever" pick... that everyone else also made.',
  schooler: 'Solid, well-known pull. Swims with the school.',
  rare: 'Genuinely uncommon. A nicely less-obvious answer.',
  deepcut: 'Seriously deep cut — almost nobody else said this.',
  krillion: 'One in a Krillion. Astonishingly obscure, yet valid.',
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface TopicMatch {
  groups: Set<string>;
  tags: Set<string>;
}

function matchTopic(text: string): TopicMatch {
  // Word-boundary matching so "teams" never matches the "tea" keyword and
  // "planets" never matches "plane".
  const normalized = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const tokens = normalized.trim().split(' ').filter(Boolean);

  const hasToken = (keyword: string): boolean => {
    if (keyword.includes(' ')) return normalized.includes(` ${keyword} `);
    for (const token of tokens) {
      if (token === keyword) return true;
      if (keyword.length >= 5 && token.startsWith(keyword)) return true;
      if (keyword.length >= 3 && token === `${keyword}s`) return true;
      if (keyword.length >= 5 && token === `${keyword}es`) return true;
    }
    return false;
  };

  const groups = new Set<string>();
  const tags = new Set<string>();
  for (const rule of KEYWORD_MAP) {
    if (rule.keywords.some(hasToken)) {
      if (rule.group) groups.add(rule.group);
      if (rule.tag) tags.add(rule.tag);
    }
  }
  return { groups, tags };
}

function scoreEntry(entry: LocalPromptEntry, match: TopicMatch): number {
  let score = 0;
  for (const tag of entry.tags) if (match.tags.has(tag)) score += 3;
  for (const group of entry.groups) if (match.groups.has(group)) score += 1;
  return score;
}

function toGeneratedPrompt(entry: LocalPromptEntry): GeneratedPrompt {
  const krillionExample: TierExample = {
    answer: entry.krillion.answer,
    tier: 'krillion',
    points: TIERS.krillion.points,
    note: entry.krillion.note,
  };
  const others: TierExample[] = entry.answers.map((a) => ({
    answer: a.answer,
    tier: a.tier,
    points: TIERS[a.tier]?.points ?? 30,
  }));
  return {
    prompt: entry.prompt,
    krillionAnswer: entry.krillion.answer,
    krillionNote: entry.krillion.note,
    sampleAnswers: [krillionExample, ...others],
  };
}

// Build a full dive of broad prompts with zero network access.
export function generateLocalDive(
  topicText: string,
  recentPrompts: string[] = []
): GeneratedPrompt[] {
  const match = matchTopic(topicText || '');
  const recent = new Set(recentPrompts.map((p) => normalizeAnswerKey(p)));

  const fresh = LOCAL_PROMPT_BANK.filter((e) => !recent.has(normalizeAnswerKey(e.prompt)));
  const pool = fresh.length >= PROMPTS_PER_DIVE ? fresh : LOCAL_PROMPT_BANK;

  // Shuffle first so equal-relevance entries are picked in random order, then
  // stable-sort by topical relevance.
  const ranked = shuffle(pool)
    .map((entry) => ({ entry, score: scoreEntry(entry, match) }))
    .sort((a, b) => b.score - a.score);

  const chosen = ranked.slice(0, PROMPTS_PER_DIVE).map((r) => r.entry);

  const result = [...chosen];
  let i = 0;
  while (result.length < PROMPTS_PER_DIVE && LOCAL_PROMPT_BANK.length > 0) {
    result.push(LOCAL_PROMPT_BANK[i % LOCAL_PROMPT_BANK.length]);
    i++;
  }

  return result.slice(0, PROMPTS_PER_DIVE).map(toGeneratedPrompt);
}

function scoreToTier(score: number): ValidTier {
  if (score < 26) return 'plankton';
  if (score < 46) return 'schooler';
  if (score < 70) return 'rare';
  if (score < 90) return 'deepcut';
  return 'krillion';
}

// Deterministic rarity estimate for answers the bank does not already know.
// Specific/longer answers sink deeper; single obvious words float.
function heuristicTier(normalized: string, original: string): ValidTier {
  if (COMMON_ANSWERS.has(normalized)) return 'plankton';

  const words = normalized.split(' ').filter(Boolean);
  const hasDigit = /[0-9]/.test(normalized);
  const looksProper = original
    .trim()
    .split(/\s+/)
    .slice(1)
    .some((w) => /^[A-Z]/.test(w));

  let base = words.length <= 1 ? 30 : words.length === 2 ? 52 : 74;
  if (hasDigit) base += 12;
  if (looksProper) base += 6;
  base += (hashString(normalized) % 25) - 12; // deterministic ±12 jitter

  return scoreToTier(Math.max(5, Math.min(97, base)));
}

// Judge an answer entirely offline.
export function evaluateLocalAnswer(
  promptItem: GeneratedPrompt,
  rawAnswer: string
): EvaluatedAnswerResult {
  const trimmed = rawAnswer.trim();
  const normalized = normalizeAnswerKey(trimmed);

  const curated: { tier: ValidTier; answer: string; note?: string }[] = [
    { tier: 'krillion', answer: promptItem.krillionAnswer, note: promptItem.krillionNote },
    ...promptItem.sampleAnswers.map((ex) => ({ tier: ex.tier, answer: ex.answer, note: ex.note })),
  ];

  const match = normalized
    ? curated.find((c) => c.answer && normalizeAnswerKey(c.answer) === normalized)
    : undefined;

  if (match) {
    return {
      valid: true,
      canonicalAnswer: match.answer,
      tier: match.tier,
      trivia: match.note || TIER_TRIVIA[match.tier],
      simulatedPlayers: TIER_PLAYER_ESTIMATES[match.tier] ?? 500,
      totalSimulatedPool: 50000,
      tierExamples: promptItem.sampleAnswers,
    };
  }

  if (looksLikeGibberish(trimmed)) {
    return {
      valid: false,
      canonicalAnswer: trimmed,
      tier: 'schooler',
      trivia: '',
      simulatedPlayers: 0,
      totalSimulatedPool: 50000,
      tierExamples: promptItem.sampleAnswers,
      rejectReason: 'Not a real answer.',
    };
  }

  const tier = heuristicTier(normalized, trimmed);
  return {
    valid: true,
    canonicalAnswer: trimmed,
    tier,
    trivia: TIER_TRIVIA[tier],
    simulatedPlayers: TIER_PLAYER_ESTIMATES[tier] ?? 500,
    totalSimulatedPool: 50000,
    tierExamples: promptItem.sampleAnswers,
  };
}
