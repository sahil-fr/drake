import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { Pool } from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ReportCategory = 'scams' | 'impersonation' | 'appealed';

interface ReportRow {
  id: number | string;
  report_no: string;
  category: ReportCategory;
  display_name: string;
  username: string;
  uid: string;
  amount: number;
  description: string;
  proof_link: string;
  appeal_status: string | null;
  status: string | null;
  real_name: string | null;
  real_username: string | null;
  real_uid: string | null;
  imp_name: string | null;
  imp_username: string | null;
  imp_uid: string | null;
  created_at: string;
}

interface RawPgReportRow {
  report_id: string | number;
  report_type: string | null;
  target: string | null;
  target_id: string | number | null;
  status: string | null;
  proof_link: string | null;
  timestamp: Date | string | null;
  deal_value: string | number | null;
  resolved_at?: Date | string | null;
}

const VALID_CATEGORIES = new Set<ReportCategory>(['scams', 'impersonation', 'appealed']);
const DEFAULT_PROOF_URL = 'https://t.me/FraudsWatchlist';

function getDatabaseUrl(): string {
  return (process.env.DATABASE_URL || '').trim();
}

function shouldUseSsl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
      return parsed.searchParams.get('sslmode') === 'require';
    }
    return true;
  } catch {
    return connectionString.includes('sslmode=require') || connectionString.includes('neon.tech');
  }
}

let pool: Pool | null = null;

