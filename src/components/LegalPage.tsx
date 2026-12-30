import React, { useState } from 'react';
import { PixelBuddySprite } from './PixelSprites';

interface LegalPageProps {
  onBackHome: () => void;
  onOpenAbout: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ onBackHome, onOpenAbout }) => {
  const [tab, setTab] = useState<'disclaimer' | 'privacy' | 'license'>('disclaimer');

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

        {/* Header */}
        <div className="pixel-panel p-6 space-y-3">
          <div className="flex items-center gap-3">
            <PixelBuddySprite buddyId="krill" size={38} />
            <div>
              <div className="text-[11px] tracking-[0.22em] text-[#4de3ff] uppercase">
                LEGAL, DISCLAIMER &amp; PRIVACY
              </div>
              <h1 className="font-[var(--font-pixel)] text-4xl tracking-wider text-[#ff5d8f]">
                TRANSPARENCY &amp; TERMS
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {[
              { id: 'disclaimer', label: 'NON-AFFILIATION & DISCLAIMER' },
              { id: 'privacy', label: 'PRIVACY POLICY' },
              { id: 'license', label: 'MIT LICENSE' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'disclaimer' | 'privacy' | 'license')}
                className={`px-3 py-1.5 text-[11px] tracking-wider border cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff] font-bold'
                    : 'border-white/15 bg-[#050a14]/70 text-[#7d93b8] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab 1: Disclaimer & Non-Competition */}
        {tab === 'disclaimer' && (
          <div className="pixel-panel p-6 space-y-4 text-xs leading-relaxed text-[#e8f1ff]/90">
            <h2 className="font-[var(--font-pixel)] text-2xl tracking-wider text-[#ffd166]">
              INDEPENDENT STUDENT PROJECT · NOT COMPETING WITH KRILLION
            </h2>
            <p>
              <span className="text-[#4de3ff] font-bold">Krillion</span> is an independent,
              non-commercial, open-source student project created for learning, experimentation,
              and unlimited AI-powered trivia play.
            </p>
            <div className="border border-[#ffd166]/40 bg-[#ffd166]/10 p-4 space-y-2">
              <div className="font-bold text-[#ffd166] uppercase tracking-wider text-[11px]">
                NON-AFFILIATION &amp; NON-COMPETITION DISCLOSURE
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-[#e8f1ff]/90">
                <li>
                  Krillion is <span className="font-bold">not affiliated with, endorsed by, or
                  sponsored by Krillion</span> (krillion.io) or its creators.
                </li>
                <li>
                  Krillion is <span className="font-bold">not built to compete with Krillion</span>.
                  It runs zero ads, zero paid subscriptions, zero merch, and zero commercial
                  monetization—it is purely a free, client-side educational sandbox powered by
                  user-chosen AI agents or Puter.js.
                </li>
                <li>
                  All original Krillion trademarks, branding, and daily puzzle datasets belong
                  exclusively to their respective owners. If you enjoy the global daily community
                  dive, please play and support the original{' '}
                  <a
                    href="https://krillion.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#4de3ff] underline hover:text-white"
                  >
                    krillion.io
                  </a>
                  .
                </li>
              </ul>
            </div>
            <p className="text-[#7d93b8]">
              AI-generated prompts, rarity estimates, and trivia facts are produced dynamically by
              the AI model you select and may occasionally contain inaccuracies.
            </p>
          </div>
        )}

        {/* Tab 2: Privacy Policy */}
        {tab === 'privacy' && (
          <div className="pixel-panel p-6 space-y-4 text-xs leading-relaxed text-[#e8f1ff]/90">
            <h2 className="font-[var(--font-pixel)] text-2xl tracking-wider text-[#4de3ff]">
              PRIVACY POLICY (100% CLIENT-SIDE)
            </h2>
            <p>
              Krillion operates <span className="text-[#4de3ff] font-bold">entirely in your
              browser</span> with no backend database, no user accounts, and no analytics or ad
              trackers.
            </p>
            <div className="space-y-2.5 text-[#7d93b8]">
              <div className="border border-white/10 bg-[#050a14]/70 p-3.5">
                <div className="text-[#e8f1ff] font-bold mb-1">1. LocalStorage Only</div>
                Your API keys (stored per provider in <code className="text-[#4de3ff]">krillion_ai_vault</code>),
                settings, dive logbook, and unlocked dive buddies never leave your device except
                when sent directly to the AI endpoint you configured.
              </div>
              <div className="border border-white/10 bg-[#050a14]/70 p-3.5">
                <div className="text-[#e8f1ff] font-bold mb-1">2. Third-Party AI Providers</div>
                When you play, your browser communicates directly with your chosen AI provider
                (Puter.js, Google Gemini, OpenAI, Anthropic, Groq, OpenRouter, DeepSeek, Mistral,
                xAI, Together, Fireworks, Cerebras, or your Localhost server). Their respective
                privacy policies apply to those API requests.
              </div>
              <div className="border border-white/10 bg-[#050a14]/70 p-3.5">
                <div className="text-[#e8f1ff] font-bold mb-1">3. Clearing Your Data</div>
                You can wipe all saved AI keys anytime via <span className="text-[#e8f1ff]">Choose AI → Clear saved config</span> or
                by clearing site data in your browser.
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: MIT License */}
        {tab === 'license' && (
          <div className="pixel-panel p-6 space-y-4 text-xs leading-relaxed text-[#e8f1ff]/90">
            <h2 className="font-[var(--font-pixel)] text-2xl tracking-wider text-[#ff5d8f]">
              MIT OPEN-SOURCE LICENSE
            </h2>
            <p className="text-[#7d93b8]">
              Krillion was created by <span className="text-[#ffd166] font-bold">Shhrey</span>.
            </p>
            <pre className="bg-[#050a14] border border-white/15 p-4 text-[11px] text-[#7d93b8] whitespace-pre-wrap leading-relaxed">
{`MIT License

Copyright (c) 2026 Shhrey

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.`}
            </pre>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenAbout}
            className="px-4 py-2.5 text-xs font-bold tracking-wider border border-[#4de3ff]/60 text-[#4de3ff] hover:bg-[#4de3ff]/15 cursor-pointer"
          >
            ABOUT KRILLION →
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="px-5 py-2.5 text-xs font-bold tracking-widest border border-[#ff5d8f]/70 text-[#ff5d8f] hover:bg-[#ff5d8f]/15 cursor-pointer"
          >
            ▼ RETURN TO SURFACE
          </button>
        </div>
      </div>
    </div>
  );
};
