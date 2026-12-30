import { PROMPTS_PER_DIVE, TIER_PLAYER_ESTIMATES, TIERS } from '../constants/gameData';
import { EvaluatedAnswerResult, GeneratedPrompt, TierExample, TierId } from '../types/game';
import { looksLikeGibberish, normalizeAnswerKey } from '../utils/text';

export type { EvaluatedAnswerResult } from '../types/game';

// ── Built-in engine (Puter.js) ───────────────────────────────────────────────
// Puter runs in the browser with no API key. On first use it may ask the player
// to sign in to a free Puter account, after which play is unlimited.
const PUTER_MODEL = 'gpt-4o-mini';

declare global {
  interface Window {
    puter?: {
      ai: {
        chat: (
          prompt: string | { role: string; content: string }[],
          options?: { model?: string; temperature?: number }
        ) => Promise<{ message?: { content?: string | { text?: string }[] }; text?: string } | string>;
      };
    };
  }
}

function sanitizeJsonText(text: string): string {
  // Repair the most common mistakes models make when emitting JSON.
  return text
    .replace(/[\u201c\u201d]/g, '"') // smart double quotes
    .replace(/[\u2018\u2019]/g, "'") // smart single quotes
    .replace(/,\s*([}\]])/g, '$1'); // trailing commas before } or ]
}

// Pull the first COMPLETE, balanced JSON object out of a noisy string.
function extractFirstJsonObject(str: string): string | null {
  const start = str.indexOf('{');
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < str.length; i++) {
    const ch = str[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return str.slice(start, i + 1);
    }
  }
  return null;
}

function extractJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const tryParse = (str: string): T | null => {
    for (const attempt of [str, sanitizeJsonText(str)]) {
      try {
        return JSON.parse(attempt) as T;
      } catch {
        // try the next repair strategy
      }
    }
    return null;
  };

  const direct = tryParse(candidate);
  if (direct !== null) return direct;

  const balanced = extractFirstJsonObject(candidate);
  if (balanced) {
    const parsed = tryParse(balanced);
    if (parsed !== null) return parsed;
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const sliced = tryParse(candidate.slice(start, end + 1));
    if (sliced !== null) return sliced;
  }

  throw new Error('The engine returned an unexpected response.');
}

// Ask the built-in engine for a single JSON object.
async function callEngineJson<T>(
  systemInstruction: string,
  userPrompt: string,
  temperature: number
): Promise<T> {
  if (!window.puter?.ai?.chat) {
    throw new Error('The engine is still waking up. Please wait a moment and try again.');
  }

  const res = await window.puter.ai.chat(
    [
      {
        role: 'system',
        content: `${systemInstruction}\n\nRespond with a single JSON object only (no markdown, no extra text).`,
      },
      { role: 'user', content: userPrompt },
    ],
    { model: PUTER_MODEL, temperature }
  );

  let text = '';
  if (typeof res === 'string') {
    text = res;
  } else if (typeof res?.text === 'string') {
    text = res.text;
  } else if (typeof res?.message?.content === 'string') {
    text = res.message.content;
  } else if (Array.isArray(res?.message?.content)) {
    text = res.message.content.map((c) => c.text || '').join('');
  }
  if (!text) throw new Error('The engine returned an empty response.');

  return extractJson<T>(text);
}

