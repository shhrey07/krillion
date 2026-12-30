import React from 'react';
import { AI_PROVIDERS, DESCENT_TIER_LINES, TIERS } from '../constants/gameData';
import { ALL_TOPICS } from '../constants/topics';
import { AiProviderIcon } from './AiProviderIcons';
import { PixelBuddySprite, TierPixelIcon } from './PixelSprites';

interface AboutPageProps {
  onOpenAiSetup: () => void;
  onOpenTopicsBrowser: () => void;
  onBackHome: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({
  onOpenAiSetup,
  onOpenTopicsBrowser,
  onBackHome,
}) => {
  return (
    <div className="w-full h-full overflow-y-auto custom-scroll px-4 py-16">
      <div className="max-w-3xl mx-auto space-y-6 pb-20">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="krillion-title-sm">KRILLION</div>
          <button
            type="button"
            onClick={onBackHome}
            className="px-3.5 py-1.5 text-xs tracking-widest border border-[#4de3ff]/60 bg-[#081529]/85 text-[#4de3ff] hover:bg-[#4de3ff]/15 cursor-pointer"
          >
            ← BACK TO SURFACE
          </button>
        </div>

        {/* 1. Hero Card */}
        <div className="pixel-panel p-6 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="animate-krill shrink-0">
              <PixelBuddySprite buddyId="krill" size={52} />
            </div>
            <div>
              <div className="text-[11px] tracking-[0.24em] text-[#4de3ff] uppercase">
                ABOUT KRILLION · CREATED BY SHHREY
              </div>
              <h1 className="font-[var(--font-pixel)] text-4xl sm:text-5xl tracking-wider text-[#ff5d8f] mt-0.5">
                CREATED BY SHHREY
              </h1>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#e8f1ff]/90">
            <span className="text-[#4de3ff] font-bold">Krillion</span> is a deep-sea rarity trivia game{' '}
            <span className="text-[#ffd166] font-bold">created by Shhrey</span>. Obvious answers float
            near the surface. Rare, real answers sink you deeper into the trench.
            Each dive runs endlessly — broad prompts keep coming, 25 seconds each. Miss 3 in a row and
            you surface, or end the dive whenever you like. Think beyond the first thing everyone says.
          </p>
        </div>

        {/* 2. Quick Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { value: `${ALL_TOPICS.length}+`, label: 'CURATED TOPICS', color: '#4de3ff' },
            { value: `${AI_PROVIDERS.length}`, label: 'AI PROVIDERS', color: '#ff5d8f' },
            { value: '0', label: 'KEYS OR COOLDOWNS', color: '#ffd166' },
            { value: '7,000m', label: 'TRENCH FLOOR', color: '#bfa7ff' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="pixel-panel p-4 text-center flex flex-col items-center justify-center"
            >
              <div
                className="font-[var(--font-pixel)] text-4xl leading-none"
                style={{ color: stat.color }}
              >
                {stat.value}
              </div>
              <div className="text-[10px] tracking-widest text-[#7d93b8] mt-1.5">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* 3. How Rarity Scoring & Ocean Depth Work */}
        <div className="pixel-panel p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] tracking-[0.2em] text-[#4de3ff] uppercase">
                GAME MECHANICS · 1 POINT = 10 METERS
              </div>
              <h2 className="font-[var(--font-pixel)] text-3xl tracking-wider text-[#e8f1ff]">
                THE 6 RARITY TIERS
              </h2>
            </div>
            <span className="text-[11px] text-[#7d93b8]">endless · 25s each · 3-miss limit</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DESCENT_TIER_LINES.map((tid) => {
              const t = TIERS[tid];
              return (
                <div
                  key={tid}
                  className="flex items-center gap-3 p-3 border bg-[#050a14]/75"
                  style={{ borderColor: `${t.color}55` }}
                >
                  <TierPixelIcon tier={tid} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold tracking-wider uppercase"
                        style={{ color: t.color }}
                      >
                        {t.label}
                      </span>
                      <span className="text-[11px] font-bold text-[#e8f1ff]">
                        +{t.points} · -{t.depthMeters}m
                      </span>
                    </div>
                    <div className="text-[11px] text-[#7d93b8] mt-0.5 truncate">{t.flavor}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-[11px]">
            <div className="bg-[#050a14]/60 p-2.5 border border-white/10">
              <div className="text-[#4de3ff] font-bold">0 – 200m</div>
              <div className="text-[#7d93b8]">Sunlight Zone</div>
            </div>
            <div className="bg-[#050a14]/60 p-2.5 border border-white/10">
              <div className="text-[#ff5d8f] font-bold">1,000m</div>
              <div className="text-[#7d93b8]">Midnight Zone</div>
            </div>
            <div className="bg-[#050a14]/60 p-2.5 border border-white/10">
              <div className="text-[#bfa7ff] font-bold">3,800m</div>
              <div className="text-[#7d93b8]">Abyssal Zone</div>
            </div>
            <div className="bg-[#050a14]/60 p-2.5 border border-white/10">
              <div className="text-[#ffd166] font-bold">6,000 – 7,000m</div>
              <div className="text-[#7d93b8]">Hadal Trench</div>
            </div>
          </div>
        </div>

        {/* 4. Universal AI Engine */}
        <div className="pixel-panel p-6 space-y-4">
          <div>
            <div className="text-[10px] tracking-[0.2em] text-[#4de3ff] uppercase">
              UNIVERSAL AI ARCHITECTURE
            </div>
            <h2 className="font-[var(--font-pixel)] text-3xl tracking-wider text-[#e8f1ff]">
              POWERED BY YOUR AI OR PUTER.JS
            </h2>
          </div>

          <p className="text-xs leading-relaxed text-[#7d93b8]">
            Krillion has no paid server—prompt generation, answer validation, rarity scoring, and
            trivia notes run directly from your browser using whichever AI you pick:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="border border-[#4de3ff]/40 bg-[#050a14]/75 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4de3ff]">
                <AiProviderIcon provider="local" size={16} />
                <span>KRILLION LOCAL BRAIN (DEFAULT)</span>
              </div>
              <p className="text-[11px] text-[#7d93b8] leading-relaxed">
                100% in-browser, built-in prompt bank and offline answer judge. No API key, no
                account, no internet — instantly playable and unlimited.
              </p>
            </div>

            <div className="border border-[#ff5d8f]/40 bg-[#050a14]/75 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#ff5d8f]">
                <AiProviderIcon provider="gemini" size={16} />
                <span>11 CLOUD PROVIDERS</span>
              </div>
              <p className="text-[11px] text-[#7d93b8] leading-relaxed">
                Gemini, OpenAI, Claude, Groq, OpenRouter, DeepSeek, Mistral, xAI, Together,
                Fireworks &amp; Cerebras.
              </p>
            </div>

            <div className="border border-[#ffd166]/40 bg-[#050a14]/75 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#ffd166]">
                <AiProviderIcon provider="ollama" size={16} />
                <span>LOCALHOST AI</span>
              </div>
              <p className="text-[11px] text-[#7d93b8] leading-relaxed">
                Connect Ollama, LM Studio, or any OpenAI-compatible local server for 100% offline
                play.
              </p>
            </div>
          </div>

          <div className="border border-white/10 bg-[#050a14]/60 p-3.5 text-[11px] text-[#7d93b8]">
            <span className="text-[#e8f1ff] font-bold">Automatic Fallback &amp; Key Vault:</span>{' '}
            Each provider keeps its own isolated API key in your browser. If one AI hits a rate
            limit or goes offline, Krillion automatically falls back to your next available AI
            agent so your dive never stops.
          </div>
        </div>

        {/* 5. Features & Accessibility */}
        <div className="pixel-panel p-6 space-y-4">
          <div>
            <div className="text-[10px] tracking-[0.2em] text-[#4de3ff] uppercase">
              CRAFTED FOR REPLAYABILITY
            </div>
            <h2 className="font-[var(--font-pixel)] text-3xl tracking-wider text-[#e8f1ff]">
              FEATURES &amp; ACCESSIBILITY
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              {
                title: 'Broad Multi-Angle Prompts',
                desc: 'Questions keep coming endlessly, each with a fresh hidden One in a Krillion gem.',
              },
              {
                title: '48+ Topics & Custom Themes',
                desc: 'Pick from Science, Pop Culture, Anime, History, Food, Mythology, or type any custom topic.',
              },
              {
                title: 'Unlockable Dive Buddies',
                desc: 'Complete dives to unlock 9 pixel sea-creature companions in your Wardrobe.',
              },
              {
                title: 'Retro Audio & Visual Modes',
                desc: 'Built-in 8-bit Web Audio synth, Colorblind tier palette, and Low-Power mode.',
              },
            ].map((f) => (
              <div key={f.title} className="border border-white/10 bg-[#050a14]/65 p-3.5">
                <div className="font-bold text-[#e8f1ff]">{f.title}</div>
                <div className="text-[11px] text-[#7d93b8] mt-1 leading-relaxed">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 6. Privacy */}
        <div className="pixel-panel p-5 text-xs text-[#7d93b8] leading-relaxed">
          <span className="text-[#4de3ff] font-bold uppercase tracking-wider">
            Privacy-First Design:
          </span>{' '}
          Krillion has no backend server, no analytics trackers, and no user accounts. All API keys,
          settings, dive history, and unlocked buddies remain strictly in your browser&apos;s{' '}
          <span className="text-[#e8f1ff]">localStorage</span>.
        </div>

        {/* 7. Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenAiSetup}
              className="px-5 py-3 text-xs font-bold tracking-widest border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] hover:bg-[#4de3ff]/25 cursor-pointer"
            >
              CHOOSE AI AGENT →
            </button>
            <button
              type="button"
              onClick={onOpenTopicsBrowser}
              className="px-5 py-3 text-xs font-bold tracking-widest border border-white/25 bg-[#081529]/85 text-[#e8f1ff] hover:border-[#4de3ff] cursor-pointer"
            >
              BROWSE {ALL_TOPICS.length} TOPICS
            </button>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="px-5 py-3 text-xs font-bold tracking-widest border border-[#ff5d8f]/70 text-[#ff5d8f] hover:bg-[#ff5d8f]/15 cursor-pointer"
          >
            ▼ RETURN TO SURFACE
          </button>
        </div>
      </div>
    </div>
  );
};
