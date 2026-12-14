import { API_BASE_URL, LINKS } from '../config/brand';
import { SEED_REPORTS } from '../data/seed';
import type {
  CreateReportInput,
  PaginatedReportsResponse,
  PlatformStats,
  Report,
  ReportCategory,
} from '../types';

export interface ReportsQuery {
  category: ReportCategory;
  q: string;
  page: number;
  limit: number;
}

export interface ApiResult<T> {
  data: T;
  offlineFallback: boolean;
}

const VALID_CATEGORIES = new Set<ReportCategory>(['scams', 'impersonation', 'appealed']);

// Baselines matching the historical FraudsWatchlist totals prior to the active list
const BASELINE_VERIFIED_REPORTS = 5386;
const BASELINE_TOTAL_SCAM_REPORTS = 19134;
const BASELINE_LOST_TO_SCAMS = 2875769;

export function filterReportsLocally(
  sourceReports: Report[],
  query: ReportsQuery
): PaginatedReportsResponse {
  const qLower = query.q.trim().toLowerCase();
  const qBare = qLower.replace(/^@/, '');

  const filtered = sourceReports.filter((item) => {
    if (item.category !== query.category) return false;
    if (!qLower) return true;
    return (
      item.uid.toLowerCase().includes(qBare) ||
      item.username.toLowerCase().includes(qLower) ||
      item.display_name.toLowerCase().includes(qLower) ||
      item.description.toLowerCase().includes(qLower) ||
      item.report_no.toLowerCase().includes(qLower) ||
      (item.real_username || '').toLowerCase().includes(qLower) ||
      (item.real_uid || '').toLowerCase().includes(qBare) ||
      (item.imp_username || '').toLowerCase().includes(qLower) ||
      (item.imp_uid || '').toLowerCase().includes(qBare)
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const safePage = Math.min(Math.max(1, query.page), totalPages);
  const start = (safePage - 1) * query.limit;

  return {
    items: filtered.slice(start, start + query.limit),
    total,
    page: safePage,
    limit: query.limit,
    total_pages: totalPages,
  };
}

export function computeStatsFromReports(sourceReports: Report[]): PlatformStats {
  const byCategory: Record<ReportCategory, number> = {
    scams: 0,
    impersonation: 0,
    appealed: 0,
  };
  let liveAmount = 0;

  for (const r of sourceReports) {
    if (VALID_CATEGORIES.has(r.category)) {
      byCategory[r.category] += 1;
    }
    const amt = Number(r.amount);
    if (Number.isFinite(amt) && amt > 0) {
      liveAmount += amt;
    }
  }

  return {
    by_category: byCategory,
    live_total_reports: sourceReports.length,
    live_total_amount: Math.round(liveAmount * 100) / 100,
    verified_reports: BASELINE_VERIFIED_REPORTS + sourceReports.length,
    total_scam_reports: BASELINE_TOTAL_SCAM_REPORTS + sourceReports.length,
    lost_to_scams: Math.round(BASELINE_LOST_TO_SCAMS + liveAmount),
    average_handling_time: '24 Hours',
  };
}

function buildLocalReport(input: CreateReportInput, existingReports: Report[]): Report {
  const maxId = existingReports.reduce((max, r) => Math.max(max, r.id), 0);
  const nextId = maxId + 1;
  const rawUser = input.username.trim().replace(/\s+/g, '');
  const username =
    !rawUser || rawUser.toUpperCase() === 'N/A'
      ? ''
      : `@${rawUser.replace(/^@+/, '')}`;
  const amount = Math.max(0, Number.isFinite(Number(input.amount)) ? Number(input.amount) : 0);

  return {
    id: nextId,
    report_no: `#${34195 + nextId}`,
    category: input.category,
    display_name: input.display_name.trim() || username.replace(/^@/, '') || 'Unknown User',
    username,
    uid: input.uid.trim(),
    amount: Math.round(amount * 100) / 100,
    description: input.description.trim(),
    proof_link: input.proof_link.trim() || LINKS.CHANNEL,
    real_name: input.category === 'impersonation' ? input.real_name || input.display_name : null,
    real_username: input.category === 'impersonation' ? input.real_username || 'N/A' : null,
    real_uid: input.category === 'impersonation' ? input.real_uid || 'N/A' : null,
    imp_name: input.category === 'impersonation' ? input.imp_name || input.display_name : null,
    imp_username: input.category === 'impersonation' ? input.imp_username || username || 'N/A' : null,
    imp_uid: input.category === 'impersonation' ? input.imp_uid || input.uid : null,
    created_at: new Date().toISOString(),
  };
}

function parseBotCommandLocally(commandText: string): CreateReportInput {
  const stripped = commandText.trim().replace(/^\/addreport(?:@\w+)?\s*/i, '');
  const parts = stripped.split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 5) {
    throw new Error(
      'Invalid format. Use: /addreport @username | uid | amount | proof_link | description'
    );
  }
  const [rawUser, rawUid, rawAmount, rawProof, rawDesc, ...extras] = parts;
  let category: ReportCategory = 'scams';
  let displayName = rawUser.replace(/^@/, '') || 'Unknown User';
  let realName: string | undefined;
  let realUsername: string | undefined;
  let realUid: string | undefined;

  for (const extra of extras) {
    const eqIdx = extra.indexOf('=');
    if (eqIdx === -1) continue;
    const key = extra.slice(0, eqIdx).trim().toLowerCase();
    const val = extra.slice(eqIdx + 1).trim();
    if (key === 'category' && VALID_CATEGORIES.has(val as ReportCategory)) {
      category = val as ReportCategory;
    } else if (key === 'name' && val) {
      displayName = val;
    } else if (key === 'real_name' && val) {
      realName = val;
    } else if (key === 'real_username' && val) {
      realUsername = val;
    } else if (key === 'real_uid' && val) {
      realUid = val;
    }
  }

  return {
    category,
    display_name: displayName,
    username: rawUser,
    uid: rawUid,
    amount: Math.max(0, Number(rawAmount.replace(/[^0-9.-]/g, '')) || 0),
    proof_link: rawProof,
    description: rawDesc,
    real_name: realName,
    real_username: realUsername,
    real_uid: realUid,
  };
}

export async function fetchReports(
  query: ReportsQuery,
  fallbackReports: Report[] = SEED_REPORTS
): Promise<ApiResult<PaginatedReportsResponse>> {
  const params = new URLSearchParams({
    category: query.category,
    q: query.q,
    page: String(query.page),
    limit: String(query.limit),
  });

  try {
    const res = await fetch(`${API_BASE_URL}/api/reports?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as PaginatedReportsResponse;
    return { data, offlineFallback: false };
  } catch {
    return { data: filterReportsLocally(fallbackReports, query), offlineFallback: true };
  }
}

export async function fetchStats(
  fallbackReports: Report[] = SEED_REPORTS
): Promise<ApiResult<PlatformStats>> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/stats`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as PlatformStats;
    return { data, offlineFallback: false };
  } catch {
    return { data: computeStatsFromReports(fallbackReports), offlineFallback: true };
  }
}

export async function createReport(
  payload: CreateReportInput,
  fallbackReports: Report[] = SEED_REPORTS
): Promise<{ report: Report; offlineFallback: boolean }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to create report.');
    }
    return { report: data as Report, offlineFallback: false };
  } catch (err) {
    // Only fall back to local state on network/unreachable backend errors, not 400 validation errors
    if (err instanceof TypeError || (err instanceof Error && /Failed to fetch|NetworkError/i.test(err.message))) {
      return {
        report: buildLocalReport(payload, fallbackReports),
        offlineFallback: true,
      };
    }
    throw err;
  }
}

