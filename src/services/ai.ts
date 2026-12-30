import { AI_PROVIDERS, PROMPTS_PER_DIVE, TIER_PLAYER_ESTIMATES, TIERS } from '../constants/gameData';
import { AiConfig, AiProviderId, EvaluatedAnswerResult, GeneratedPrompt, TierExample, TierId } from '../types/game';
import { normalizeAnswerKey } from '../utils/text';
import { evaluateLocalAnswer, generateLocalDive } from './localEngine';

export type { EvaluatedAnswerResult } from '../types/game';

const LS_AI_VAULT = 'krillion_ai_vault';

export type ProviderVault = Partial<Record<AiProviderId, AiConfig>>;

export function loadProviderVault(): ProviderVault {
  try {
    const raw = localStorage.getItem(LS_AI_VAULT);
    return raw ? (JSON.parse(raw) as ProviderVault) : {};
  } catch {
    return {};
  }
}

export function saveProviderEntry(config: AiConfig): void {
  try {
    const vault = loadProviderVault();
    vault[config.provider] = config;
    localStorage.setItem(LS_AI_VAULT, JSON.stringify(vault));
  } catch {
    // ignore storage errors
  }
}

export function clearProviderVault(): void {
  try {
    localStorage.removeItem(LS_AI_VAULT);
  } catch {
    // ignore
  }
}

function getFallbackConfigs(primary: AiConfig): AiConfig[] {
  const vault = loadProviderVault();
  const candidates: AiConfig[] = [primary];

  // Add any other saved provider configs that have a key (or don't require one)
  for (const preset of AI_PROVIDERS) {
    if (preset.id === primary.provider || preset.id === 'local') continue;
    const saved = vault[preset.id];
    if (saved) {
      if (!preset.requiresKey || saved.apiKey.trim()) {
        candidates.push(saved);
      }
    }
  }

  // Always include keyless Puter AI as a last-resort fallback if not already in list
  if (!candidates.some((c) => c.provider === 'puter')) {
    const puterPreset = AI_PROVIDERS.find((p) => p.id === 'puter');
    if (puterPreset) {
      candidates.push({
        provider: 'puter',
        apiKey: '',
        model: puterPreset.defaultModel,
        baseUrl: puterPreset.defaultBaseUrl,
      });
    }
  }

  return candidates;
}

