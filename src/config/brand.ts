export const BRAND_NAME = 'FraudsWatchlist';
export const BRAND_HANDLE = '@FraudsWatchlist';
export const BRAND_BOT_HANDLE = '@fraudswatchlistbot';
export const BRAND_TAGLINE = 'Verified reports, archived proofs, Telegram alerts.';

// Attached custom FraudsWatchlist PFP (black circle, bright red border, crisp white X)
export const BRAND_PFP_URL = '/assets/aistudio/20261214_202338_8bf55687.png';

export const LINKS = {
  BOT: 'https://t.me/FraudsWatchlistBOT',
  CHANNEL: 'https://t.me/FraudsWatchlist',
  NETWORK: 'https://t.me/notexnetwork',
  PROOFS: 'https://t.me/FraudsWatchlist',
} as const;

// Empty string uses the built-in Express + SQLite backend on the same origin.
// Set VITE_API_BASE_URL=http://localhost:8000 to target the standalone FastAPI service.
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
