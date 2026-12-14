interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  close: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  viewportStableHeight?: number;
  colorScheme?: 'light' | 'dark';
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
    };
  };
  BackButton?: {
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') return null;
  const tg = window.Telegram?.WebApp;
  // Detect actual Telegram host environment (Telegram injects initData or platform)
  if (!tg) return null;
  return tg;
}

export function isInsideTelegram(): boolean {
  if (typeof window === 'undefined') return false;
  const tg = window.Telegram?.WebApp as (TelegramWebApp & { initData?: string; platform?: string }) | undefined;
  return Boolean(tg && (tg.initData || (tg.platform && tg.platform !== 'unknown')));
}

export function initTelegramWebApp(): () => void {
  const tg = getTelegramWebApp();
  if (!tg) return () => {};

  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#09090B');
    tg.setBackgroundColor?.('#09090B');
  } catch {
    // Gracefully ignore in browser preview
  }

  const syncViewport = () => {
    if (tg.viewportStableHeight) {
      document.documentElement.style.setProperty(
        '--tg-viewport-stable-height',
        `${tg.viewportStableHeight}px`
      );
    }
  };

  syncViewport();
  tg.onEvent?.('viewportChanged', syncViewport);

  return () => {
    tg.offEvent?.('viewportChanged', syncViewport);
  };
}

export function triggerHaptic(type: 'light' | 'medium' | 'success' = 'light'): void {
  const tg = getTelegramWebApp();
  if (!tg?.HapticFeedback) return;
  try {
    if (type === 'success') {
      tg.HapticFeedback.notificationOccurred('success');
    } else {
      tg.HapticFeedback.impactOccurred(type);
    }
  } catch {
    // Ignore outside Telegram
  }
}

export function sanitizeExternalUrl(url: string, fallback = 'https://t.me/FraudsWatchlist'): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function openExternalUrl(rawUrl: string): void {
  const safeUrl = sanitizeExternalUrl(rawUrl);
  const tg = getTelegramWebApp();

  if (isInsideTelegram() && tg) {
    try {
      if (safeUrl.startsWith('https://t.me/') && tg.openTelegramLink) {
        tg.openTelegramLink(safeUrl);
        return;
      }
      if (tg.openLink) {
        tg.openLink(safeUrl);
        return;
      }
    } catch {
      // Fall through to browser navigation
    }
  }

  const anchor = document.createElement('a');
  anchor.href = safeUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
