import { AI_PROVIDERS, PROMPTS_PER_DIVE, TIERS } from '../constants/gameData';
import { AiConfig, AiProviderId, GeneratedPrompt, TierExample, TierId } from '../types/game';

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
    if (preset.id === primary.provider) continue;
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

function sanitizeJsonText(text: string): string {
  // Remove trailing commas before } or ]
  return text.replace(/,\s*([}\]])/g, '$1');
}

function extractJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const tryParse = (str: string): T | null => {
    try {
      return JSON.parse(str) as T;
    } catch {
      try {
        return JSON.parse(sanitizeJsonText(str)) as T;
      } catch {
        return null;
      }
    }
  };

  const direct = tryParse(candidate);
  if (direct !== null) return direct;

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
    throw new Error('AI returned fewer than 7 broad prompts. Please try again.');
  }
  return cleaned;
}

export async function evaluateAnswer(
  config: AiConfig,
  promptItem: GeneratedPrompt,
  rawAnswer: string
): Promise<EvaluatedAnswerResult> {
  const systemInstruction = `You are the judge and rarity oracle for Krillion, an obscurity trivia game where rarer valid answers score deeper ocean meters.
Given a broad prompt and a player's answer:
1. Determine if the answer is factually valid and fits the prompt (accept minor spelling typos if unambiguous, and normalize capitalization in canonicalAnswer). Reject gibberish, non-existent things, or answers that do not fit.
2. If valid, classify rarity among 50,000 English-speaking trivia players:
   - "plankton" (10 pts): Top 1–3 most obvious answers almost everyone blurts out first.
   - "tooclever" (15 pts): The "clever" obvious pick everyone thinks is smart.
   - "schooler" (30 pts): Solid, well-known answer.
   - "rare" (60 pts): Genuinely uncommon, niche, or specific real answer.
   - "deepcut" (85 pts): Very obscure, specialist, historical, or regional answer.
   - "krillion" (100 pts): "One in a Krillion" — astonishingly obscure yet 100% undeniably valid.
3. Provide a punchy 1-sentence trivia note about their answer.
4. Estimate simulatedPlayers out of 50000.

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
Player's answer: "${rawAnswer.trim()}"`;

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

  const res = await runWithFallback(config, (cfg) =>
    callAiJson<{
      valid: boolean;
      canonicalAnswer: string;
      tier: Exclude<TierId, 'miss'>;
      trivia: string;
      simulatedPlayers: number;
      rejectReason?: string;
    }>(cfg, systemInstruction, userPrompt, schema, 0.3)
  );

  const validTiers = ['plankton', 'tooclever', 'schooler', 'rare', 'deepcut', 'krillion'];
  const tier: Exclude<TierId, 'miss'> = validTiers.includes(res.tier) ? res.tier : 'schooler';

  return {
    valid: Boolean(res.valid),
    canonicalAnswer: res.canonicalAnswer || rawAnswer.trim(),
    tier,
    trivia: res.trivia || '',
    simulatedPlayers: Math.max(1, res.simulatedPlayers || 500),
    totalSimulatedPool: 50000,
    tierExamples: promptItem.sampleAnswers,
    rejectReason: res.rejectReason,
  };
}
