import React, { useMemo, useState } from 'react';
import { getBearingRank, TIERS } from '../constants/gameData';
import { LogbookStats, RoundResult, TierId } from '../types/game';
import { TierPixelIcon } from './PixelSprites';

interface SummaryScreenProps {
  diveNumber: number;
  packName: string;
  rounds: RoundResult[];
  logbook: LogbookStats;
  colorblindMode: boolean;
  onKeepDiving: () => void;
  onBackHome: () => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  diveNumber,
  packName,
  rounds,
  logbook,
  colorblindMode,
  onKeepDiving,
  onBackHome,
}) => {
  const [expandedRound, setExpandedRound] = useState<number | null>(null);
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const totalScore = rounds.reduce((acc, r) => acc + r.points, 0);
  const totalDepth = totalScore * 10;
  const bearing = getBearingRank(totalScore);

  // Estimate percentile on a normal-like curve centered around 310
  const percentile = useMemo(() => {
    const z = (totalScore - 310) / 110;
    const approx = Math.round((1 / (1 + Math.exp(-1.7 * z))) * 100);
    return Math.max(1, Math.min(99, approx));
  }, [totalScore]);

  // Bell curve SVG coordinates (0..700)
  const youX = Math.max(10, Math.min(390, (totalScore / 700) * 400));
  const bellY = (x: number) => {
    const norm = (x - 185) / 62;
    return 95 - 78 * Math.exp(-0.5 * norm * norm);
  };
  const youY = bellY(youX);

  const handleCopyResult = () => {
    const tierMarks = rounds
      .map((r) => {
        switch (r.tier) {
          case 'krillion':
            return '★';
          case 'deepcut':
            return '◆';
          case 'rare':
            return '●';
          case 'schooler':
            return '▲';
          case 'tooclever':
            return '▪';
          case 'plankton':
            return '▫';
          default:
            return '×';
        }
      })
      .join(' ');

    const text = `Krillion (Created by Shhrey) · Dive #${diveNumber} (${packName})\nScore: ${totalScore} · -${totalDepth.toLocaleString()}m\n${tierMarks}\nRank: ${bearing.title}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const getTierColor = (tier: TierId) =>
    colorblindMode ? TIERS[tier].colorblindColor : TIERS[tier].color;

  return (
    <div className="w-full h-full overflow-y-auto custom-scroll px-4 py-16">
      <div className="max-w-2xl mx-auto space-y-6 pb-16">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="krillion-title-sm">KRILLION</div>
            <div className="text-[10px] tracking-[0.16em] text-[#4de3ff]/70 uppercase">Created by Shhrey</div>
          </div>
          <div className="text-xs tracking-widest text-[#7d93b8] uppercase text-right">
            DIVE #{diveNumber} COMPLETE · {packName}
          </div>
        </div>

        {/* Score + Bell Curve */}
        <div className="pixel-panel p-5">
          <div className="flex items-baseline gap-3">
            <span className="font-[var(--font-pixel)] text-6xl text-[#e8f1ff] leading-none">
              {totalScore}
            </span>
            <span className="text-sm text-[#4de3ff]">-{totalDepth.toLocaleString()}m</span>
          </div>

          <div className="mt-3">
            <svg viewBox="0 0 400 118" className="w-full h-28 overflow-visible">
              {/* Bell curve path */}
              <path
                d={Array.from({ length: 81 }, (_, i) => {
                  const x = i * 5;
                  const y = bellY(x);
                  return `${i === 0 ? 'M' : 'L'} ${x} ${y.toFixed(1)}`;
                }).join(' ')}
                fill="none"
                stroke="#4de3ff"
                strokeWidth="2"
              />
              {/* Fill under curve */}
              <path
                d={`M 0 95 ${Array.from({ length: 81 }, (_, i) => {
                  const x = i * 5;
                  return `L ${x} ${bellY(x).toFixed(1)}`;
                }).join(' ')} L 400 95 Z`}
                fill="rgba(77, 227, 255, 0.14)"
              />
              {/* Baseline */}
              <line x1="0" y1="95" x2="400" y2="95" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
              {/* Tick labels */}
              {[0, 100, 200, 300, 400, 500, 600, 700].map((val) => {
                const tx = (val / 700) * 400;
                return (
                  <text
                    key={val}
                    x={tx}
                    y="110"
                    textAnchor="middle"
                    fill="#7d93b8"
                    fontSize="9"
                  >
                    {val}
                  </text>
                );
              })}
              {/* YOU pin */}
              <line x1={youX} y1={youY} x2={youX} y2="95" stroke="#ff5d8f" strokeWidth="2" />
              <circle cx={youX} cy={youY} r="4" fill="#ff5d8f" />
              <text
                x={youX}
                y="110"
                textAnchor="middle"
                fill="#ff5d8f"
                fontSize="10"
                fontWeight="bold"
              >
                YOU
              </text>
            </svg>
          </div>

          <div className="text-xs tracking-wider text-[#4de3ff] mt-1">
            BETTER THAN {percentile}% OF ESTIMATED PLAYERS
          </div>
        </div>

        {/* DIVE LOG */}
        <div className="pixel-panel p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs tracking-widest text-[#e8f1ff]">DIVE LOG</span>
            <span className="text-[11px] tracking-widest text-[#7d93b8]">DEEPER = RARER</span>
          </div>

          <div className="relative h-44 border-l border-b border-white/20 ml-8 mr-2">
            {[0, 25, 50, 75, 100].map((pct) => (
              <div
                key={pct}
                className="absolute -left-9 text-[10px] text-[#7d93b8]"
                style={{ top: `${pct}%`, transform: 'translateY(-50%)' }}
              >
                {pct === 0 ? '0m' : `-${pct}`}
              </div>
            ))}

            <div className="grid grid-cols-7 h-full">
              {rounds.map((r, i) => {
                const linePct = Math.max(8, Math.min(92, r.points));
                const col = getTierColor(r.tier);
                return (
                  <div key={i} className="relative flex flex-col items-center">
                    <div
                      className="w-[1.5px] transition-all duration-500"
                      style={{
                        height: `${linePct}%`,
                        background: col,
                        opacity: 0.75,
                      }}
                    />
                    <div
                      className="-mt-2"
                      title={`Prompt ${i + 1}: ${r.answer || 'Miss'} (+${r.points})`}
                    >
                      <TierPixelIcon tier={r.tier} size={22} />
                    </div>
                    <span className="absolute -bottom-5 text-[10px] text-[#7d93b8]">
                      {i + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* THE BEARING */}
        <div className="pixel-panel p-5">
          <div className="text-[11px] tracking-widest text-[#7d93b8] uppercase mb-1">
            THE BEARING
          </div>
          <div
            className="font-[var(--font-pixel)] text-3xl tracking-wider"
            style={{ color: bearing.color }}
          >
            {bearing.title}
          </div>
          <div className="text-xs text-[#e8f1ff]/80 mt-0.5">{bearing.subtitle}</div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={onKeepDiving}
            className="sm:col-span-2 py-3.5 px-5 border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] font-bold tracking-widest text-sm hover:bg-[#4de3ff]/25 cursor-pointer"
          >
            KEEP DIVING ∞
          </button>
          <button
            type="button"
            onClick={handleCopyResult}
            className="py-3.5 px-4 border border-[#ff5d8f]/60 bg-[#ff5d8f]/10 text-[#ff5d8f] font-bold tracking-widest text-xs hover:bg-[#ff5d8f]/20 cursor-pointer"
          >
            {copied ? 'COPIED ✓' : 'COPY RESULT'}
          </button>
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs tracking-widest text-[#7d93b8] hover:text-white underline cursor-pointer"
          >
            SWITCH PACK OR TOPIC ON SURFACE
          </button>
        </div>

        {/* THE CATCH (expandable rounds) */}
        <div className="pixel-panel p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs tracking-widest text-[#e8f1ff]">THE CATCH</span>
            <span className="text-[11px] text-[#7d93b8]">tap a round for every answer</span>
          </div>

          <div className="divide-y divide-white/10">
            {rounds.map((r, idx) => {
              const isOpen = expandedRound === idx;
              const col = getTierColor(r.tier);
              const filteredExamples = r.tierExamples.filter((ex) => {
                const matchesTier = tierFilter === 'all' || ex.tier === tierFilter;
                const matchesQuery =
                  !searchQuery.trim() ||
                  ex.answer.toLowerCase().includes(searchQuery.toLowerCase());
                return matchesTier && matchesQuery;
              });

              return (
                <div key={idx} className="py-3">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedRound(isOpen ? null : idx);
                      setTierFilter('all');
                      setSearchQuery('');
                    }}
                    className="w-full text-left flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#7d93b8] uppercase tracking-wider">
                        {r.prompt}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <TierPixelIcon tier={r.tier} size={20} />
                        <span className="text-sm font-bold text-[#e8f1ff]">
                          {r.timedOut ? 'No answer (timed out)' : r.answer}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7d93b8] mt-0.5">
                        {r.timedOut
                          ? '0 players · surface miss'
                          : `${r.simulatedPlayers.toLocaleString()} other players estimated · ${TIERS[r.tier].shortLabel}`}
                      </div>
                      {r.trivia && (
                        <div className="text-[11px] text-[#4de3ff]/85 mt-1 italic">
                          {r.trivia}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold" style={{ color: col }}>
                        {r.points}
                      </span>
                      <span className="text-xs text-[#7d93b8]">{isOpen ? '−' : '+'}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-3 pt-3 border-t border-white/10 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {['all', 'krillion', 'deepcut', 'rare', 'schooler', 'tooclever', 'plankton'].map(
                          (f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setTierFilter(f)}
                              className={`px-2 py-0.5 text-[10px] border cursor-pointer ${
                                tierFilter === f
                                  ? 'border-[#4de3ff] text-[#4de3ff] bg-[#4de3ff]/15'
                                  : 'border-white/15 text-[#7d93b8]'
                              }`}
                            >
                              {f === 'all' ? 'All' : TIERS[f as TierId].shortLabel}
                            </button>
                          )
                        )}
                      </div>

                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search sample answers…"
                        className="w-full bg-[#050a14] border border-white/15 px-2.5 py-1.5 text-xs text-[#e8f1ff] placeholder-[#3d4f6e] focus:outline-none focus:border-[#4de3ff]"
                      />

                      <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scroll pr-1">
                        {filteredExamples.length === 0 ? (
                          <div className="text-[11px] text-[#7d93b8]">No matching examples.</div>
                        ) : (
                          filteredExamples.map((ex, eIdx) => (
                            <div
                              key={eIdx}
                              className="flex items-start justify-between gap-2 text-xs bg-[#050a14]/60 px-2.5 py-1.5 border border-white/5"
                            >
                              <div>
                                <span className="font-bold text-[#e8f1ff]">{ex.answer}</span>
                                {ex.note && (
                                  <div className="text-[10px] text-[#7d93b8]">{ex.note}</div>
                                )}
                              </div>
                              <span
                                className="text-xs font-bold shrink-0"
                                style={{ color: getTierColor(ex.tier) }}
                              >
                                +{ex.points}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* LOGBOOK Footer */}
        <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7d93b8]">
          <span>
            LOGBOOK: streak {logbook.streak} · played {logbook.diveCount} · avg{' '}
            {logbook.diveCount > 0 ? Math.round(logbook.totalScore / logbook.diveCount) : 0} · best{' '}
            {logbook.bestScore}
          </span>
          <span className="text-[#4de3ff]">UNLIMITED MODE · NO COOLDOWN ∞</span>
        </div>
      </div>
    </div>
  );
};