// ── Dive generation ──────────────────────────────────────────────────────────
export async function generateDivePrompts(
  packInstruction: string,
  customTopic?: string,
  recentPrompts: string[] = []
): Promise<GeneratedPrompt[]> {
  const topicClause = customTopic?.trim()
    ? `Focus specifically on this custom theme: "${customTopic.trim()}".`
    : `Theme focus: ${packInstruction}`;

  const avoidClause =
    recentPrompts.length > 0
      ? `Avoid repeating: ${recentPrompts.slice(-10).join(' | ')}`
      : '';

  const systemInstruction = `You design wildly varied, broad, open-ended trivia prompts for Krillion (the reverse-Family-Feud obscurity game).

CRITICAL RULES:
1. EVERY prompt MUST be BROAD and OPEN-ENDED with 50+ valid answers (never a single-answer question).
2. Vary phrasing across all 7 prompts (trait-based, era/decade, taxonomy, place/origin, everyday object, lateral/wordplay, pop-culture).
3. Keep each prompt 4 to 11 words. Never use unescaped double quotes inside JSON strings.
4. For EACH prompt, generate:
   - krillionAnswer: A real, 100% valid, super-obscure "One in a Krillion" (+100 pts) answer.
   - krillionNote: One short sentence explaining why it fits.
   - sampleAnswers: 4 concise example answers for "plankton", "schooler", "rare", and "deepcut" (no notes needed on sampleAnswers).

Return valid JSON:
{
  "items": [
    {
      "prompt": "...",
      "krillionAnswer": "...",
      "krillionNote": "...",
      "sampleAnswers": [
        { "answer": "...", "tier": "plankton" },
        { "answer": "...", "tier": "schooler" },
        { "answer": "...", "tier": "rare" },
        { "answer": "...", "tier": "deepcut" }
      ]
    }
  ]
}`;

  const anglePool = [
    'trait-based ("Something that...")',
    'era/decade-based',
    'taxonomy ("A type of...")',
    'place/origin-based',
    'everyday object/situation',
    'lateral/wordplay',
    'pop-culture/fictional',
    'sensory (color, sound, texture, taste)',
    'action-based ("Something you...")',
  ];
  const shuffledAngles = [...anglePool].sort(() => Math.random() - 0.5).slice(0, PROMPTS_PER_DIVE);

  const userPrompt = `Generate exactly ${PROMPTS_PER_DIVE} distinct, broad Krillion prompts with their One in a Krillion answers and tier examples.
${topicClause}
${avoidClause}
Use these ${PROMPTS_PER_DIVE} different angles so every single prompt feels fresh and different: ${shuffledAngles.join(', ')}.`;

  const result = await callEngineJson<{
    items: {
      prompt: string;
      krillionAnswer: string;
      krillionNote: string;
      sampleAnswers: { answer: string; tier: Exclude<TierId, 'miss' | 'krillion'>; note?: string }[];
    }[];
  }>(systemInstruction, userPrompt, 1.0);

  const cleaned: GeneratedPrompt[] = (result.items || [])
    .filter((item) => item.prompt?.trim() && item.krillionAnswer?.trim())
    .slice(0, PROMPTS_PER_DIVE)
    .map((item) => {
      const krillionEx: TierExample = {
        answer: item.krillionAnswer.trim(),
        tier: 'krillion',
        points: TIERS.krillion.points,
        note: item.krillionNote?.trim(),
      };
      const others: TierExample[] = (item.sampleAnswers || []).map((ex) => ({
        answer: ex.answer.trim(),
        tier: ex.tier,
        points: TIERS[ex.tier]?.points ?? 30,
        note: ex.note?.trim(),
      }));
      return {
        prompt: item.prompt.trim(),
        krillionAnswer: item.krillionAnswer.trim(),
        krillionNote: item.krillionNote?.trim() || '',
        sampleAnswers: [krillionEx, ...others],
      };
    });

  // Occasionally the model returns fewer than requested; accept whatever we got
  // so the dive still starts (the endless prefetch tops it up in the background).
  if (cleaned.length === 0) {
    throw new Error('Could not load this dive. Please try again.');
  }
  return cleaned;
}

// ── Answer judging ───────────────────────────────────────────────────────────
const VALID_TIERS: Exclude<TierId, 'miss'>[] = [
  'plankton',
  'tooclever',
  'schooler',
  'rare',
  'deepcut',
  'krillion',
];

// If the player typed an answer the game already generated as a valid example,
// we know it is valid — the judge must never override this.
function findCuratedMatch(
  promptItem: GeneratedPrompt,
  rawAnswer: string
): { tier: Exclude<TierId, 'miss'>; answer: string; note?: string } | null {
  const target = normalizeAnswerKey(rawAnswer);
  if (!target) return null;
  const guesses: { answer: string; tier: Exclude<TierId, 'miss'>; note?: string }[] = [
    { answer: promptItem.krillionAnswer, tier: 'krillion', note: promptItem.krillionNote },
    ...promptItem.sampleAnswers.map((ex) => ({ answer: ex.answer, tier: ex.tier, note: ex.note })),
  ];
  for (const guess of guesses) {
    if (guess.answer && normalizeAnswerKey(guess.answer) === target) {
      return { tier: guess.tier, answer: guess.answer, note: guess.note };
    }
  }
  return null;
}

// Parse the "valid" field defensively: models sometimes omit it, or send "true"/"false" strings.
function coerceValidFlag(value: unknown, hasTier: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (['true', 'yes', 'y', '1', 'valid', 'accept', 'accepted', 'correct'].includes(v)) return true;
    if (['false', 'no', 'n', '0', 'invalid', 'reject', 'rejected', 'incorrect'].includes(v)) {
      return false;
    }
  }
  // Field missing or unparseable: trust the model if it still produced a usable tier.
  return hasTier;
}

