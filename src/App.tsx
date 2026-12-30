import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AiProviderIcon } from './components/AiProviderIcons';
import { AiSetupModal } from './components/AiSetupModal';
import { LegalPage } from './components/LegalPage';
import { MenuModal } from './components/MenuModal';
import { OceanStage } from './components/OceanStage';
import {
  PixelBuddySprite,
  PixelGearIcon,
  PixelMenuIcon,
  PixelShirtIcon,
  PixelSoundIcon,
  TierPixelIcon,
} from './components/PixelSprites';
import { SettingsModal } from './components/SettingsModal';
import { SummaryScreen } from './components/SummaryScreen';
import { TopicsBrowserModal } from './components/TopicsBrowserModal';
import { WardrobeModal } from './components/WardrobeModal';
import {
  AI_PROVIDERS,
  DESCENT_TIER_LINES,
  HOW_TO_PLAY_RULES,
  ROUND_DURATION_SECONDS,
  THEMED_PACKS,
  TIERS,
  TRENDING_TOPICS,
} from './constants/gameData';
import {
  clearProviderVault,
  evaluateAnswer,
  generateDivePrompts,
  loadProviderVault,
  saveProviderEntry,
} from './services/ai';
import {
  AiConfig,
  GamePhase,
  GameSettings,
  GeneratedPrompt,
  LogbookStats,
  PackDefinition,
  RoundResult,
  TierId,
} from './types/game';
import { soundEngine } from './utils/sound';

const LS_AI_CONFIG = 'krillion_ai_config';
const LS_LEGACY_GEMINI_KEY = 'krillion_gemini_api_key';
const LS_SETTINGS = 'krillion_settings';
const LS_LOGBOOK = 'krillion_logbook';

const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'local',
  apiKey: '',
  model: 'krillion-local',
  baseUrl: 'local://krillion',
};

const DEFAULT_SETTINGS: GameSettings = {
  lowPowerMode: false,
  colorblindMode: false,
  clearRejectedEntries: false,
  soundEnabled: true,
  selectedBuddy: 'krill',
};

const DEFAULT_LOGBOOK: LogbookStats = {
  diveCount: 0,
  bestScore: 0,
  totalScore: 0,
  streak: 0,
  history: [],
  recentPrompts: [],
};

const MAX_STRIKES = 3; // consecutive unanswered rounds that end a dive

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function isAiConfigReady(cfg: AiConfig): boolean {
  if (cfg.provider === 'local') return true; // offline brain always works
  const preset = AI_PROVIDERS.find((p) => p.id === cfg.provider);
  if (!cfg.baseUrl.trim() || !cfg.model.trim()) return false;
  if (preset?.requiresKey && !cfg.apiKey.trim()) return false;
  return true;
}

function loadInitialAiConfig(): { config: AiConfig; hasSaved: boolean } {
  try {
    const raw = localStorage.getItem(LS_AI_CONFIG);
    if (raw) {
      const saved = { ...DEFAULT_AI_CONFIG, ...JSON.parse(raw) } as AiConfig;
      // Migrate the old keyless Puter default to the offline brain so the game
      // plays instantly with no key/account by default.
      if (saved.provider === 'puter' && !saved.apiKey.trim()) {
        return { config: { ...DEFAULT_AI_CONFIG }, hasSaved: true };
      }
      return { config: saved, hasSaved: true };
    }
    const legacyKey = localStorage.getItem(LS_LEGACY_GEMINI_KEY);
    if (legacyKey) {
      return {
        config: { ...DEFAULT_AI_CONFIG, apiKey: legacyKey },
        hasSaved: true,
      };
    }
  } catch {
    // ignore
  }
  return { config: DEFAULT_AI_CONFIG, hasSaved: true };
}

