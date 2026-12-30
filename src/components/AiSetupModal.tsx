import React, { useEffect, useState } from 'react';
import { AI_PROVIDERS } from '../constants/gameData';
import { fetchAvailableModels, loadProviderVault, validateAiConfig } from '../services/ai';
import { AiConfig, AiProviderId } from '../types/game';
import { AiProviderIcon } from './AiProviderIcons';

interface AiSetupModalProps {
  isOpen: boolean;
  initialConfig: AiConfig;
  hasSavedConfig: boolean;
  onSave: (config: AiConfig) => void;
  onClear?: () => void;
  onClose: () => void;
}

export const AiSetupModal: React.FC<AiSetupModalProps> = ({
  isOpen,
  initialConfig,
  hasSavedConfig,
  onSave,
  onClear,
  onClose,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [provider, setProvider] = useState<AiProviderId>(initialConfig.provider);
  const [apiKey, setApiKey] = useState(initialConfig.apiKey);
  const [model, setModel] = useState(initialConfig.model);
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [showCustomUrl, setShowCustomUrl] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Re-sync the wizard with the active config every time it opens, so a provider
  // chosen from the landing picker is reflected here instead of a stale selection.
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setProvider(initialConfig.provider);
    setApiKey(initialConfig.apiKey);
    setModel(initialConfig.model);
    setBaseUrl(initialConfig.baseUrl);
    setShowCustomUrl(false);
    setShowKey(false);
    setFetchedModels([]);
    setError(null);
    setSuccess(false);
  }, [isOpen, initialConfig]);

  if (!isOpen) return null;

  const vault = loadProviderVault();
  const preset = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const cloudProviders = AI_PROVIDERS.filter((p) => p.category === 'cloud');
  const localProviders = AI_PROVIDERS.filter((p) => p.category === 'local');
  const modelChips = fetchedModels.length > 0 ? fetchedModels : preset.suggestedModels;

  const handleSelectProvider = (id: AiProviderId) => {
    const nextPreset = AI_PROVIDERS.find((p) => p.id === id);
    if (!nextPreset) return;
    const savedForProvider = vault[id];
    setProvider(id);
    setApiKey(savedForProvider?.apiKey || '');
    setBaseUrl(savedForProvider?.baseUrl || nextPreset.defaultBaseUrl);
    setModel(savedForProvider?.model || nextPreset.defaultModel);
    setShowCustomUrl(false);
    setFetchedModels([]);
    setError(null);
    setSuccess(false);
    setStep(2);
  };

  const handleFetchModels = async () => {
    if (preset.requiresKey && !apiKey.trim() && step === 2) {
      setError('You can enter your API key on Step 3, or type a model name below.');
      return;
    }
    setFetchingModels(true);
    setError(null);
    try {
      const list = await fetchAvailableModels({
        provider,
        apiKey: apiKey.trim(),
        model: model.trim(),
        baseUrl: baseUrl.trim(),
      });
      if (list.length > 0) {
        setFetchedModels(list);
        if (!model.trim() || model === 'local-model' || model === 'default') {
          setModel(list[0]);
        }
      } else {
        setError('No models returned by endpoint.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch models.');
    } finally {
      setFetchingModels(false);
    }
  };

  const handleStep2Next = () => {
    if (preset.needsBaseUrl && !baseUrl.trim()) {
      setError('Please enter an API Base URL.');
      return;
    }
    if (!model.trim()) {
      setError('Please enter or select a model name.');
      return;
    }
    setError(null);
    setStep(3);
  };

  const handleTestAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preset.requiresKey && !apiKey.trim()) {
      setError(`Please enter your ${preset.name} API key.`);
      return;
    }

    const nextConfig: AiConfig = {
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
      baseUrl: baseUrl.trim(),
    };

    setTesting(true);
    setError(null);
    setSuccess(false);

    try {
      await validateAiConfig(nextConfig);
      setSuccess(true);
      onSave(nextConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to AI provider.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="pixel-panel w-full max-w-lg p-6 text-[#e8f1ff]">
        {/* Header + Step Indicator */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-[#4de3ff] uppercase">
              <span>STEP {step} OF 3</span>
              <span className="text-[#7d93b8]">·</span>
              <span className="text-[#7d93b8]">
                {step === 1
                  ? 'CHOOSE PROVIDER'
                  : step === 2
                    ? 'ENDPOINT & MODEL'
                    : 'API KEY & CONNECT'}
              </span>
            </div>
            <h2 className="font-[var(--font-pixel)] text-3xl tracking-wider text-[#ff5d8f] mt-0.5">
              {step === 1
                ? 'WHICH AI DO YOU USE?'
                : step === 2
                  ? `CONFIGURE ${preset.name.toUpperCase()}`
                  : 'CONNECT TO AI'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs border border-white/20 text-[#7d93b8] hover:text-white hover:border-white/50 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-3 gap-1.5 mb-5">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="h-1 transition-colors"
              style={{
                background: s <= step ? '#4de3ff' : 'rgba(125,147,184,0.2)',
              }}
            />
          ))}
        </div>

        {/* STEP 1: CHOOSE PROVIDER */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <div className="text-[10px] tracking-widest text-[#7d93b8] uppercase mb-1.5">
                CLOUD AI PROVIDERS
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {cloudProviders.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`px-2.5 py-2 text-[11px] border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                      provider === p.id
                        ? 'border-[#4de3ff] bg-[#4de3ff]/20 text-[#4de3ff] font-bold'
                        : 'border-white/15 bg-[#050a14]/70 text-[#e8f1ff]/85 hover:border-[#4de3ff]/60 hover:text-white'
                    }`}
                  >
                    <AiProviderIcon provider={p.id} size={15} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] tracking-widest text-[#7d93b8] uppercase mb-1.5">
                LOCALHOST &amp; CUSTOM (NO KEY NEEDED)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                {localProviders.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`px-2.5 py-2 text-[11px] border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                      provider === p.id
                        ? 'border-[#ff5d8f] bg-[#ff5d8f]/20 text-[#ff5d8f] font-bold'
                        : 'border-white/15 bg-[#050a14]/70 text-[#e8f1ff]/85 hover:border-[#ff5d8f]/60 hover:text-white'
                    }`}
                  >
                    <AiProviderIcon provider={p.id} size={15} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {hasSavedConfig && onClear ? (
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setApiKey('');
                  }}
                  className="text-xs text-[#ff5d8f] hover:underline cursor-pointer"
                >
                  Clear saved config
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs text-[#7d93b8] hover:text-white underline cursor-pointer"
                >
                  Skip for now
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 text-xs font-bold tracking-widest border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] hover:bg-[#4de3ff]/25 cursor-pointer"
              >
                NEXT →
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: URL & MODEL */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 px-3 py-2 border border-white/15 bg-[#050a14]/70">
              <AiProviderIcon provider={preset.id} size={18} />
              <span className="text-xs font-bold text-[#e8f1ff]">{preset.name}</span>
              <span className="text-[10px] text-[#7d93b8] ml-auto uppercase">
                {preset.category === 'local' ? 'LOCALHOST' : 'CLOUD'}
              </span>
            </div>

            {preset.note && (
              <div className="border border-[#4de3ff]/35 bg-[#4de3ff]/10 px-3 py-2 text-[11px] text-[#e8f1ff]/90">
                {preset.note}
              </div>
            )}

            {preset.needsBaseUrl ? (
              <div>
                <label className="block text-[11px] tracking-widest text-[#4de3ff] uppercase mb-1">
                  API Base URL
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => {
                    setBaseUrl(e.target.value);
                    setError(null);
                  }}
                  placeholder="http://localhost:11434/v1"
                  className="w-full bg-[#050a14] border border-[#4de3ff]/40 px-3 py-2.5 text-xs text-[#e8f1ff] focus:outline-none focus:border-[#4de3ff]"
                />
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setShowCustomUrl((s) => !s)}
                  className="text-[11px] text-[#7d93b8] hover:text-[#4de3ff] cursor-pointer"
                >
                  {showCustomUrl ? '▾' : '▸'} Configure Base URL (optional proxy/gateway)
                </button>
                {showCustomUrl && (
                  <input
                    type="text"
                    value={baseUrl}
                    onChange={(e) => {
                      setBaseUrl(e.target.value);
                      setError(null);
                    }}
                    className="mt-1.5 w-full bg-[#050a14] border border-white/20 px-3 py-2 text-xs text-[#e8f1ff] focus:outline-none focus:border-[#4de3ff]"
                  />
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] tracking-widest text-[#4de3ff] uppercase">
                  Model Name
                </label>
                {preset.needsBaseUrl && (
                  <button
                    type="button"
                    disabled={fetchingModels}
                    onClick={handleFetchModels}
                    className="text-[10px] tracking-wider text-[#4de3ff] hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {fetchingModels ? 'FETCHING...' : 'FETCH LOCAL MODELS'}
                  </button>
                )}
              </div>
              <input
                type="text"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setError(null);
                }}
                placeholder="Enter model ID..."
                className="w-full bg-[#050a14] border border-white/20 px-3 py-2.5 text-xs text-[#e8f1ff] focus:outline-none focus:border-[#4de3ff]"
              />
              {modelChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {modelChips.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className={`px-2 py-0.5 text-[10px] border cursor-pointer ${
                        model === m
                          ? 'border-[#4de3ff] text-[#4de3ff] bg-[#4de3ff]/15'
                          : 'border-white/15 text-[#7d93b8] hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <div className="border border-[#ff5d8f]/60 bg-[#ff5d8f]/10 px-3 py-2 text-xs text-[#ff5d8f]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
                className="px-3 py-2 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
              >
                ← BACK
              </button>
              <button
                type="button"
                onClick={handleStep2Next}
                className="px-5 py-2 text-xs font-bold tracking-widest border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] hover:bg-[#4de3ff]/25 cursor-pointer"
              >
                NEXT →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: API KEY & TEST */}
        {step === 3 && (
          <form onSubmit={handleTestAndSave} className="space-y-4">
            <div className="flex items-center justify-between px-3 py-2 border border-white/15 bg-[#050a14]/70 text-xs">
              <div className="flex items-center gap-2">
                <AiProviderIcon provider={preset.id} size={16} />
                <span className="font-bold">{preset.name}</span>
              </div>
              <span className="text-[#4de3ff] text-[11px]">{model}</span>
            </div>

            <div>
              <label className="block text-[11px] tracking-widest text-[#4de3ff] uppercase mb-1">
                API Key {!preset.requiresKey && '(Optional for Localhost)'}
              </label>
              <div className="flex gap-2">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setError(null);
                    setSuccess(false);
                  }}
                  autoFocus
                  placeholder={
                    preset.requiresKey
                      ? 'Paste your API key...'
                      : 'Leave blank for localhost...'
                  }
                  className="flex-1 bg-[#050a14] border border-[#4de3ff]/40 px-3 py-2.5 text-xs text-[#e8f1ff] placeholder-[#3d4f6e] focus:outline-none focus:border-[#4de3ff]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="px-3 py-2 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
                >
                  {showKey ? 'HIDE' : 'SHOW'}
                </button>
              </div>
              {preset.keyUrl && (
                <div className="mt-1.5 text-[11px] text-[#7d93b8]">
                  Get a {preset.name} key at{' '}
                  <a
                    href={preset.keyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#4de3ff] underline hover:text-white"
                  >
                    {preset.keyUrl.replace('https://', '')}
                  </a>
                </div>
              )}
            </div>

            {error && (
              <div className="border border-[#ff5d8f]/60 bg-[#ff5d8f]/10 px-3 py-2 text-xs text-[#ff5d8f]">
                {error}
              </div>
            )}

            {success && (
              <div className="border border-[#4de3ff]/60 bg-[#4de3ff]/10 px-3 py-2 text-xs text-[#4de3ff]">
                Connected and saved! Ready to dive.
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(2);
                }}
                className="px-3 py-2 text-xs border border-white/20 text-[#7d93b8] hover:text-white cursor-pointer"
              >
                ← BACK
              </button>
              <button
                type="submit"
                disabled={testing}
                className="px-5 py-2.5 text-xs font-bold tracking-widest uppercase border border-[#4de3ff] bg-[#4de3ff]/15 text-[#4de3ff] hover:bg-[#4de3ff]/25 disabled:opacity-50 cursor-pointer"
              >
                {testing ? 'CONNECTING...' : 'TEST & SAVE AI ▼'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