export async function runBotAddReportCommand(
  command: string,
  fallbackReports: Report[] = SEED_REPORTS
): Promise<{ ok: boolean; message: string; report: Report; offlineFallback: boolean }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/bot/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ command }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to process bot command.');
    }
    return {
      ...(data as { ok: boolean; message: string; report: Report }),
      offlineFallback: false,
    };
  } catch (err) {
    if (err instanceof TypeError || (err instanceof Error && /Failed to fetch|NetworkError/i.test(err.message))) {
      const parsed = parseBotCommandLocally(command);
      const localReport = buildLocalReport(parsed, fallbackReports);
      return {
        ok: true,
        message: `Saved ${localReport.report_no} locally (offline mode).`,
        report: localReport,
        offlineFallback: true,
      };
    }
    throw err;
  }
}

export async function updateReportStatus(
  id: number,
  category: ReportCategory,
  fallbackReports: Report[] = SEED_REPORTS
): Promise<{ report: Report; offlineFallback: boolean }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/reports/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ category }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to update report status.');
    }
    return { report: data as Report, offlineFallback: false };
  } catch (err) {
    if (err instanceof TypeError || (err instanceof Error && /Failed to fetch|NetworkError/i.test(err.message))) {
      const existing = fallbackReports.find((r) => r.id === id);
      if (!existing) throw new Error('Report not found.');
      return {
        report: { ...existing, category },
        offlineFallback: true,
      };
    }
    throw err;
  }
}
