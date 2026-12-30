import React from 'react';
import { GameSettings } from '../types/game';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  onUpdate,
  onClose,
}) => {
  if (!isOpen) return null;

  const toggles: { key: keyof GameSettings; label: string; desc: string }[] = [
    {
      key: 'lowPowerMode',
      label: 'LOW-POWER MODE',
      desc: 'Lighter graphics and fewer background animations.',
    },
    {
      key: 'colorblindMode',
      label: 'COLORBLIND MODE',
      desc: 'Brighter text and more separated tier colors.',
    },
    {
      key: 'clearRejectedEntries',
      label: 'CLEAR REJECTED ENTRIES',
      desc: 'Empty the answer box after a failed attempt.',
    },
    {
      key: 'soundEnabled',
      label: 'SOUND EFFECTS',
      desc: 'Retro 8-bit underwater audio cues.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="pixel-panel w-full max-w-md p-6 text-[#e8f1ff]">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-[var(--font-pixel)] text-3xl tracking-widest text-[#4de3ff]">
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          {toggles.map((t) => {
            const val = Boolean(settings[t.key]);
            return (
              <div
                key={t.key}
                className="flex items-center justify-between gap-4 border-b border-white/10 pb-3"
              >
                <div>
                  <div className="text-xs font-bold tracking-wider">{t.label}</div>
                  <div className="text-[11px] text-[#7d93b8] mt-0.5">{t.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdate({ [t.key]: !val })}
                  className={`px-3 py-1 text-xs font-bold border min-w-[54px] cursor-pointer transition-colors ${
                    val
                      ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff]'
                      : 'border-white/20 text-[#7d93b8]'
                  }`}
                >
                  {val ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
