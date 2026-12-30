import React from 'react';
import { ALL_TOPICS, TRENDING_TOPICS } from '../constants/topics';
import { PackDefinition } from '../types/game';

interface MenuModalProps {
  isOpen: boolean;
  selectedPackId: string;
  onSelectPack: (pack: PackDefinition) => void;
  onOpenTopicsBrowser: () => void;
  onOpenSettings: () => void;
  onOpenWardrobe: () => void;
  onInstall: () => void;
  showInstall: boolean;
  onOpenAbout: () => void;
  onOpenLegal: () => void;
  onGoHome: () => void;
  onClose: () => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  isOpen,
  selectedPackId,
  onSelectPack,
  onOpenTopicsBrowser,
  onOpenSettings,
  onOpenWardrobe,
  onInstall,
  showInstall,
  onOpenAbout,
  onOpenLegal,
  onGoHome,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="pixel-panel w-full max-w-md p-6 text-[#e8f1ff]">
        <div className="flex items-center justify-between mb-4">
          <div className="krillion-title-sm">KRILLION</div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] tracking-[0.2em] text-[#7d93b8] uppercase">
            TRENDING TOPICS
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTopicsBrowser();
            }}
            className="text-[11px] text-[#4de3ff] hover:underline cursor-pointer"
          >
            BROWSE ALL ({ALL_TOPICS.length}) →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-5">
          {TRENDING_TOPICS.slice(0, 6).map((pack) => {
            const active = selectedPackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => {
                  onSelectPack(pack);
                  onClose();
                }}
                className={`p-3 border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#ff5d8f] bg-[#ff5d8f]/15'
                    : 'border-white/15 bg-[#050a14]/70 hover:border-[#4de3ff]/60'
                }`}
              >
                <div className="text-xs font-bold tracking-wider uppercase">{pack.name}</div>
                <div className="text-[10px] text-[#7d93b8] mt-1 line-clamp-2">{pack.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoHome();
            }}
            className="p-2.5 border border-white/15 text-xs tracking-wider hover:border-[#4de3ff] cursor-pointer"
          >
            SURFACE HOME
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenWardrobe();
            }}
            className="p-2.5 border border-white/15 text-xs tracking-wider hover:border-[#4de3ff] cursor-pointer"
          >
            DIVE BUDDY
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="p-2.5 border border-white/15 text-xs tracking-wider hover:border-[#4de3ff] cursor-pointer"
          >
            SETTINGS
          </button>
          {showInstall && (
            <button
              type="button"
              onClick={onInstall}
              className="p-2.5 border border-[#ffd166]/50 text-[#ffd166] text-xs tracking-wider hover:bg-[#ffd166]/15 cursor-pointer"
            >
              ADD TO HOME SCREEN
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAbout();
            }}
            className="p-2.5 border border-white/15 text-xs tracking-wider hover:border-[#4de3ff] cursor-pointer"
          >
            ABOUT US
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLegal();
            }}
            className="p-2.5 border border-white/15 text-xs tracking-wider hover:border-[#4de3ff] cursor-pointer"
          >
            LEGAL &amp; PRIVACY
          </button>
        </div>

        <div className="text-center text-[11px] text-[#7d93b8] pt-2 border-t border-white/10">
created by shhrey · one in a krillion
        </div>
      </div>
    </div>
  );
};
