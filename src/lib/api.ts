import { API_BASE_URL } from '../config/brand';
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

export class ApiError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function parseErrorResponse(res: Response, fallbackMessage: string): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error?: string; detail?: string; code?: string };
    const message =
      typeof body?.error === 'string'
        ? body.error
        : typeof body?.detail === 'string'
          ? body.detail
          : fallbackMessage;
    return new ApiError(message, body?.code, res.status);
  } catch {
    return new ApiError(fallbackMessage, undefined, res.status);
  }
}

export async function fetchReports(query: ReportsQuery): Promise<PaginatedReportsResponse> {
  const params = new URLSearchParams({
    category: query.category,
    q: query.q,
    page: String(query.page),
    limit: String(query.limit),
  });

  const res = await fetch(`${API_BASE_URL}/api/reports?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to load reports from database.');
  }

  return (await res.json()) as PaginatedReportsResponse;
}

export async function fetchStats(): Promise<PlatformStats> {
  const res = await fetch(`${API_BASE_URL}/api/stats`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to load platform statistics from database.');
  }

  return (await res.json()) as PlatformStats;
}

export async function createReport(payload: CreateReportInput): Promise<Report> {
  const res = await fetch(`${API_BASE_URL}/api/reports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to save report to database.');
  }

  return (await res.json()) as Report;
}

export async function runBotAddReportCommand(
  command: string
): Promise<{ ok: boolean; message: string; report: Report }> {
  const res = await fetch(`${API_BASE_URL}/api/bot/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ command }),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to process bot command.');
  }

  return (await res.json()) as { ok: boolean; message: string; report: Report };
}

export async function updateReportStatus(
  id: number | string,
  category: ReportCategory
): Promise<Report> {
  const res = await fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(String(id))}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ category }),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res, 'Failed to update report status.');
  }

  return (await res.json()) as Report;
}