async function runWithFallback<T>(
  primary: AiConfig,
  fn: (cfg: AiConfig) => Promise<T>
): Promise<T> {
  const candidates = getFallbackConfigs(primary);
  let lastError: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const cfg = candidates[i];
    const attempts = i === 0 ? 2 : 1; // Retry primary once for transient JSON glitches
    for (let a = 0; a < attempts; a++) {
      try {
        return await fn(cfg);
      } catch (err) {
        lastError = err;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All configured AI providers failed.');
}

function sanitizeJsonText(text: string): string {
  // Repair the most common mistakes small models make when emitting JSON.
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

  throw new Error('AI returned malformed JSON. Retrying or switching AI...');
}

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

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function callAiJson<T>(
  config: AiConfig,
  systemInstruction: string,
  userPrompt: string,
  geminiSchema: Record<string, unknown>,
  temperature = 0.7
): Promise<T> {
  const base = normalizeBaseUrl(config.baseUrl);
  const key = config.apiKey.trim();

  if (config.provider === 'puter') {
    if (!window.puter?.ai?.chat) {
      throw new Error('Puter.js is still loading or blocked. Please refresh or pick another AI provider.');
    }
    const res = await window.puter.ai.chat(
      [
        {
          role: 'system',
          content: `${systemInstruction}\n\nRespond ONLY with valid JSON (no markdown, no extra commentary).`,
        },
        { role: 'user', content: userPrompt },
      ],
      { model: config.model, temperature }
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
    if (!text) throw new Error('Puter AI returned an empty response.');
    return extractJson<T>(text);
  }

  if (config.provider === 'gemini') {
    const url = `${base}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
          responseSchema: geminiSchema,
        },
      }),
    });

    if (!res.ok) {
      let msg = `Gemini API error (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error?.message) msg = j.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return extractJson<T>(text);
  }

  if (config.provider === 'anthropic') {
    const url = `${base}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 2048,
        temperature,
        system: `${systemInstruction}\n\nRespond ONLY with valid JSON matching the requested format.`,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!res.ok) {
      let msg = `Anthropic API error (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error?.message) msg = j.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const text = data?.content?.[0]?.text;
    if (!text) throw new Error('Anthropic returned an empty response.');
    return extractJson<T>(text);
  }

  // OpenAI-compatible (OpenAI, Groq, OpenRouter, DeepSeek, Mistral, xAI, Together, Fireworks, Cerebras, Ollama, LM Studio, Custom)
  const url = `${base}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (key) {
    headers['Authorization'] = `Bearer ${key}`;
  }
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://krillion.app';
    headers['X-Title'] = 'Krillion';
  }

  const body: Record<string, unknown> = {
    model: config.model,
    temperature,
    messages: [
      {
        role: 'system',
        content: `${systemInstruction}\n\nRespond ONLY with valid JSON (no markdown, no extra commentary).`,
      },
      { role: 'user', content: userPrompt },
    ],
  };

  // Use json_object for cloud OpenAI-compatible APIs that support it
  if (
    config.provider === 'openai' ||
    config.provider === 'groq' ||
    config.provider === 'deepseek' ||
    config.provider === 'mistral' ||
    config.provider === 'together' ||
    config.provider === 'fireworks' ||
    config.provider === 'cerebras'
  ) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let msg = `${config.provider} API error (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error?.message) msg = j.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('AI provider returned an empty response.');
  return extractJson<T>(text);
}

export async function fetchAvailableModels(config: AiConfig): Promise<string[]> {
  const base = normalizeBaseUrl(config.baseUrl);
  const key = config.apiKey.trim();

  if (config.provider === 'local') {
    return ['krillion-local'];
  }

  if (config.provider === 'puter') {
    return ['gpt-4o-mini', 'gemini-2.0-flash', 'claude-3-5-sonnet', 'deepseek-chat'];
  }

  if (config.provider === 'gemini') {
    const res = await fetch(`${base}/models?key=${encodeURIComponent(key)}`);
    if (!res.ok) throw new Error(`Failed to fetch Gemini models (${res.status})`);
    const data = await res.json();
    return (data?.models || [])
      .map((m: { name?: string }) => (m.name || '').replace(/^models\//, ''))
      .filter((n: string) => n.includes('gemini'))
      .slice(0, 12);
  }

  if (config.provider === 'anthropic') {
    return ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest', 'claude-3-5-sonnet-latest'];
  }

  const headers: Record<string, string> = {};
  if (key) headers['Authorization'] = `Bearer ${key}`;

  const res = await fetch(`${base}/models`, { headers });
  if (!res.ok) throw new Error(`Failed to fetch models (${res.status})`);
  const data = await res.json();
  const list = data?.data || data?.models || [];
  return list
    .map((m: { id?: string; name?: string }) => m.id || m.name || '')
    .filter(Boolean)
    .slice(0, 20);
}

export async function validateAiConfig(config: AiConfig): Promise<void> {
  const base = normalizeBaseUrl(config.baseUrl);
  const key = config.apiKey.trim();

  if (config.provider === 'local') {
    // The local brain is always available — nothing to validate.
    return;
  }

  if (config.provider === 'puter') {
    if (!window.puter?.ai?.chat) {
      throw new Error('Puter.js script not loaded yet. Check your internet connection.');
    }
    await window.puter.ai.chat('Reply with OK.', { model: config.model });
    return;
  }

  if (config.provider === 'gemini') {
    const url = `${base}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply with OK.' }] }],
        generationConfig: { maxOutputTokens: 8, temperature: 0 },
      }),
    });
    if (!res.ok) {
      let msg = `API key check failed (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error?.message) msg = j.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return;
  }

  if (config.provider === 'anthropic') {
    const url = `${base}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Reply with OK.' }],
      }),
    });
    if (!res.ok) {
      let msg = `Anthropic check failed (${res.status})`;
      try {
        const j = await res.json();
        if (j?.error?.message) msg = j.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return;
  }

  // OpenAI-compatible (Cloud + Localhost)
  const url = `${base}/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (key) headers['Authorization'] = `Bearer ${key}`;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      max_tokens: 10,
      messages: [{ role: 'user', content: 'Reply with OK.' }],
    }),
  });

  if (!res.ok) {
    let msg = `Connection failed (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error?.message) msg = j.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
}

export async function generateDivePrompts(
  config: AiConfig,
  packInstruction: string,
  customTopic?: string,
  recentPrompts: string[] = []
): Promise<GeneratedPrompt[]> {
  const topicText = customTopic?.trim() ? customTopic.trim() : packInstruction;

  // Offline brain: instant, no key, unlimited.
  if (config.provider === 'local') {
    return generateLocalDive(topicText, recentPrompts);
  }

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

  const schema = {
    type: 'OBJECT',
    properties: {
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            prompt: { type: 'STRING' },
            krillionAnswer: { type: 'STRING' },
            krillionNote: { type: 'STRING' },
            sampleAnswers: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  answer: { type: 'STRING' },
                  tier: {
                    type: 'STRING',
                    enum: ['plankton', 'tooclever', 'schooler', 'rare', 'deepcut'],
                  },
                  note: { type: 'STRING' },
                },
                required: ['answer', 'tier'],
              },
            },
          },
          required: ['prompt', 'krillionAnswer', 'krillionNote', 'sampleAnswers'],
        },
      },
    },
    required: ['items'],
  };

  try {
    const result = await runWithFallback(config, (cfg) =>
      callAiJson<{
        items: {
          prompt: string;
          krillionAnswer: string;
          krillionNote: string;
          sampleAnswers: { answer: string; tier: Exclude<TierId, 'miss' | 'krillion'>; note?: string }[];
        }[];
      }>(cfg, systemInstruction, userPrompt, schema, 1.0)
    );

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

    if (cleaned.length < PROMPTS_PER_DIVE) {
      throw new Error('AI returned fewer than 7 broad prompts.');
    }
    return cleaned;
  } catch {
    // Any AI hiccup (no key, offline, bad JSON) → keep the dive going offline.
    return generateLocalDive(topicText, recentPrompts);
  }
}

const VALID_TIERS: Exclude<TierId, 'miss'>[] = [
  'plankton',
  'tooclever',
  'schooler',
  'rare',
  'deepcut',
  'krillion',
];

// If the player typed an answer the game already generated as a valid example,
// we know it is valid — the AI judge must never override this.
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
  config: AiConfig,
  promptItem: GeneratedPrompt,
  rawAnswer: string
): Promise<EvaluatedAnswerResult> {
  // Offline brain: judge instantly with no key.
  if (config.provider === 'local') {
    return evaluateLocalAnswer(promptItem, rawAnswer);
  }

  const trimmed = rawAnswer.trim();
  const curated = findCuratedMatch(promptItem, trimmed);

  const buildCuratedResult = (
    tier: Exclude<TierId, 'miss'>,
    answer: string,
    note?: string,
    trivia?: string
  ): EvaluatedAnswerResult => ({
    valid: true,
    canonicalAnswer: answer || trimmed,
    tier,
    trivia: trivia || note || `Confirmed — "${answer || trimmed}" is a valid pull here.`,
    simulatedPlayers: TIER_PLAYER_ESTIMATES[tier] ?? 500,
    totalSimulatedPool: 50000,
    tierExamples: promptItem.sampleAnswers,
  });

  const systemInstruction = `You are the judge and rarity oracle for Krillion, an obscurity trivia game where rarer valid answers score deeper ocean meters.

Your job is to ACCEPT any answer a reasonable person would consider a real, on-topic answer to the prompt.

STRICT RULES:
1. Be generous. Default to "valid": true. Only set "valid": false when the answer is clearly gibberish (random keyboard mashing), a non-existent/made-up thing, or completely unrelated to the prompt.
2. ALWAYS accept: minor spelling mistakes and typos, singular/plural variations, abbreviations and acronyms, alternate or regional names, brand and character names, and unusual/niche/specific answers. Being obscure or specific is GOOD — it is never a reason to reject.
3. If the answer plausibly fits the prompt, accept it. If you are unsure whether it fits, accept it.
4. When valid, classify rarity among 50,000 English-speaking trivia players:
   - "plankton" (10 pts): Top 1–3 most obvious answers almost everyone blurts out first.
   - "tooclever" (15 pts): The "clever" obvious pick everyone thinks is smart.
   - "schooler" (30 pts): Solid, well-known answer.
   - "rare" (60 pts): Genuinely uncommon, niche, or specific real answer.
   - "deepcut" (85 pts): Very obscure, specialist, historical, or regional answer.
   - "krillion" (100 pts): "One in a Krillion" — astonishingly obscure yet 100% undeniably valid.
5. Normalize capitalization in canonicalAnswer.
6. Provide a punchy 1-sentence trivia note about their answer.
7. Estimate simulatedPlayers out of 50000.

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

  const schema = {
    type: 'OBJECT',
    properties: {
      valid: { type: 'BOOLEAN' },
      canonicalAnswer: { type: 'STRING' },
      tier: {
        type: 'STRING',
        enum: ['plankton', 'tooclever', 'schooler', 'rare', 'deepcut', 'krillion'],
      },
      trivia: { type: 'STRING' },
      simulatedPlayers: { type: 'INTEGER' },
      rejectReason: { type: 'STRING' },
    },
    required: ['valid', 'canonicalAnswer', 'tier', 'trivia', 'simulatedPlayers'],
  };

  try {
    const res = await runWithFallback(config, (cfg) =>
      callAiJson<{
        valid: boolean | string;
        canonicalAnswer: string;
        tier: Exclude<TierId, 'miss'>;
        trivia: string;
        simulatedPlayers: number | string;
        rejectReason?: string;
      }>(cfg, systemInstruction, userPrompt, schema, 0.3)
    );

    const hasTier = typeof res.tier === 'string' && VALID_TIERS.includes(res.tier as Exclude<TierId, 'miss'>);
    const aiTier: Exclude<TierId, 'miss'> = hasTier ? (res.tier as Exclude<TierId, 'miss'>) : 'schooler';

    // A curated answer is always valid — never let the judge reject it.
    if (curated) {
      return buildCuratedResult(curated.tier, res.canonicalAnswer?.trim() || curated.answer, curated.note, res.trivia);
    }

    const aiValid = coerceValidFlag(res.valid, hasTier);
    const players = Math.max(
      1,
      Number(res.simulatedPlayers) || TIER_PLAYER_ESTIMATES[aiTier] || 500
    );

    if (!aiValid) {
      return {
        valid: false,
        canonicalAnswer: res.canonicalAnswer || trimmed,
        tier: aiTier,
        trivia: res.trivia || '',
        simulatedPlayers: players,
        totalSimulatedPool: 50000,
        tierExamples: promptItem.sampleAnswers,
        rejectReason: res.rejectReason,
      };
    }

    return {
      valid: true,
      canonicalAnswer: res.canonicalAnswer || trimmed,
      tier: aiTier,
      trivia: res.trivia || '',
      simulatedPlayers: players,
      totalSimulatedPool: 50000,
      tierExamples: promptItem.sampleAnswers,
      rejectReason: res.rejectReason,
    };
  } catch {
    // AI unreachable for any reason → judge offline so the dive never stalls.
    return evaluateLocalAnswer(promptItem, rawAnswer);
  }
}
