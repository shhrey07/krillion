import React from 'react';

interface InstallModalProps {
  isOpen: boolean;
  isIos: boolean;
  onClose: () => void;
}

export const InstallModal: React.FC<InstallModalProps> = ({ isOpen, isIos, onClose }) => {
  if (!isOpen) return null;

  const steps = isIos
    ? [
        'Tap the Share button in Safari\u2019s toolbar.',
        'Scroll down and tap \u201cAdd to Home Screen\u201d.',
        'Tap \u201cAdd\u201d \u2014 Krillion lands on your home screen.',
      ]
    : [
        'Open your browser menu (\u22ee or \u22ef, top-right).',
        'Choose \u201cInstall app\u201d or \u201cAdd to Home screen\u201d.',
        'Confirm \u2014 Krillion opens full-screen like a native app.',
      ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="pixel-panel w-full max-w-md p-6 text-[#e8f1ff]">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-[var(--font-pixel)] text-2xl tracking-widest text-[#4de3ff]">
            ADD TO HOME SCREEN
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
        <p className="text-[11px] text-[#7d93b8] mb-4">
          Install Krillion for a full-screen, app-like dive — works on iPhone, iPad, Android,
          Windows and Mac.
        </p>

        <ol className="space-y-3">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-3 border-b border-white/10 pb-3 last:border-0">
              <span className="shrink-0 w-6 h-6 flex items-center justify-center border border-[#4de3ff]/60 text-[#4de3ff] text-xs font-bold">
                {i + 1}
              </span>
              <span className="text-xs text-[#e8f1ff]/90 leading-relaxed pt-0.5">{step}</span>
            </li>
          ))}
        </ol>

        {!isIos && (
          <p className="text-[11px] text-[#7d93b8] mt-3">
            Tip: on desktop Chrome or Edge you can also click the install icon in the address bar.
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 text-xs font-bold tracking-widest border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] hover:bg-[#4de3ff]/25 cursor-pointer"
        >
          GOT IT
        </button>
      </div>
    </div>
  );
};