export async function evaluateAnswer(
  promptItem: GeneratedPrompt,
  rawAnswer: string
): Promise<EvaluatedAnswerResult> {
  const trimmed = rawAnswer.trim();
  const curated = findCuratedMatch(promptItem, trimmed);

  // Deterministic nonsense screen: never let even a very generous AI judge
  // accept obvious keyboard-mashing. Curated answers are always allowed.
  if (!curated && looksLikeGibberish(trimmed)) {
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

  const systemInstruction = `You are the judge and rarity oracle for Krillion, an obscurity trivia game where rarer valid answers score deeper ocean meters.

Your job is to decide whether the player's answer is a real, on-topic answer to the prompt, then rate how obscure it is.

STRICT RULES:
1. ACCEPT any answer a reasonable person would consider a genuine, on-topic answer to the prompt — even if it is obscure, unusual, specific, or niche. Being obscure or specific is GOOD, never a reason to reject.
2. ALWAYS accept: minor spelling mistakes and typos, singular/plural variations, abbreviations and acronyms, alternate or regional names, and brand/character names.
3. REJECT clear nonsense: random keyboard mashing, made-up/non-existent words, and answers that have nothing to do with the prompt. A real but off-topic answer must be "valid": false.
4. Do NOT accept an answer just because you can invent a stretchy justification for it. If a normal person would say "that's not really an answer", set "valid": false.
5. When valid, classify rarity among 50,000 English-speaking trivia players:
   - "plankton" (10 pts): Top 1–3 most obvious answers almost everyone blurts out first.
   - "tooclever" (15 pts): The "clever" obvious pick everyone thinks is smart.
   - "schooler" (30 pts): Solid, well-known answer.
   - "rare" (60 pts): Genuinely uncommon, niche, or specific real answer.
   - "deepcut" (85 pts): Very obscure, specialist, historical, or regional answer.
   - "krillion" (100 pts): "One in a Krillion" — astonishingly obscure yet 100% undeniably valid.
6. Normalize capitalization in canonicalAnswer.
7. When valid, provide a punchy 1-sentence trivia note about their answer; when invalid, give a short "rejectReason".
8. Estimate simulatedPlayers out of 50000 (0 when invalid).

Return JSON with shape:
{
  "valid": true,
  "canonicalAnswer": "...",
  "tier": "plankton" | "tooclever" | "schooler" | "rare" | "deepcut" | "krillion",
  "trivia": "...",
  "simulatedPlayers": 500,
  "rejectReason": ""
}`;

  const userPrompt = `Prompt: "${promptItem.prompt}"
Player's answer: "${trimmed}"`;

  const res = await callEngineJson<{
    valid: boolean | string;
    canonicalAnswer: string;
    tier: Exclude<TierId, 'miss'>;
    trivia: string;
    simulatedPlayers: number | string;
    rejectReason?: string;
  }>(systemInstruction, userPrompt, 0.3);

  // A curated answer is always valid — never let the judge reject it.
  if (curated) {
    return {
      valid: true,
      canonicalAnswer: res.canonicalAnswer?.trim() || curated.answer,
      tier: curated.tier,
      trivia: res.trivia || curated.note || `Confirmed — "${curated.answer}" is a valid pull here.`,
      simulatedPlayers: TIER_PLAYER_ESTIMATES[curated.tier] ?? 500,
      totalSimulatedPool: 50000,
      tierExamples: promptItem.sampleAnswers,
    };
  }

  const hasTier = typeof res.tier === 'string' && VALID_TIERS.includes(res.tier as Exclude<TierId, 'miss'>);
  const aiTier: Exclude<TierId, 'miss'> = hasTier ? (res.tier as Exclude<TierId, 'miss'>) : 'schooler';
  const aiValid = coerceValidFlag(res.valid, hasTier);
  const players = Math.max(1, Number(res.simulatedPlayers) || TIER_PLAYER_ESTIMATES[aiTier] || 500);

  return {
    valid: aiValid,
    canonicalAnswer: res.canonicalAnswer || trimmed,
    tier: aiTier,
    trivia: res.trivia || '',
    simulatedPlayers: aiValid ? players : 0,
    totalSimulatedPool: 50000,
    tierExamples: promptItem.sampleAnswers,
    rejectReason: res.rejectReason,
  };
}
