import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const mq = window.matchMedia;
  return Boolean(
    nav.standalone === true ||
      mq?.('(display-mode: standalone)').matches ||
      mq?.('(display-mode: fullscreen)').matches ||
      mq?.('(display-mode: minimal-ui)').matches
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  // iPadOS 13+ reports itself as a Mac; touch points give it away.
  const nav = window.navigator as Navigator & { maxTouchPoints?: number };
  return /macintosh/i.test(ua) && (nav.maxTouchPoints ?? 0) > 1;
}

export interface PwaInstall {
  /** Already running installed (standalone) — hide install prompts. */
  installed: boolean;
  /** A native install prompt is ready to fire (Android / Chrome / Edge / desktop). */
  canPrompt: boolean;
  /** iPhone / iPad / iPadOS: no native prompt, must use Share → Add to Home Screen. */
  isIos: boolean;
  /** Fire the native prompt, or 'unavailable' when the browser has none. */
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function usePwaInstall(): PwaInstall {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandalone());

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferred) return 'unavailable';
    await deferred.prompt();
    const choice = await deferred.userChoice;
    setDeferred(null);
    return choice.outcome;
  }, [deferred]);

  return {
    installed,
    canPrompt: deferred !== null,
    isIos: detectIos(),
    triggerInstall,
  };
}