function getPool(): Pool {
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    const err = new Error('DATABASE_URL environment variable is not configured.') as Error & {
      code?: string;
      statusCode?: number;
    };
    err.code = 'DATABASE_NOT_CONFIGURED';
    err.statusCode = 503;
    throw err;
  }
  if (!pool) {
    pool = new Pool({
      connectionString: databaseUrl,
      ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return pool;
}

function sanitizeHttpUrl(raw: unknown, fallback = DEFAULT_PROOF_URL): string {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const candidate = raw.trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return '';
  if (/^\d+$/.test(trimmed)) return '';
  const cleaned = trimmed.replace(/^@+/, '').slice(0, 64);
  return cleaned ? `@${cleaned}` : '';
}

function parseAmount(raw: unknown): number {
  if (raw == null) return 0;
  const cleaned = String(raw).replace(/[^0-9.-]/g, '');
  if (!cleaned) return 0;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function formatDateShort(raw: Date | string | null | undefined): string | null {
  if (!raw) return null;
  const date = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function deriveCategory(row: RawPgReportRow): ReportCategory {
  const status = (row.status || '').toLowerCase().trim();
  const type = (row.report_type || '').toLowerCase().trim();

  if (status === 'overturned' || type === 'appeal request') {
    return 'appealed';
  }
  if (type === 'imp report' || type.includes('imp')) {
    return 'impersonation';
  }
  return 'scams';
}

function mapPgRowToReport(row: RawPgReportRow): ReportRow {
  const idStr = String(row.report_id);
  const category = deriveCategory(row);
  const rawTarget = (row.target || '').trim();
  const rawTargetId = row.target_id != null ? String(row.target_id).trim() : '';

  const targetIsNumeric = /^\d+$/.test(rawTarget);
  const uid = rawTargetId || (targetIsNumeric ? rawTarget : '');
  const username = normalizeUsername(rawTarget);
  const displayName = username
    ? username.replace(/^@/, '')
    : uid
      ? `UID ${uid}`
      : 'Unknown User';

  const amount = parseAmount(row.deal_value);
  const status = row.status ? String(row.status).trim() : null;
  const reportType = row.report_type ? String(row.report_type).trim() : 'Report';
  const hasRealProof = Boolean(row.proof_link && row.proof_link.trim());
  const proofLink = sanitizeHttpUrl(row.proof_link, DEFAULT_PROOF_URL);
  const filedDate = formatDateShort(row.timestamp);
  const resolvedDate = formatDateShort(row.resolved_at);

  const appealStatus =
    category === 'appealed'
      ? resolvedDate
        ? 'Resolved'
        : 'Overturned'
      : null;

  const summaryParts: string[] = [reportType];
  if (status) summaryParts.push(`Status: ${status}`);
  if (amount > 0) {
    summaryParts.push(`Deal value: $${amount.toLocaleString('en-US')}`);
  }
  if (filedDate) summaryParts.push(`Filed: ${filedDate}`);
  if (category === 'appealed' && resolvedDate) {
    summaryParts.push(`Appeal resolved: ${resolvedDate}`);
  }
  if (hasRealProof) {
    summaryParts.push('Evidence archived in proof channel.');
  } else {
    summaryParts.push('No direct proof link attached to this record.');
  }

  const createdAt =
    row.timestamp instanceof Date
      ? row.timestamp.toISOString()
      : row.timestamp
        ? String(row.timestamp)
        : new Date().toISOString();

  return {
    id: idStr,
    report_no: `#${idStr}`,
    category,
    display_name: displayName,
    username,
    uid,
    amount,
    description: summaryParts.join(' · '),
    proof_link: proofLink,
    appeal_status: appealStatus,
    status,
    real_name: null,
    real_username: null,
    real_uid: null,
    imp_name: category === 'impersonation' ? displayName : null,
    imp_username: category === 'impersonation' ? username || 'N/A' : null,
    imp_uid: category === 'impersonation' ? uid || 'N/A' : null,
    created_at: createdAt,
  };
}

function categoryWhereClause(category: ReportCategory): string {
  if (category === 'scams') {
    return `(LOWER(COALESCE(r.report_type, '')) = 'user report' AND LOWER(COALESCE(r.status, '')) = 'approved')`;
  }
  if (category === 'impersonation') {
    return `(LOWER(COALESCE(r.report_type, '')) LIKE '%imp%' AND LOWER(COALESCE(r.status, '')) NOT IN ('denied', 'removed', 'overturned'))`;
  }
  // appealed
  return `(LOWER(COALESCE(r.status, '')) = 'overturned' OR LOWER(COALESCE(r.report_type, '')) = 'appeal request')`;
}

function handleDbError(res: Response, err: unknown): void {
  const e = err as { code?: string; statusCode?: number; message?: string };
  if (e?.code === 'DATABASE_NOT_CONFIGURED' || e?.statusCode === 503) {
    res.status(503).json({
      error: 'Neon PostgreSQL DATABASE_URL environment variable is not configured.',
      code: 'DATABASE_NOT_CONFIGURED',
    });
    return;
  }
  console.error('[Neon PG] Query error:', e?.message || err);
  res.status(500).json({
    error: 'Unable to query Neon PostgreSQL database. Check server logs and DATABASE_URL.',
    code: 'DATABASE_ERROR',
  });
}

function checkAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const configuredKey = process.env.ADMIN_API_KEY?.trim();
  if (!configuredKey) {
    next();
    return;
  }
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const apiKeyHeader = typeof req.headers['x-admin-key'] === 'string' ? req.headers['x-admin-key'].trim() : '';

  if (bearer === configuredKey || apiKeyHeader === configuredKey) {
    next();
    return;
  }
  res.status(401).json({ error: 'Unauthorized: invalid or missing admin API key.' });
}

function parseAddReportCommand(commandText: string): {
  category: ReportCategory;
  target: string;
  targetId: string | null;
  amount: number;
  proofLink: string;
} {
  const stripped = commandText.trim().replace(/^\/addreport(?:@\w+)?\s*/i, '');
  const parts = stripped.split('|').map((part) => part.trim()).filter(Boolean);

  if (parts.length < 4) {
    throw new Error(
      'Invalid format. Use: /addreport @username | uid | amount | proof_link | description [| category=scams|impersonation|appealed]'
    );
  }

  const [rawUser, rawUid, rawAmount, rawProof, ...rest] = parts;
  let category: ReportCategory = 'scams';
  for (const extra of rest) {
    const eqIdx = extra.indexOf('=');
    if (eqIdx === -1) continue;
    const key = extra.slice(0, eqIdx).trim().toLowerCase();
    const val = extra.slice(eqIdx + 1).trim().toLowerCase();
    if (key === 'category' && VALID_CATEGORIES.has(val as ReportCategory)) {
      category = val as ReportCategory;
    }
  }

  const target = normalizeUsername(rawUser) || sanitizeText(rawUid, 40);
  const targetId = /^\d+$/.test(rawUid.trim()) ? rawUid.trim() : null;
  const amount = parseAmount(rawAmount);
  const proofLink = sanitizeHttpUrl(rawProof, DEFAULT_PROOF_URL);

  if (!target) {
    throw new Error('Username or Telegram UID is required.');
  }

  return { category, target, targetId, amount, proofLink };
}

async function startServer(): Promise<void> {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Key');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Read-only health check
  app.get('/api/health', async (_req: Request, res: Response) => {
    if (!getDatabaseUrl()) {
      res.status(503).json({
        status: 'unconfigured',
        engine: 'postgresql',
        code: 'DATABASE_NOT_CONFIGURED',
        message: 'Set DATABASE_URL to connect to your Neon PostgreSQL database.',
      });
      return;
    }

    try {
      const countRes = await getPool().query<{ total: string }>(
        'SELECT COUNT(*)::text AS total FROM reports'
      );
      res.json({
        status: 'ok',
        engine: 'postgresql',
        table: 'reports',
        reports_count: parseInt(countRes.rows[0]?.total || '0', 10) || 0,
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // Read-only schema summary endpoint (no credentials or private reporter IDs exposed)
  app.get('/api/schema', async (_req: Request, res: Response) => {
    try {
      const colRes = await getPool().query<{ table_name: string; column_name: string }>(`
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        INNER JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
        WHERE c.table_schema = current_schema() AND t.table_type = 'BASE TABLE'
        ORDER BY c.table_name, c.ordinal_position
      `);
      const tables: Record<string, string[]> = {};
      for (const r of colRes.rows) {
        if (!tables[r.table_name]) tables[r.table_name] = [];
        tables[r.table_name].push(r.column_name);
      }
      res.json({
        primary_table: 'reports',
        tables,
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // GET /api/reports?category=scams&q=&page=1&limit=6
  // Fetches directly from Neon PostgreSQL reports + resolved_appeals (never exposes reporter_id)
  app.get('/api/reports', async (req: Request, res: Response) => {
    try {
      const rawCategory =
        typeof req.query.category === 'string' ? req.query.category.toLowerCase().trim() : 'scams';
      const category: ReportCategory = VALID_CATEGORIES.has(rawCategory as ReportCategory)
        ? (rawCategory as ReportCategory)
        : 'scams';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '6'), 10) || 6));
      const offset = (page - 1) * limit;

      const conditions: string[] = [categoryWhereClause(category)];
      const params: unknown[] = [];

      if (q) {
        const bare = q.replace(/^@+/, '').replace(/^#+/, '');
        params.push(`%${q}%`, `%${bare}%`);
        conditions.push(
          `(COALESCE(r.target, '') ILIKE $1 OR COALESCE(r.target, '') ILIKE $2 OR COALESCE(r.target_id::text, '') ILIKE $2 OR r.report_id::text ILIKE $2)`
        );
      }

      const whereSql = `WHERE ${conditions.join(' AND ')}`;
      const pgPool = getPool();

      const countRes = await pgPool.query<{ total: string }>(
        `SELECT COUNT(*)::text AS total FROM reports r ${whereSql}`,
        params
      );
      const total = parseInt(countRes.rows[0]?.total || '0', 10) || 0;
      const totalPages = Math.max(1, Math.ceil(total / limit));

      const limitIdx = params.length + 1;
      const offsetIdx = params.length + 2;

      const dataRes = await pgPool.query<RawPgReportRow>(
        `
          SELECT
            r.report_id,
            r.report_type,
            r.target,
            r.target_id,
            r.status,
            r.proof_link,
            r.timestamp,
            r.deal_value,
            ra.resolved_at
          FROM reports r
          LEFT JOIN (
            SELECT user_id::text AS user_id, MAX(resolved_at) AS resolved_at
            FROM resolved_appeals
            GROUP BY user_id::text
          ) ra
            ON r.target_id IS NOT NULL AND ra.user_id = r.target_id::text
          ${whereSql}
          ORDER BY r.timestamp DESC NULLS LAST, r.report_id DESC
          LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `,
        [...params, limit, offset]
      );

      res.json({
        items: dataRes.rows.map(mapPgRowToReport),
        total,
        page,
        limit,
        total_pages: totalPages,
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // GET /api/reports/:id
  app.get('/api/reports/:id', async (req: Request, res: Response) => {
    try {
      const idParam = String(req.params.id).trim();
      const result = await getPool().query<RawPgReportRow>(
        `
          SELECT
            r.report_id,
            r.report_type,
            r.target,
            r.target_id,
            r.status,
            r.proof_link,
            r.timestamp,
            r.deal_value,
            ra.resolved_at
          FROM reports r
          LEFT JOIN (
            SELECT user_id::text AS user_id, MAX(resolved_at) AS resolved_at
            FROM resolved_appeals
            GROUP BY user_id::text
          ) ra
            ON r.target_id IS NOT NULL AND ra.user_id = r.target_id::text
          WHERE r.report_id::text = $1
          LIMIT 1
        `,
        [idParam]
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json(mapPgRowToReport(result.rows[0]));
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // POST /api/reports (writes into real Neon PostgreSQL reports columns)
  app.post('/api/reports', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const rawCat = typeof body.category === 'string' ? body.category.toLowerCase().trim() : 'scams';
      const category: ReportCategory = VALID_CATEGORIES.has(rawCat as ReportCategory)
        ? (rawCat as ReportCategory)
        : 'scams';

      const displayName = sanitizeText(body.display_name, 120);
      const username = normalizeUsername(body.username);
      const uid = sanitizeText(body.uid, 40);
      const amount = parseAmount(body.amount);
      const proofLink = sanitizeHttpUrl(body.proof_link, DEFAULT_PROOF_URL);

      const target = username || displayName || uid;
      if (!target) {
        res.status(400).json({ error: 'Display name, username, or UID is required.' });
        return;
      }
      if (!uid) {
        res.status(400).json({ error: 'Telegram UID is required.' });
        return;
      }

      const reportType =
        category === 'impersonation'
          ? 'Imp Report'
          : category === 'appealed'
            ? 'Appeal Request'
            : 'User Report';
      const status =
        category === 'appealed' ? 'Overturned' : category === 'impersonation' ? 'Pending review' : 'Approved';
      const targetIdNum = /^\d+$/.test(uid) ? uid : null;

      const inserted = await getPool().query<RawPgReportRow>(
        `
          INSERT INTO reports (report_type, target, target_id, status, proof_link, timestamp, deal_value)
          VALUES ($1, $2, $3, $4, $5, NOW(), $6)
          RETURNING report_id, report_type, target, target_id, status, proof_link, timestamp, deal_value
        `,
        [reportType, target, targetIdNum, status, proofLink, String(amount)]
      );

      res.status(201).json(mapPgRowToReport(inserted.rows[0]));
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // POST /api/bot/command
  app.post('/api/bot/command', checkAdminAuth, async (req: Request, res: Response) => {
    const command = typeof req.body?.command === 'string' ? req.body.command : '';
    if (!command.trim()) {
      res.status(400).json({ error: 'Command text is required.' });
      return;
    }

    try {
      const parsed = parseAddReportCommand(command);
      const reportType =
        parsed.category === 'impersonation'
          ? 'Imp Report'
          : parsed.category === 'appealed'
            ? 'Appeal Request'
            : 'User Report';
      const status =
        parsed.category === 'appealed'
          ? 'Overturned'
          : parsed.category === 'impersonation'
            ? 'Pending review'
            : 'Approved';

      const inserted = await getPool().query<RawPgReportRow>(
        `
          INSERT INTO reports (report_type, target, target_id, status, proof_link, timestamp, deal_value)
          VALUES ($1, $2, $3, $4, $5, NOW(), $6)
          RETURNING report_id, report_type, target, target_id, status, proof_link, timestamp, deal_value
        `,
        [reportType, parsed.target, parsed.targetId, status, parsed.proofLink, String(parsed.amount)]
      );

      const created = mapPgRowToReport(inserted.rows[0]);
      res.status(201).json({
        ok: true,
        message: `Saved ${created.report_no} (${created.category}) for ${created.username || created.display_name}.`,
        report: created,
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'DATABASE_NOT_CONFIGURED') {
        handleDbError(res, err);
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to parse command.' });
    }
  });

  // PATCH /api/reports/:id/status
  app.patch('/api/reports/:id/status', checkAdminAuth, async (req: Request, res: Response) => {
    try {
      const rawCategory =
        typeof req.body?.category === 'string' ? req.body.category.toLowerCase().trim() : '';
      if (!VALID_CATEGORIES.has(rawCategory as ReportCategory)) {
        res.status(400).json({ error: 'Category must be one of: scams, impersonation, appealed.' });
        return;
      }

      const nextStatus = rawCategory === 'appealed' ? 'Overturned' : 'Approved';
      const updatedRes = await getPool().query<RawPgReportRow>(
        `
          UPDATE reports
          SET status = $1
          WHERE report_id::text = $2
          RETURNING report_id, report_type, target, target_id, status, proof_link, timestamp, deal_value
        `,
        [nextStatus, String(req.params.id).trim()]
      );

      if (updatedRes.rows.length === 0) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }

      res.json(mapPgRowToReport(updatedRes.rows[0]));
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // DELETE /api/reports/:id
  app.delete('/api/reports/:id', checkAdminAuth, async (req: Request, res: Response) => {
    try {
      const delRes = await getPool().query('DELETE FROM reports WHERE report_id::text = $1', [
        String(req.params.id).trim(),
      ]);
      if (delRes.rowCount === 0) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json({ deleted: true, id: String(req.params.id).trim() });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // GET /api/stats — live aggregate counts and sums straight from Neon PostgreSQL
  app.get('/api/stats', async (_req: Request, res: Response) => {
    try {
      const statsRes = await getPool().query<{
        total_reports: string;
        scams_count: string;
        imp_count: string;
        appealed_count: string;
        approved_amount: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_reports,
          COUNT(*) FILTER (
            WHERE LOWER(COALESCE(report_type, '')) = 'user report'
              AND LOWER(COALESCE(status, '')) = 'approved'
          )::text AS scams_count,
          COUNT(*) FILTER (
            WHERE LOWER(COALESCE(report_type, '')) LIKE '%imp%'
              AND LOWER(COALESCE(status, '')) NOT IN ('denied', 'removed', 'overturned')
          )::text AS imp_count,
          COUNT(*) FILTER (
            WHERE LOWER(COALESCE(status, '')) = 'overturned'
              OR LOWER(COALESCE(report_type, '')) = 'appeal request'
          )::text AS appealed_count,
          COALESCE(SUM(
            CASE
              WHEN LOWER(COALESCE(report_type, '')) = 'user report'
                AND LOWER(COALESCE(status, '')) = 'approved'
                AND REGEXP_REPLACE(COALESCE(deal_value::text, ''), '[^0-9.]', '', 'g') ~ '^[0-9]+(\\.[0-9]+)?$'
              THEN REGEXP_REPLACE(COALESCE(deal_value::text, ''), '[^0-9.]', '', 'g')::numeric
              ELSE 0
            END
          ), 0)::text AS approved_amount
        FROM reports
      `);

      const row = statsRes.rows[0];
      const totalReports = parseInt(row?.total_reports || '0', 10) || 0;
      const scamsCount = parseInt(row?.scams_count || '0', 10) || 0;
      const impCount = parseInt(row?.imp_count || '0', 10) || 0;
      const appealedCount = parseInt(row?.appealed_count || '0', 10) || 0;
      const lostAmount = Math.round((parseFloat(row?.approved_amount || '0') || 0) * 100) / 100;

      res.json({
        by_category: {
          scams: scamsCount,
          impersonation: impCount,
          appealed: appealedCount,
        },
        live_total_reports: totalReports,
        live_total_amount: lostAmount,
        verified_reports: scamsCount,
        total_scam_reports: totalReports,
        lost_to_scams: lostAmount,
        average_handling_time: '24 Hours',
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // Mount Vite middleware in dev, or serve dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const configured = Boolean(getDatabaseUrl());
    console.log(
      `FraudsWatchlist server running on http://0.0.0.0:${PORT} (Neon PG: ${
        configured ? 'DATABASE_URL configured' : 'DATABASE_URL not set'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start FraudsWatchlist server:', err);
  process.exit(1);
});
