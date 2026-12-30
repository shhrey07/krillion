import React from 'react';
import { AiProviderId } from '../types/game';

export const AiProviderIcon: React.FC<{ provider: AiProviderId; size?: number }> = ({
  provider,
  size = 16,
}) => {
  switch (provider) {
    case 'local':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="5" y="2" width="6" height="2" fill="#4de3ff" />
          <rect x="3" y="4" width="2" height="8" fill="#4de3ff" />
          <rect x="11" y="4" width="2" height="8" fill="#4de3ff" />
          <rect x="5" y="12" width="6" height="2" fill="#4de3ff" />
          <rect x="5" y="5" width="6" height="6" fill="#0b1528" />
          <rect x="6" y="6" width="4" height="4" fill="#ffd166" />
        </svg>
      );
    case 'puter':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="3" y="2" width="10" height="12" fill="#4de3ff" />
          <rect x="5" y="4" width="6" height="4" fill="#050a14" />
          <rect x="6" y="5" width="4" height="2" fill="#ffd166" />
          <rect x="5" y="10" width="6" height="2" fill="#ff5d8f" />
        </svg>
      );
    case 'gemini':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="7" y="1" width="2" height="14" fill="#4de3ff" />
          <rect x="1" y="7" width="14" height="2" fill="#4de3ff" />
          <rect x="5" y="5" width="6" height="6" fill="#ff5d8f" />
          <rect x="7" y="7" width="2" height="2" fill="#e8f1ff" />
        </svg>
      );
    case 'openai':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="5" y="2" width="6" height="2" fill="currentColor" />
          <rect x="3" y="4" width="2" height="8" fill="currentColor" />
          <rect x="11" y="4" width="2" height="8" fill="currentColor" />
          <rect x="5" y="12" width="6" height="2" fill="currentColor" />
          <rect x="6" y="6" width="4" height="4" fill="#4de3ff" />
        </svg>
      );
    case 'anthropic':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="6" y="2" width="4" height="2" fill="#ff9f43" />
          <rect x="4" y="4" width="2" height="10" fill="#ff9f43" />
          <rect x="10" y="4" width="2" height="10" fill="#ff9f43" />
          <rect x="6" y="8" width="4" height="2" fill="#e8f1ff" />
        </svg>
      );
    case 'groq':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="8" y="1" width="4" height="3" fill="#ffd166" />
          <rect x="6" y="4" width="4" height="3" fill="#ffd166" />
          <rect x="4" y="7" width="8" height="2" fill="#ff5d8f" />
          <rect x="6" y="9" width="4" height="3" fill="#ffd166" />
          <rect x="4" y="12" width="4" height="3" fill="#ffd166" />
        </svg>
      );
    case 'openrouter':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="2" y="7" width="4" height="2" fill="#4de3ff" />
          <rect x="6" y="4" width="2" height="8" fill="#4de3ff" />
          <rect x="8" y="3" width="6" height="2" fill="#bfa7ff" />
          <rect x="8" y="7" width="6" height="2" fill="#e8f1ff" />
          <rect x="8" y="11" width="6" height="2" fill="#ff5d8f" />
        </svg>
      );
    case 'deepseek':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="3" y="6" width="9" height="5" fill="#4de3ff" />
          <rect x="5" y="4" width="5" height="2" fill="#4de3ff" />
          <rect x="12" y="7" width="2" height="3" fill="#4de3ff" />
          <rect x="5" y="7" width="2" height="2" fill="#050a14" />
        </svg>
      );
    case 'mistral':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="2" y="3" width="3" height="10" fill="#ffd166" />
          <rect x="5" y="5" width="2" height="3" fill="#ff9f43" />
          <rect x="7" y="7" width="2" height="3" fill="#ff5d8f" />
          <rect x="9" y="5" width="2" height="3" fill="#ff9f43" />
          <rect x="11" y="3" width="3" height="10" fill="#ffd166" />
        </svg>
      );
    case 'xai':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="2" y="2" width="3" height="3" fill="currentColor" />
          <rect x="11" y="2" width="3" height="3" fill="currentColor" />
          <rect x="5" y="5" width="6" height="6" fill="currentColor" />
          <rect x="2" y="11" width="3" height="3" fill="currentColor" />
          <rect x="11" y="11" width="3" height="3" fill="currentColor" />
        </svg>
      );
    case 'together':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" fill="#4de3ff" />
          <rect x="9" y="2" width="5" height="5" fill="#ff5d8f" />
          <rect x="5" y="9" width="6" height="5" fill="#ffd166" />
        </svg>
      );
    case 'fireworks':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="7" y="1" width="2" height="4" fill="#ff5d8f" />
          <rect x="7" y="11" width="2" height="4" fill="#ff5d8f" />
          <rect x="1" y="7" width="4" height="2" fill="#ffd166" />
          <rect x="11" y="7" width="4" height="2" fill="#ffd166" />
          <rect x="6" y="6" width="4" height="4" fill="#e8f1ff" />
        </svg>
      );
    case 'cerebras':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" fill="#bfa7ff" />
          <rect x="5" y="5" width="6" height="6" fill="#050a14" />
          <rect x="6" y="6" width="4" height="4" fill="#4de3ff" />
        </svg>
      );
    case 'ollama':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="4" y="2" width="2" height="4" fill="#e8f1ff" />
          <rect x="10" y="2" width="2" height="4" fill="#e8f1ff" />
          <rect x="4" y="5" width="8" height="8" fill="#e8f1ff" />
          <rect x="5" y="7" width="2" height="2" fill="#050a14" />
          <rect x="9" y="7" width="2" height="2" fill="#050a14" />
          <rect x="7" y="10" width="2" height="2" fill="#ff5d8f" />
        </svg>
      );
    case 'lmstudio':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" fill="#bfa7ff" />
          <rect x="3" y="5" width="10" height="7" fill="#050a14" />
          <rect x="4" y="7" width="2" height="2" fill="#4de3ff" />
          <rect x="7" y="9" width="4" height="1" fill="#e8f1ff" />
        </svg>
      );
    case 'custom':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" style={{ imageRendering: 'pixelated' }} aria-hidden="true">
          <rect x="3" y="6" width="10" height="4" fill="#4de3ff" />
          <rect x="5" y="2" width="2" height="4" fill="#e8f1ff" />
          <rect x="9" y="2" width="2" height="4" fill="#e8f1ff" />
          <rect x="7" y="10" width="2" height="4" fill="#ff5d8f" />
        </svg>
      );
  }
};
