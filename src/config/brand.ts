export const BRAND_NAME = 'FraudsWatchlist';
export const BRAND_HANDLE = '@FraudsWatchlist';
export const BRAND_BOT_HANDLE = '@fraudswatchlistbot';
export const BRAND_TAGLINE = 'Verified reports, archived proofs, Telegram alerts.';

// Attached custom FraudsWatchlist PFP (black circle, bright red border, crisp white X)
export const BRAND_PFP_URL = '/assets/aistudio/20261214_202338_8bf55687.png';

export const LINKS = {
  BOT: 'https://t.me/fraudswatchlistbot',
  CHANNEL: 'https://t.me/fraudswatchlist',
  NETWORK: 'https://t.me/notexnetwork/29',
  PROOFS: 'https://t.me/fraudswatchlist',
} as const;

// Empty string uses the built-in Express + Neon PostgreSQL backend on the same origin.
// Loopback values (e.g. http://127.0.0.1:8000) are ignored so hosted previews and
// Telegram Mini Apps always hit the active same-origin /api/* backend.
function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    if (host === '127.0.0.1' || host === 'localhost' || host === '0.0.0.0' || host === '[::1]') {
      return '';
    }
    return raw;
  } catch {
    return '';
  }
}

export const API_BASE_URL = resolveApiBaseUrl();