export function App() {
  const initialAi = loadInitialAiConfig();
  const [aiConfig, setAiConfig] = useState<AiConfig>(initialAi.config);
  const [hasSavedAi, setHasSavedAi] = useState<boolean>(initialAi.hasSaved);
  const [settings, setSettings] = useState<GameSettings>(() => loadJson(LS_SETTINGS, DEFAULT_SETTINGS));
  const [logbook, setLogbook] = useState<LogbookStats>(() => loadJson(LS_LOGBOOK, DEFAULT_LOGBOOK));

  // Modals (Puter AI works out-of-the-box with no key, so don't block first load)
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [topicsBrowserOpen, setTopicsBrowserOpen] = useState(false);
  const [aiPickerOpen, setAiPickerOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [packsExpanded, setPacksExpanded] = useState(false);

  // Pack / Custom Topic
  const [selectedPack, setSelectedPack] = useState<PackDefinition>(THEMED_PACKS[0]);
  const [customTopic, setCustomTopic] = useState('');

  // Active Game State
  const [phase, setPhase] = useState<GamePhase>('landing');
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [rounds, setRounds] = useState<RoundResult[]>([]);
  const [score, setScore] = useState(0);
  const [depth, setDepth] = useState(0);
  const [countdownVal, setCountdownVal] = useState(3);
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION_SECONDS);
  const [answerInput, setAnswerInput] = useState('');
  const [rejectNotice, setRejectNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [descentProgress, setDescentProgress] = useState(0);
  const [currentRoundResult, setCurrentRoundResult] = useState<RoundResult | null>(null);
  const [shakeTrigger, setShakeTrigger] = useState(0);
  const [crtZap, setCrtZap] = useState(false);
  const [rejectJolt, setRejectJolt] = useState(0);
  const [scoreSlam, setScoreSlam] = useState(0);
  const [viewportH, setViewportH] = useState<number | null>(null);
  const [missStreak, setMissStreak] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const evaluatingRef = useRef(false);
  const fetchingRef = useRef(false);

  const strikesLeft = Math.max(0, MAX_STRIKES - missStreak);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      setViewportH(Math.round(vv.height));
      window.scrollTo(0, 0);
    };
    onResize();
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => {
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onResize);
    };
  }, []);

  const isCompactKeyboard = viewportH !== null && viewportH < 520;

  useEffect(() => {
    soundEngine.enabled = settings.soundEnabled;
  }, [settings.soundEnabled]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(LS_SETTINGS, JSON.stringify(next));
      return next;
    });
  };

  const handleSaveAiConfig = (nextConfig: AiConfig) => {
    localStorage.setItem(LS_AI_CONFIG, JSON.stringify(nextConfig));
    saveProviderEntry(nextConfig);
    setAiConfig(nextConfig);
    setHasSavedAi(true);
    setAiModalOpen(false);
  };

  const handleClearAiConfig = () => {
    localStorage.removeItem(LS_AI_CONFIG);
    localStorage.removeItem(LS_LEGACY_GEMINI_KEY);
    clearProviderVault();
    setAiConfig(DEFAULT_AI_CONFIG);
    setHasSavedAi(true);
  };

  const startNewDive = useCallback(async () => {
    if (!isAiConfigReady(aiConfig)) {
      setAiModalOpen(true);
      return;
    }

    setLoadError(null);
    setPhase('loading_dive');
    setRounds([]);
    setRoundIndex(0);
    setScore(0);
    setDepth(0);
    setCurrentRoundResult(null);
    setMissStreak(0);

    try {
      const generated = await generateDivePrompts(
        aiConfig,
        selectedPack.promptInstruction,
        customTopic,
        logbook.recentPrompts
      );
      setPrompts(generated);
      setCountdownVal(3);
      setPhase('countdown');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to generate dive prompts.');
      setPhase('landing');
    }
  }, [aiConfig, selectedPack, customTopic, logbook.recentPrompts]);

  // Pre-round 3-2-1 countdown (waits for the next question to be ready)
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (!prompts[roundIndex]) return; // next question still generating
    soundEngine.countdown(countdownVal);
    const t = setTimeout(() => {
      if (countdownVal > 1) {
        setCountdownVal((c) => c - 1);
      } else {
        setTimeLeft(ROUND_DURATION_SECONDS);
        setAnswerInput('');
        setRejectNotice(null);
        setPhase('playing');
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    }, 600);
    return () => clearTimeout(t);
  }, [phase, countdownVal, roundIndex, prompts]);

  // 25s round timer
  useEffect(() => {
    if (phase !== 'playing') return;
    const pItem = prompts[roundIndex];
    if (!pItem) return;
    if (timeLeft <= 0) {
      const missResult: RoundResult = {
        roundIndex,
        prompt: pItem.prompt,
        answer: '',
        tier: 'miss',
        points: 0,
        depthMeters: 0,
        trivia: pItem.krillionNote
          ? `One in a Krillion was "${pItem.krillionAnswer}" — ${pItem.krillionNote}`
          : '',
        simulatedPlayers: 0,
        totalSimulatedPool: 50000,
        tierExamples: pItem.sampleAnswers,
        timedOut: true,
      };
      soundEngine.tierReveal('miss');
      setMissStreak((s) => s + 1);
      setCurrentRoundResult(missResult);
      setRounds((prev) => [...prev, missResult]);
      setPhase('round_result');
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft((t) => {
        const next = t - 1;
        if (next > 0 && next <= 5) {
          soundEngine.tick(true);
        } else if (next > 5) {
          soundEngine.tick(false);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, timeLeft, roundIndex, prompts]);

  // Descent animation effect with tier-scaled pacing & line-crossing chimes
  useEffect(() => {
    if (phase !== 'descending' || !currentRoundResult) return;
    setDescentProgress(0);
    const startDepth = depth;
    const targetDepth = startDepth + currentRoundResult.depthMeters;

    const tierIndex = Math.max(0, DESCENT_TIER_LINES.indexOf(currentRoundResult.tier));
    const durationByTier = [1150, 1450, 1850, 2300, 2750, 3250];
    const duration = durationByTier[tierIndex] ?? 1850;
    const totalSteps = tierIndex + 1;
    let lastChimedStep = -1;

    const start = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / duration);
      // Smooth deceleration as the chip settles onto the earned tier
      const eased = 1 - Math.pow(1 - p, 2.4);
      setDescentProgress(eased);
      setDepth(Math.round(startDepth + (targetDepth - startDepth) * eased));

      const currentStep = Math.floor(eased * totalSteps) - 1;
      if (currentStep > lastChimedStep && currentStep >= 0 && currentStep < totalSteps) {
        lastChimedStep = currentStep;
        soundEngine.tierPass(currentStep);
      }

      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setScore((s) => s + currentRoundResult.points);
        setScoreSlam((c) => c + 1);
        setCrtZap(true);
        setTimeout(() => setCrtZap(false), 300);
        soundEngine.tierReveal(currentRoundResult.tier);
        if (currentRoundResult.tier === 'krillion' || currentRoundResult.tier === 'deepcut') {
          setShakeTrigger((c) => c + 1);
        }
        setPhase('round_result');
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentRoundResult]);

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase !== 'playing' || evaluatingRef.current) return;
    const trimmed = answerInput.trim();
    if (!trimmed) return;

    evaluatingRef.current = true;
    setRejectNotice(null);
    soundEngine.submit();
    setPhase('evaluating');

    try {
      const pItem = prompts[roundIndex];
      const res = await evaluateAnswer(aiConfig, pItem, trimmed);
      if (!res.valid) {
        soundEngine.invalid();
        setShakeTrigger((c) => c + 1);
        setRejectJolt((c) => c + 1);
        setRejectNotice(`"${trimmed}": no echo. try again`);
        if (settings.clearRejectedEntries) {
          setAnswerInput('');
        }
        setPhase('playing');
        setTimeout(() => {
          inputRef.current?.focus();
          // Keep the rejected text but highlight it so the player can retype instantly.
          if (!settings.clearRejectedEntries) inputRef.current?.select();
        }, 40);
        return;
      }

      const tierMeta = TIERS[res.tier];
      const result: RoundResult = {
        roundIndex,
        prompt: pItem.prompt,
        answer: res.canonicalAnswer,
        tier: res.tier,
        points: tierMeta.points,
        depthMeters: tierMeta.depthMeters,
        trivia: res.trivia,
        simulatedPlayers: res.simulatedPlayers,
        totalSimulatedPool: res.totalSimulatedPool,
        tierExamples: res.tierExamples,
      };

      setCurrentRoundResult(result);
      setRounds((prev) => [...prev, result]);
      setMissStreak(0); // a scored answer resets the miss streak
      setPhase('descending');
    } catch (err) {
      soundEngine.invalid();
      setRejectNotice(
        err instanceof Error ? `AI error: ${err.message}` : 'AI error. Try again.'
      );
      setPhase('playing');
      setTimeout(() => inputRef.current?.focus(), 40);
    } finally {
      evaluatingRef.current = false;
    }
  };

  // Allow Enter key to advance on round_result screen
  useEffect(() => {
    if (phase !== 'round_result') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, rounds, missStreak]);

  // End the dive: bank the score into the logbook and surface to the summary.
  const endDive = () => {
    soundEngine.surface();
    const finalScore = rounds.reduce((acc, r) => acc + r.points, 0);
    const nextDiveNum = logbook.diveCount + 1;
    const updatedLogbook: LogbookStats = {
      diveCount: nextDiveNum,
      bestScore: Math.max(logbook.bestScore, finalScore),
      totalScore: logbook.totalScore + finalScore,
      streak: logbook.streak + 1,
      history: [
        {
          diveNumber: nextDiveNum,
          packName: customTopic.trim() ? `Custom: ${customTopic.trim()}` : selectedPack.name,
          score: finalScore,
          depthMeters: finalScore * 10,
          timestamp: Date.now(),
          rounds: rounds.slice(0, 60),
        },
        ...logbook.history.slice(0, 19),
      ],
      recentPrompts: [...logbook.recentPrompts, ...prompts.map((p) => p.prompt)].slice(-40),
    };
    setLogbook(updatedLogbook);
    localStorage.setItem(LS_LOGBOOK, JSON.stringify(updatedLogbook));
    setPhase('summary');
  };

  // Endless mode: keep going until 3 consecutive misses (or the player ends it).
  const handleNextRound = () => {
    if (missStreak >= MAX_STRIKES) {
      endDive();
      return;
    }
    setRoundIndex((i) => i + 1);
    setCurrentRoundResult(null);
    setCountdownVal(3);
    setPhase('countdown');
  };

  // Prefetch the next batch of questions before the current one runs out.
  useEffect(() => {
    if (phase === 'landing' || phase === 'loading_dive' || phase === 'summary' || phase === 'about' || phase === 'legal') {
      return;
    }
    if (prompts.length === 0) return;
    if (roundIndex < prompts.length - 3) return;
    if (fetchingRef.current) return;

    fetchingRef.current = true;
    (async () => {
      try {
        const more = await generateDivePrompts(aiConfig, selectedPack.promptInstruction, customTopic, [
          ...logbook.recentPrompts,
          ...prompts.map((p) => p.prompt),
        ]);
        setPrompts((prev) => [...prev, ...more]);
      } catch {
        // generateDivePrompts already falls back to the local brain; ignore transient errors.
      } finally {
        fetchingRef.current = false;
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex, prompts, aiConfig, selectedPack, customTopic, logbook.recentPrompts]);

  const getTierColor = (tier: TierId) =>
    settings.colorblindMode ? TIERS[tier].colorblindColor : TIERS[tier].color;

  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const timerProgress = Math.max(0, timeLeft / ROUND_DURATION_SECONDS);
  const strokeDashoffset = circumference * (1 - timerProgress);

  return (
    <div
      className={`w-full crt-root ${settings.lowPowerMode ? 'low-power' : ''} ${
        settings.colorblindMode ? 'colorblind' : ''
      }`}
      style={{ height: viewportH ? `${viewportH}px` : '100dvh' }}
    >
      <div className={`ds-crt ${crtZap ? 'zap' : ''}`} />
      <div className={`ds-edge ${phase === 'playing' && timeLeft <= 5 ? 'danger' : ''}`} />

      {/* Top-Left Hamburger Menu (outside OceanStage so transform/shake never shifts fixed HUD) */}
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label="Open menu"
        className="fixed top-3 left-2.5 sm:top-4 sm:left-4 z-30 w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0b1528]/90 border border-[#4de3ff]/75 text-[#e8f1ff] hover:border-[#4de3ff] cursor-pointer"
      >
        <PixelMenuIcon size={16} />
      </button>

      {/* Top-Right Controls */}
      <div className="fixed top-3 right-2.5 sm:top-4 sm:right-4 z-30 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          title={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0b1528]/85 border border-white/20 text-[#e8f1ff] hover:border-[#4de3ff] cursor-pointer"
        >
          <PixelSoundIcon muted={!settings.soundEnabled} size={16} />
        </button>
        {(phase === 'playing' || phase === 'evaluating' || phase === 'countdown') && (
          <button
            type="button"
            onClick={endDive}
            title="End this dive and see your log"
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center bg-[#0b1528]/85 border border-[#ff5d8f]/60 text-[#ff5d8f] text-[8px] leading-none font-bold tracking-tight hover:border-[#ff5d8f] cursor-pointer"
          >
            END
          </button>
        )}
        {(phase === 'landing' || phase === 'summary') && (
          <>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Settings & AI Provider"
              className="w-9 h-9 flex items-center justify-center bg-[#0b1528]/85 border border-white/20 text-[#e8f1ff] hover:border-[#4de3ff] cursor-pointer"
            >
              <PixelGearIcon size={18} />
            </button>
            <button
              type="button"
              onClick={() => setWardrobeOpen(true)}
              title="Dive Buddy Wardrobe"
              className="w-9 h-9 flex items-center justify-center bg-[#0b1528]/85 border border-white/20 text-[#e8f1ff] hover:border-[#4de3ff] cursor-pointer"
            >
              <PixelShirtIcon size={18} />
            </button>
          </>
        )}
      </div>

      {/* Active Game HUD (DEPTH / PROGRESS / SCORE) */}
      {phase !== 'landing' && phase !== 'about' && phase !== 'legal' && phase !== 'loading_dive' && phase !== 'summary' && (
        <div className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-30 w-full max-w-xl px-12 sm:px-16 flex items-center justify-between gap-1.5 sm:gap-2 pointer-events-none">
          <div className="ds-pod">
            <div className="label text-[8px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] text-[#7d93b8]">DEPTH</div>
            <div className="text-sm sm:text-xl font-bold text-[#4de3ff] leading-tight">{depth}m</div>
          </div>

          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_STRIKES }, (_, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full border ${
                    idx < strikesLeft
                      ? 'bg-[#4de3ff] border-[#4de3ff] shadow-[0_0_6px_#4de3ff]'
                      : 'bg-transparent border-white/30'
                  }`}
                />
              ))}
            </div>
            <div
              className="text-[9px] sm:text-[10px] font-bold tracking-widest text-[#e8f1ff] mt-1"
              style={{ textShadow: '0 1px 4px rgba(5, 10, 20, 0.95)' }}
            >
              Q{roundIndex + 1} · ∞
            </div>
          </div>

          <div className="ds-pod text-right">
            <div className="label text-[8px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] text-[#7d93b8]">SCORE</div>
            <div
              key={scoreSlam}
              className={`text-sm sm:text-xl font-bold text-[#ff5d8f] leading-tight ${
                scoreSlam > 0 ? 'animate-score-slam' : ''
              }`}
            >
              {score}
            </div>
          </div>
        </div>
      )}

      <OceanStage
        phase={phase}
        currentDepth={depth}
        buddyId={settings.selectedBuddy}
        lowPowerMode={settings.lowPowerMode}
        shakeTrigger={shakeTrigger}
        descendingAnswer={currentRoundResult?.answer}
        descendingTier={currentRoundResult?.tier}
        descentProgress={descentProgress}
      >
        {/* LANDING SCREEN (Krillion-matched layout) */}
        {phase === 'landing' && (
          <div className="w-full h-full overflow-y-auto custom-scroll flex flex-col items-center justify-between pt-14 sm:pt-20 pb-5 sm:pb-6 px-3 sm:px-4">
            {/* Upper Sky Title */}
            <div className="text-center mt-2 sm:mt-4">
              <h1 className="ds-title">
                {'KRILLION'.split('').map((ch, i) => (
                  <span key={i} style={{ animationDelay: `${i * 0.14}s` }}>
                    {ch}
                  </span>
                ))}
              </h1>
              <div className="ds-tagline font-bold mt-2 sm:mt-3">
                THE UNLIMITED DIVE
              </div>
              <div className="text-[10px] sm:text-[11px] tracking-[0.18em] text-[#102e47]/85 mt-1.5 font-bold uppercase">
                Created by Shhrey
              </div>
              <div className="text-[11px] sm:text-xs text-[#102e47] mt-1.5 sm:mt-2 font-medium px-2">
                endless questions · 25 seconds each · 3 misses in a row ends your dive
              </div>
            </div>

            {/* Lower Subsurface Controls */}
            <div className="w-full max-w-[540px] space-y-3 mt-16">
              {/* How to play tucked under boat */}
              <div>
                <button
                  type="button"
                  onClick={() => setHowToPlayOpen((o) => !o)}
                  className="text-[11px] tracking-wider text-[#e8f1ff]/80 hover:text-[#4de3ff] cursor-pointer"
                >
                  {howToPlayOpen ? '▾' : '▸'} HOW TO PLAY
                </button>
                {howToPlayOpen && (
                  <div className="pixel-panel p-4 mt-2 space-y-1.5 text-xs text-[#e8f1ff]/90">
                    {HOW_TO_PLAY_RULES.map((rule, i) => (
                      <div key={i} className="flex gap-2">
                        <span className="text-[#4de3ff]">{i + 1}.</span>
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Featured Mode Card (narrower like Puffer Party card on Krillion) */}
              <div className="relative pt-2 w-full sm:w-[340px]">
                <div className="absolute top-0 left-3 z-10 bg-[#4de3ff] text-[#050a14] text-[9px] font-bold tracking-widest px-2 py-0.5 uppercase">
                  UNLIMITED · ANY AI
                </div>
                <div
                  onClick={() => setPacksExpanded((e) => !e)}
                  className="border-2 border-[#4de3ff]/80 bg-[#081529]/90 px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#0d1f3a]/90 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <PixelBuddySprite buddyId={settings.selectedBuddy} size={26} />
                    <div>
                      <div className="text-sm font-bold tracking-widest text-[#e8f1ff] uppercase">
                        {customTopic.trim()
                          ? `CUSTOM: ${customTopic.trim()}`
                          : selectedPack.name}
                      </div>
                      <div className="text-[10px] text-[#7d93b8]">
                        {customTopic.trim() ? 'Custom AI topic' : 'Unlimited AI dive'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#4de3ff] tracking-wider">
                    {packsExpanded ? 'HIDE ▴' : 'PACKS ▾'}
                  </span>
                </div>

                {packsExpanded && (
                  <div className="pixel-panel p-3 mt-1.5 space-y-2.5 w-full sm:w-[540px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] tracking-widest text-[#7d93b8] uppercase">
                        TRENDING TOPICS
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPacksExpanded(false);
                          setTopicsBrowserOpen(true);
                        }}
                        className="text-[10px] tracking-wider text-[#4de3ff] hover:underline cursor-pointer"
                      >
                        BROWSE ALL {THEMED_PACKS.length} TOPICS →
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {TRENDING_TOPICS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPack(p);
                            setCustomTopic('');
                          }}
                          className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                            selectedPack.id === p.id && !customTopic.trim()
                              ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff]'
                              : 'border-white/15 text-[#7d93b8] hover:text-white'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={customTopic}
                      onChange={(e) => setCustomTopic(e.target.value)}
                      placeholder="Or type any custom topic (e.g. 90s Anime, Space, Jazz)…"
                      className="w-full bg-[#050a14]/90 border border-white/15 px-3 py-2 text-xs text-[#e8f1ff] placeholder-[#3d4f6e] focus:outline-none focus:border-[#4de3ff]"
                    />
                  </div>
                )}
              </div>

              {loadError && (
                <div className="border border-[#ff5d8f] bg-[#ff5d8f]/15 px-3 py-2 text-xs text-[#ff5d8f]">
                  {loadError}
                </div>
              )}

              {/* Primary CTA */}
              <button
                type="button"
                onClick={startNewDive}
                className="ds-begin-btn w-full"
              >
                ▼ BEGIN DESCENT ▼
              </button>

              {/* Footer Row + Start Menu AI Agent Switcher */}
              <div className="relative flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7d93b8] pt-1">
                <div className="flex items-center gap-2">
                  <span>DIVE #{logbook.diveCount + 1}</span>
                  <button
                    type="button"
                    onClick={() => setPhase('about')}
                    className="hidden sm:inline text-[#7d93b8] hover:text-[#4de3ff] underline cursor-pointer"
                  >
                    About Us
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhase('legal')}
                    className="hidden sm:inline text-[#7d93b8] hover:text-[#4de3ff] underline cursor-pointer"
                  >
                    Legal
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTopicsBrowserOpen(true)}
                    className="px-2.5 py-1 border border-white/15 bg-[#071122]/80 hover:border-[#4de3ff]/60 hover:text-white cursor-pointer"
                  >
                    TOPICS BROWSER
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiPickerOpen((o) => !o)}
                    className="px-2.5 py-1 border border-[#4de3ff]/60 bg-[#071122]/90 text-[#4de3ff] hover:border-[#4de3ff] flex items-center gap-1.5 cursor-pointer"
                  >
                    <AiProviderIcon provider={aiConfig.provider} size={13} />
                    <span className="max-w-[110px] truncate">
                      {AI_PROVIDERS.find((p) => p.id === aiConfig.provider)?.name || aiConfig.provider}
                    </span>
                    <span>▾</span>
                  </button>
                </div>

                {aiPickerOpen && (
                  <div className="pixel-panel absolute right-0 bottom-9 z-40 w-[min(18rem,calc(100vw-1.5rem))] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] tracking-widest text-[#4de3ff] uppercase">
                        PICK AI AGENT
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAiPickerOpen(false);
                          setAiModalOpen(true);
                        }}
                        className="text-[10px] text-[#ff5d8f] hover:underline cursor-pointer"
                      >
                        CONFIGURE KEYS →
                      </button>
                    </div>
                    <div className="max-h-52 overflow-y-auto custom-scroll space-y-1 pr-1">
                      {AI_PROVIDERS.map((p) => {
                        const vault = loadProviderVault();
                        const saved = vault[p.id];
                        const ready = !p.requiresKey || Boolean(saved?.apiKey?.trim());
                        const active = aiConfig.provider === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setAiPickerOpen(false);
                              if (ready) {
                                const nextCfg: AiConfig = saved || {
                                  provider: p.id,
                                  apiKey: '',
                                  model: p.defaultModel,
                                  baseUrl: p.defaultBaseUrl,
                                };
                                localStorage.setItem(LS_AI_CONFIG, JSON.stringify(nextCfg));
                                setAiConfig(nextCfg);
                                setHasSavedAi(true);
                              } else {
                                setAiConfig({
                                  provider: p.id,
                                  apiKey: '',
                                  model: p.defaultModel,
                                  baseUrl: p.defaultBaseUrl,
                                });
                                setAiModalOpen(true);
                              }
                            }}
                            className={`w-full px-2.5 py-1.5 text-left text-[11px] border flex items-center justify-between gap-2 cursor-pointer ${
                              active
                                ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff]'
                                : 'border-white/10 bg-[#050a14]/70 text-[#e8f1ff]/85 hover:border-[#4de3ff]/50'
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <AiProviderIcon provider={p.id} size={14} />
                              <span className="truncate">{p.name}</span>
                            </span>
                            <span
                              className={`text-[9px] shrink-0 ${
                                ready ? 'text-[#4de3ff]' : 'text-[#7d93b8]'
                              }`}
                            >
                              {active ? 'ACTIVE' : ready ? 'READY' : 'SET KEY'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {aiConfig.provider === 'puter' && (
                      <div className="border border-[#ffd166]/40 bg-[#ffd166]/10 px-2.5 py-1.5 text-[10px] leading-snug text-[#ffd166]">
                        Note: Puter AI may redirect you to sign in on first use and can be slower
                        depending on its free plan.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* LOADING DIVE */}
        {phase === 'loading_dive' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="pixel-panel p-6 max-w-sm w-full space-y-3">
              <div className="text-xs tracking-[0.25em] text-[#4de3ff] uppercase">
                PREPARING THE TRENCH
              </div>
              <div className="font-[var(--font-pixel)] text-3xl text-[#e8f1ff]">
                LOADING QUESTIONS...
              </div>
              <div className="text-xs text-[#7d93b8]">
                Crafting endless open-ended prompts &amp; hidden One in a Krillion answers
                {customTopic.trim() ? ` for "${customTopic.trim()}"` : ` (${selectedPack.name})`}.
              </div>
              {aiConfig.provider === 'puter' && (
                <div className="text-[11px] text-[#ffd166]/90 border border-[#ffd166]/30 bg-[#ffd166]/10 px-3 py-1.5">
                  Puter AI may prompt a sign-in redirect on first use and can be slower depending on
                  its plan.
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRE-ROUND COUNTDOWN */}
        {phase === 'countdown' && (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
            {prompts[roundIndex] ? (
              <>
                <div className="text-xs tracking-[0.25em] text-[#7d93b8] uppercase mb-2">
                  DESCENDING · THE CLOCK STARTS IN
                </div>
                <div className="font-[var(--font-pixel)] text-8xl text-[#4de3ff] drop-shadow-[0_0_24px_rgba(77,227,255,0.5)]">
                  {countdownVal}
                </div>
              </>
            ) : (
              <div className="font-[var(--font-pixel)] text-3xl text-[#4de3ff]">
                PREPARING NEXT QUESTION...
              </div>
            )}
          </div>
        )}

        {/* ACTIVE GAMEPLAY & EVALUATING */}
        {(phase === 'playing' || phase === 'evaluating') && prompts[roundIndex] && (
          <div
            className={`w-full h-full flex flex-col items-center justify-between px-3 sm:px-4 gap-2 ${
              isCompactKeyboard
                ? 'pt-14 pb-2'
                : 'pt-16 sm:pt-24 pb-[calc(14px+env(safe-area-inset-bottom,0px))]'
            }`}
          >
            <div
              className={`ds-card ds-px w-full max-w-lg mx-auto text-center ${
                isCompactKeyboard
                  ? '!py-2 !px-3 mt-0'
                  : 'mt-1 sm:mt-4 !py-3 sm:!py-5 !px-4 sm:!px-6'
              }`}
            >
              <div className="text-[10px] sm:text-[11px] tracking-[0.28em] text-[#ff5d8f] uppercase mb-0.5 sm:mb-2">
                PROMPT {roundIndex + 1}
              </div>
              <div
                className={`font-[var(--font-pixel)] leading-tight sm:leading-snug text-[#e8f1ff] ${
                  isCompactKeyboard ? 'text-xl' : 'text-2xl sm:text-4xl'
                }`}
                style={{ textShadow: '0 0 16px #e8f1ff40, 2px 0 #ff5d8f2e, -2px 0 #4de3ff2e' }}
              >
                {prompts[roundIndex].prompt}
              </div>
              {!isCompactKeyboard && (
                <div className="text-[10px] sm:text-[11px] tracking-[0.14em] text-[#7d93b8] mt-1.5 sm:mt-3">
                  ▼ rarer answers sink deeper ▼
                </div>
              )}
            </div>

            <div
              key={rejectJolt}
              className={`ds-dock w-full max-w-xl space-y-2 relative z-20 ${timeLeft <= 5 ? 'hot' : ''} ${
                rejectJolt > 0 ? 'animate-reject-jolt' : ''
              }`}
            >
              {rejectNotice && (
                <div className="text-center text-xs font-bold text-[#ff9f43] tracking-wider">
                  {rejectNotice}
                </div>
              )}

              <form onSubmit={handleSubmitAnswer} className="flex items-center gap-2 sm:gap-3">
                <div className="relative w-11 h-11 sm:w-12 sm:h-12 shrink-0 flex items-center justify-center rounded-full overflow-hidden">
                  <div className="ds-sweep" />
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                    <circle
                      cx="24"
                      cy="24"
                      r={radius}
                      fill="rgba(5,10,20,0.85)"
                      stroke="rgba(125,147,184,0.25)"
                      strokeWidth="3"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r={radius}
                      fill="none"
                      stroke={timeLeft <= 5 ? '#ff5d8f' : '#4de3ff'}
                      strokeWidth="3"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                    />
                  </svg>
                  <span
                    className={`absolute text-sm font-bold ${
                      timeLeft <= 5 ? 'text-[#ff5d8f]' : 'text-[#4de3ff]'
                    }`}
                  >
                    {timeLeft}
                  </span>
                </div>

                <div className="flex-1 relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={answerInput}
                    disabled={phase === 'evaluating'}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    enterKeyHint="send"
                    onFocus={() => window.scrollTo(0, 0)}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder={phase === 'evaluating' ? 'judging rarity...' : 'type one answer…'}
                    className={`w-full bg-[#050a14]/90 border-2 px-3 sm:px-4 pr-9 py-2.5 sm:py-3 text-base text-[#e8f1ff] placeholder-[#3d4f6e] focus:outline-none transition-colors ${
                      phase === 'evaluating'
                        ? 'border-[#4de3ff] opacity-80'
                        : 'border-[#4de3ff]/75 focus:border-[#4de3ff]'
                    }`}
                  />
                  {answerInput.length > 0 && phase === 'playing' && (
                    <button
                      type="button"
                      aria-label="Clear answer"
                      onClick={() => {
                        setAnswerInput('');
                        inputRef.current?.focus();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-xs text-[#7d93b8] hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                  <div className="ds-fuse">
                    <div
                      className="ds-fuse-fill"
                      style={{ width: `${timerProgress * 100}%` }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!answerInput.trim() || phase === 'evaluating'}
                  className={`px-4 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-sm font-bold tracking-widest border-2 transition-colors shrink-0 ${
                    phase === 'evaluating'
                      ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff] cursor-wait'
                      : answerInput.trim()
                        ? 'border-[#ff5d8f] bg-[#ff5d8f]/25 text-[#ff5d8f] hover:bg-[#ff5d8f]/35 cursor-pointer'
                        : 'border-white/15 bg-[#0a1426]/80 text-[#3d4f6e] cursor-not-allowed'
                  }`}
                >
                  {phase === 'evaluating' ? 'JUDGING' : 'DIVE'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ROUND RESULT (Exact Krillion .ds-landed + .ds-next-wrap) */}
        {phase === 'round_result' && currentRoundResult && (
          <div className="w-full h-full flex items-center justify-center px-6 text-center">
            <div className="ds-landed-banner max-w-md w-full flex flex-col items-center gap-2.5 pb-16">
              {!currentRoundResult.timedOut && (
                <div
                  className="ds-landed-icon"
                  style={{
                    filter: `drop-shadow(0 0 20px ${getTierColor(currentRoundResult.tier)})`,
                  }}
                >
                  <TierPixelIcon tier={currentRoundResult.tier} size={72} />
                </div>
              )}

              <div
                className="font-[var(--font-pixel)] text-4xl sm:text-5xl tracking-[0.12em] uppercase whitespace-nowrap"
                style={{
                  color: getTierColor(currentRoundResult.tier),
                  textShadow: `0 0 22px ${getTierColor(currentRoundResult.tier)}, 0 3px 0 #0009`,
                }}
              >
                {TIERS[currentRoundResult.tier].label}
              </div>

              {!currentRoundResult.timedOut && (
                <div className="text-xl font-bold tracking-wider text-[#e8f1ff]">
                  “{currentRoundResult.answer}”
                </div>
              )}

              <div className="text-lg text-[#e8f1ff]">
                <span style={{ color: getTierColor(currentRoundResult.tier) }}>
                  +{currentRoundResult.points} PTS
                </span>{' '}
                · sink {currentRoundResult.depthMeters}m
              </div>

              <div className="text-xs tracking-[0.14em] text-[#7d93b8]">
                {TIERS[currentRoundResult.tier].flavor}
              </div>

              {currentRoundResult.trivia && (
                <div className="text-xs text-[#e8f1ff]/90 bg-[#050a14]/75 border border-white/10 px-4 py-2.5 max-w-sm mt-1">
                  {currentRoundResult.trivia}
                </div>
              )}

              {currentRoundResult.timedOut && missStreak > 0 && (
                <div className="text-xs tracking-[0.18em] font-bold text-[#ff5d8f]">
                  {missStreak >= MAX_STRIKES
                    ? '3 MISSES IN A ROW — YOUR DIVE IS OVER'
                    : `${MAX_STRIKES - missStreak} MISS${MAX_STRIKES - missStreak === 1 ? '' : 'ES'} LEFT`}
                </div>
              )}

              <button
                type="button"
                onClick={handleNextRound}
                className="ds-next-btn mt-4"
              >
                {missStreak >= MAX_STRIKES ? 'SURFACE ▲' : 'DESCEND ▼'}
              </button>
            </div>
          </div>
        )}

        {/* ABOUT US PAGE */}
        {phase === 'about' && (
          <AboutPage
            onOpenAiSetup={() => setAiModalOpen(true)}
            onOpenTopicsBrowser={() => setTopicsBrowserOpen(true)}
            onBackHome={() => {
              setDepth(0);
              setPhase('landing');
            }}
          />
        )}

        {/* LEGAL PAGE */}
        {phase === 'legal' && (
          <LegalPage
            onOpenAbout={() => setPhase('about')}
            onBackHome={() => {
              setDepth(0);
              setPhase('landing');
            }}
          />
        )}

        {/* SUMMARY SCREEN */}
        {phase === 'summary' && (
          <SummaryScreen
            diveNumber={logbook.diveCount}
            packName={customTopic.trim() ? `Custom: ${customTopic.trim()}` : selectedPack.name}
            rounds={rounds}
            logbook={logbook}
            colorblindMode={settings.colorblindMode}
            onKeepDiving={startNewDive}
            onBackHome={() => {
              setDepth(0);
              setPhase('landing');
            }}
          />
        )}
      </OceanStage>

      {/* Modals */}
      <AiSetupModal
        isOpen={aiModalOpen}
        initialConfig={aiConfig}
        hasSavedConfig={hasSavedAi}
        onSave={handleSaveAiConfig}
        onClear={handleClearAiConfig}
        onClose={() => setAiModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        aiConfig={aiConfig}
        isAiConfigured={isAiConfigReady(aiConfig) && hasSavedAi}
        onUpdate={updateSettings}
        onOpenAiSetup={() => setAiModalOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <WardrobeModal
        isOpen={wardrobeOpen}
        selectedBuddy={settings.selectedBuddy}
        diveCount={logbook.diveCount}
        onSelect={(buddyId) => updateSettings({ selectedBuddy: buddyId })}
        onClose={() => setWardrobeOpen(false)}
      />

      <MenuModal
        isOpen={menuOpen}
        selectedPackId={selectedPack.id}
        onSelectPack={(pack) => {
          setSelectedPack(pack);
          setCustomTopic('');
          setDepth(0);
          setPhase('landing');
        }}
        onOpenTopicsBrowser={() => setTopicsBrowserOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenWardrobe={() => setWardrobeOpen(true)}
        onOpenApiKey={() => setAiModalOpen(true)}
        onOpenAbout={() => setPhase('about')}
        onOpenLegal={() => setPhase('legal')}
        onGoHome={() => {
          setDepth(0);
          setPhase('landing');
        }}
        onClose={() => setMenuOpen(false)}
      />

      <TopicsBrowserModal
        isOpen={topicsBrowserOpen}
        selectedPackId={selectedPack.id}
        customTopic={customTopic}
        onSelectPack={(pack) => {
          setSelectedPack(pack);
          setCustomTopic('');
        }}
        onApplyCustomTopic={(topic) => setCustomTopic(topic)}
        onClose={() => setTopicsBrowserOpen(false)}
      />
    </div>
  );
}

export default App;
