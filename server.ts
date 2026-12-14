import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ReportCategory = 'scams' | 'impersonation' | 'appealed';

interface ReportRow {
  id: number;
  report_no: string;
  category: ReportCategory;
  display_name: string;
  username: string;
  uid: string;
  amount: number;
  description: string;
  proof_link: string;
  real_name: string | null;
  real_username: string | null;
  real_uid: string | null;
  imp_name: string | null;
  imp_username: string | null;
  imp_uid: string | null;
  created_at: string;
}

const VALID_CATEGORIES = new Set<ReportCategory>(['scams', 'impersonation', 'appealed']);
const DEFAULT_PROOF_URL = 'https://t.me/FraudsWatchlist';

// Resolve SQLite path safely inside project root
function resolveDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH?.trim();
  const baseDir = path.resolve(__dirname);
  const target = configured ? path.resolve(baseDir, configured) : path.resolve(baseDir, 'data', 'fraudswatchlist.db');
  if (!target.startsWith(baseDir + path.sep)) {
    return path.resolve(baseDir, 'data', 'fraudswatchlist.db');
  }
  return target;
}

const dbPath = resolveDbPath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_no TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('scams', 'impersonation', 'appealed')),
    display_name TEXT NOT NULL,
    username TEXT NOT NULL DEFAULT '',
    uid TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    description TEXT NOT NULL,
    proof_link TEXT NOT NULL DEFAULT 'https://t.me/FraudsWatchlist',
    real_name TEXT,
    real_username TEXT,
    real_uid TEXT,
    imp_name TEXT,
    imp_username TEXT,
    imp_uid TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_reports_category ON reports(category);
  CREATE INDEX IF NOT EXISTS idx_reports_uid ON reports(uid);
  CREATE INDEX IF NOT EXISTS idx_reports_username ON reports(username);
`);

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return '';
  const cleaned = trimmed.replace(/^@+/, '').slice(0, 64);
  return cleaned ? `@${cleaned}` : '';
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

function parseAmount(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw ?? '0').replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function nextReportNumber(): string {
  const row = db.prepare('SELECT MAX(id) as maxId FROM reports').get() as { maxId: number | null } | undefined;
  const base = 34190 + (row?.maxId ?? 0) + 1;
  return `#${base}`;
}

function seedInitialReports(): void {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM reports').get() as { count: number };
  if (countRow.count > 0) return;

  const seedRows: Omit<ReportRow, 'id' | 'created_at'>[] = [
    // Scams (8 entries for pagination)
    {
      report_no: '#34195',
      category: 'scams',
      display_name: 'x f v o z',
      username: '@xfvoz',
      uid: '8818089459',
      amount: 0,
      description:
        'SCAMMER: ex-@mus1cfy (reported before) changed name & pfp. Offered same item via 2 accounts; 1st went offline as 2nd texted. Vouches show old name, likely bought. Chat wiped. Do not deal.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34194',
      category: 'scams',
      display_name: 'Zefew | IG Unbans',
      username: '@opposing',
      uid: '6254198258',
      amount: 0,
      description:
        'Tried using a fake @will middleman in a private group chat to intercept a social media handle transfer. Refused verified escrow through FraudsWatchlist trusted middlemen and deleted chat history when confronted.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34193',
      category: 'scams',
      display_name: '$',
      username: '@scawwycomboss',
      uid: '8747938526',
      amount: 280,
      description:
        'I sent the payment for an account he had listed after verifying screenshots. Immediately after LTC confirmation cleared, he stalled delivery for 6 hours, blocked my main account, and cleared the conversation.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34192',
      category: 'scams',
      display_name: 'Kairo Drops',
      username: '@kairodrops',
      uid: '7492018841',
      amount: 640,
      description:
        'Collected $640 USDT upfront for a verified YouTube channel transfer. Delivered invalid login credentials and stopped responding after receiving funds. Blockchain transaction hash archived in proof channel.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34191',
      category: 'scams',
      display_name: 'Vexy Services',
      username: '@vexysrv',
      uid: '5910284736',
      amount: 175,
      description:
        'Sold recycled Nitro & Telegram Premium bulk links that were chargebacked within 48 hours. Ignored replacement policy and banned buyers from his vouch channel.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34190',
      category: 'scams',
      display_name: 'Riven OTC',
      username: '@rivenotc',
      uid: '6104927712',
      amount: 1250,
      description:
        'Exit-scammed an OTC crypto-to-fiat trade worth $1,250. Sent an edited bank wire receipt PDF and disappeared once crypto release was confirmed.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34189',
      category: 'scams',
      display_name: 'Nox | Claimer',
      username: '@noxclaims',
      uid: '7938102445',
      amount: 420,
      description:
        'Took $420 deposit for an Instagram username claim service with a 72-hour turnaround guarantee. Ghosted for two weeks, changed username twice, and blocked upon refund request.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34188',
      category: 'scams',
      display_name: 'Sora Market',
      username: '@soramkt',
      uid: '8319402291',
      amount: 95,
      description:
        'Attempted bait-and-switch with a stolen gaming account. Reclaimed the account via original email recovery 12 hours after completion.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },

    // Impersonation (5 entries)
    {
      report_no: '#34187',
      category: 'impersonation',
      display_name: 'Laugh MM',
      username: '',
      uid: '7180377183',
      amount: 0,
      description:
        'Account cloned the exact display name and profile picture of verified middleman Laugh MM (@laugh) while keeping username blank (N/A) and hiding the real handle in bio to trick users in escrow groups.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: 'Laugh MM',
      real_username: '@laugh',
      real_uid: '6414906297',
      imp_name: 'Laugh MM',
      imp_username: 'N/A',
      imp_uid: '7180377183',
    },
    {
      report_no: '#34186',
      category: 'impersonation',
      display_name: 'Cold MM • @Network',
      username: '@co1d_mm',
      uid: '8806560958',
      amount: 0,
      description:
        'Impersonating Cold MM (@cold) using a lookalike handle and copied bio link. Initiated unsolicited DMs offering zero-fee escrow services.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: 'Cold MM • @Network',
      real_username: '@cold',
      real_uid: '5190482103',
      imp_name: 'Cold MM • @Network',
      imp_username: '@co1d_mm',
      imp_uid: '8806560958',
    },
    {
      report_no: '#34185',
      category: 'impersonation',
      display_name: 'Fame Escrow',
      username: '@fame_escrows',
      uid: '7741290044',
      amount: 0,
      description:
        'Cloned Fame (@fame) profile avatar and invited victims into fake middleman ticket groups with bot-simulated vouches.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: 'Fame',
      real_username: '@fame',
      real_uid: '4920118472',
      imp_name: 'Fame Escrow',
      imp_username: '@fame_escrows',
      imp_uid: '7741290044',
    },
    {
      report_no: '#34184',
      category: 'impersonation',
      display_name: 'Beam Official',
      username: '@beamm_mm',
      uid: '8019442188',
      amount: 0,
      description:
        'Added an extra letter to @beam and mirrored the exact Telegram Premium emoji status to impersonate trusted middleman Beam during a $900 handle deal.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: 'Beam',
      real_username: '@beam',
      real_uid: '5038291044',
      imp_name: 'Beam Official',
      imp_username: '@beamm_mm',
      imp_uid: '8019442188',
    },
    {
      report_no: '#34183',
      category: 'impersonation',
      display_name: 'Faiq Support',
      username: 'N/A',
      uid: '8492019482',
      amount: 0,
      description:
        'Using @faiq inside bio field while keeping real Telegram username empty. Always verify UID directly before sending funds.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: 'Faiq',
      real_username: '@faiq',
      real_uid: '4829104421',
      imp_name: 'Faiq Support',
      imp_username: 'N/A',
      imp_uid: '8492019482',
    },

    // Appealed / Resolved (5 entries)
    {
      report_no: '#34182',
      category: 'appealed',
      display_name: 'Nodosum',
      username: '@officialised',
      uid: '6899833005',
      amount: 0,
      description:
        'Original report flagged a disputed middleman recommendation ("he is recommending fake mm please dwc"). After review and verified identity confirmation, the misunderstanding was settled and both parties confirmed resolution.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34181',
      category: 'appealed',
      display_name: 'Mille',
      username: '@mille',
      uid: '7659468300',
      amount: 300,
      description:
        'Regarding a YouTube deal where a video removal dispute arose over $300. Full reimbursement was issued via verified escrow and confirmed by the original reporter; case marked Resolved.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34180',
      category: 'appealed',
      display_name: 'jakky MM',
      username: '@jakky',
      uid: '8016486900',
      amount: 500,
      description:
        'Firstly I chose jakky and then the deal was canceled and I asked him for the refund. Following staff mediation, the full $500 refund cleared on-chain and the reporter signed off on the appeal.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34179',
      category: 'appealed',
      display_name: 'Jakky MM',
      username: '@jakky',
      uid: '8016486900',
      amount: 1,
      description:
        'Dispute over a Meta-enabled account handoff. Ownership credentials were restored and verified by FraudsWatchlist moderators; appeal approved and archived as Resolved.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
    {
      report_no: '#34178',
      category: 'appealed',
      display_name: 'Kova Studio',
      username: '@kovastudio',
      uid: '6451209834',
      amount: 150,
      description:
        'Delayed design delivery triggered an initial DWC alert. Completed deliverables plus partial compensation were confirmed by the buyer; appeal granted.',
      proof_link: 'https://t.me/FraudsWatchlist',
      real_name: null,
      real_username: null,
      real_uid: null,
      imp_name: null,
      imp_username: null,
      imp_uid: null,
    },
  ];

  const insert = db.prepare(`
    INSERT INTO reports (
      report_no, category, display_name, username, uid, amount, description, proof_link,
      real_name, real_username, real_uid, imp_name, imp_username, imp_uid
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const row of [...seedRows].reverse()) {
    insert.run(
      row.report_no,
      row.category,
      row.display_name,
      row.username,
      row.uid,
      row.amount,
      row.description,
      row.proof_link,
      row.real_name,
      row.real_username,
      row.real_uid,
      row.imp_name,
      row.imp_username,
      row.imp_uid
    );
  }
}

seedInitialReports();

function parseAddReportCommand(commandText: string): {
  category: ReportCategory;
  display_name: string;
  username: string;
  uid: string;
  amount: number;
  proof_link: string;
  description: string;
  real_name?: string;
  real_username?: string;
  real_uid?: string;
  imp_name?: string;
  imp_username?: string;
  imp_uid?: string;
} {
  const stripped = commandText.trim().replace(/^\/addreport(?:@\w+)?\s*/i, '');
  const parts = stripped.split('|').map((part) => part.trim()).filter(Boolean);

  if (parts.length < 5) {
    throw new Error(
      'Invalid format. Use: /addreport @username | uid | amount | proof_link | description [| category=scams|impersonation|appealed | name=Display Name]'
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
      realUsername = normalizeUsername(val);
    } else if (key === 'real_uid' && val) {
      realUid = val;
    }
  }

  const username = normalizeUsername(rawUser);
  const uid = sanitizeText(rawUid, 40);
  const amount = parseAmount(rawAmount);
  const proofLink = sanitizeHttpUrl(rawProof, DEFAULT_PROOF_URL);
  const description = sanitizeText(rawDesc, 2000);

  if (!uid) {
    throw new Error('UID is required.');
  }
  if (!description) {
    throw new Error('Description is required.');
  }

  return {
    category,
    display_name: sanitizeText(displayName, 120),
    username,
    uid,
    amount,
    proof_link: proofLink,
    description,
    real_name: realName ? sanitizeText(realName, 120) : undefined,
    real_username: realUsername,
    real_uid: realUid ? sanitizeText(realUid, 40) : undefined,
    imp_name: category === 'impersonation' ? sanitizeText(displayName, 120) : undefined,
    imp_username: category === 'impersonation' ? (username || 'N/A') : undefined,
    imp_uid: category === 'impersonation' ? uid : undefined,
  };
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

async function startServer(): Promise<void> {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Scoped CORS middleware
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

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    const row = db.prepare('SELECT COUNT(*) as count FROM reports').get() as { count: number };
    res.json({ status: 'ok', engine: 'sqlite', reports_count: row.count });
  });

  // GET /api/reports?category=scams&q=&page=1&limit=10
  app.get('/api/reports', (req: Request, res: Response) => {
    const rawCategory = typeof req.query.category === 'string' ? req.query.category.toLowerCase().trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (rawCategory && VALID_CATEGORIES.has(rawCategory as ReportCategory)) {
      conditions.push('category = ?');
      params.push(rawCategory);
    }

    if (q) {
      const like = `%${q}%`;
      const bareLike = `%${q.replace(/^@/, '')}%`;
      conditions.push(
        '(uid LIKE ? OR username LIKE ? OR display_name LIKE ? OR description LIKE ? OR report_no LIKE ? OR real_username LIKE ? OR real_uid LIKE ? OR imp_username LIKE ? OR imp_uid LIKE ?)'
      );
      params.push(bareLike, like, like, like, like, like, bareLike, like, bareLike);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = db.prepare(`SELECT COUNT(*) as total FROM reports ${whereSql}`).get(...params) as {
      total: number;
    };
    const total = countRow.total;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const items = db
      .prepare(`SELECT * FROM reports ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as unknown as ReportRow[];

    res.json({
      items,
      total,
      page,
      limit,
      total_pages: totalPages,
    });
  });

  // GET /api/reports/:id
  app.get('/api/reports/:id', (req: Request, res: Response) => {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }
    const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as unknown as ReportRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    res.json(row);
  });

  // POST /api/reports
  app.post('/api/reports', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const rawCat = typeof body.category === 'string' ? body.category.toLowerCase().trim() : 'scams';
    const category: ReportCategory = VALID_CATEGORIES.has(rawCat as ReportCategory)
      ? (rawCat as ReportCategory)
      : 'scams';

    const displayName = sanitizeText(body.display_name, 120);
    const username = normalizeUsername(body.username);
    const uid = sanitizeText(body.uid, 40);
    const amount = parseAmount(body.amount);
    const description = sanitizeText(body.description, 2000);
    const proofLink = sanitizeHttpUrl(body.proof_link, DEFAULT_PROOF_URL);
    const reportNo = sanitizeText(body.report_no, 24) || nextReportNumber();

    if (!displayName && !username) {
      res.status(400).json({ error: 'Display name or username is required.' });
      return;
    }
    if (!uid) {
      res.status(400).json({ error: 'UID is required.' });
      return;
    }
    if (!description) {
      res.status(400).json({ error: 'Report description is required.' });
      return;
    }

    const finalDisplayName = displayName || username.replace(/^@/, '');
    const realName = category === 'impersonation' ? sanitizeText(body.real_name, 120) || finalDisplayName : null;
    const realUsername =
      category === 'impersonation' ? normalizeUsername(body.real_username) || 'N/A' : null;
    const realUid = category === 'impersonation' ? sanitizeText(body.real_uid, 40) || 'N/A' : null;
    const impName = category === 'impersonation' ? sanitizeText(body.imp_name, 120) || finalDisplayName : null;
    const impUsername =
      category === 'impersonation' ? normalizeUsername(body.imp_username) || username || 'N/A' : null;
    const impUid = category === 'impersonation' ? sanitizeText(body.imp_uid, 40) || uid : null;

    const result = db
      .prepare(`
        INSERT INTO reports (
          report_no, category, display_name, username, uid, amount, description, proof_link,
          real_name, real_username, real_uid, imp_name, imp_username, imp_uid
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        reportNo,
        category,
        finalDisplayName,
        username,
        uid,
        amount,
        description,
        proofLink,
        realName,
        realUsername,
        realUid,
        impName,
        impUsername,
        impUid
      );

    const created = db
      .prepare('SELECT * FROM reports WHERE id = ?')
      .get(Number(result.lastInsertRowid)) as unknown as ReportRow;

    res.status(201).json(created);
  });

  // POST /api/bot/command — parses Telegram bot /addreport command syntax directly
  app.post('/api/bot/command', (req: Request, res: Response) => {
    const command = typeof req.body?.command === 'string' ? req.body.command : '';
    if (!command.trim()) {
      res.status(400).json({ error: 'Command text is required.' });
      return;
    }

    try {
      const parsed = parseAddReportCommand(command);
      const reportNo = nextReportNumber();
      const result = db
        .prepare(`
          INSERT INTO reports (
            report_no, category, display_name, username, uid, amount, description, proof_link,
            real_name, real_username, real_uid, imp_name, imp_username, imp_uid
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          reportNo,
          parsed.category,
          parsed.display_name,
          parsed.username,
          parsed.uid,
          parsed.amount,
          parsed.description,
          parsed.proof_link,
          parsed.real_name ?? null,
          parsed.real_username ?? null,
          parsed.real_uid ?? null,
          parsed.imp_name ?? null,
          parsed.imp_username ?? null,
          parsed.imp_uid ?? null
        );

      const created = db
        .prepare('SELECT * FROM reports WHERE id = ?')
        .get(Number(result.lastInsertRowid)) as unknown as ReportRow;

      res.status(201).json({
        ok: true,
        message: `Saved ${created.report_no} (${created.category}) for ${created.username || created.display_name}.`,
        report: created,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to parse command.' });
    }
  });

  // PATCH /api/reports/:id/status
  app.patch('/api/reports/:id/status', checkAdminAuth, (req: Request, res: Response) => {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }

    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.toLowerCase().trim() : '';
    if (!VALID_CATEGORIES.has(rawCategory as ReportCategory)) {
      res.status(400).json({ error: 'Category must be one of: scams, impersonation, appealed.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM reports WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    db.prepare('UPDATE reports SET category = ? WHERE id = ?').run(rawCategory, id);
    const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as unknown as ReportRow;
    res.json(updated);
  });

  // DELETE /api/reports/:id
  app.delete('/api/reports/:id', checkAdminAuth, (req: Request, res: Response) => {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }
    const info = db.prepare('DELETE FROM reports WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    res.json({ deleted: true, id });
  });

  // GET /api/stats
  app.get('/api/stats', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT category, COUNT(*) as count, COALESCE(SUM(amount), 0) as total_amount FROM reports GROUP BY category')
      .all() as unknown as Array<{ category: ReportCategory; count: number; total_amount: number }>;

    const byCategory: Record<ReportCategory, number> = {
      scams: 0,
      impersonation: 0,
      appealed: 0,
    };
    let liveTotalReports = 0;
    let liveTotalAmount = 0;

    for (const row of rows) {
      if (VALID_CATEGORIES.has(row.category)) {
        byCategory[row.category] = row.count;
      }
      liveTotalReports += row.count;
      liveTotalAmount += Number(row.total_amount) || 0;
    }

    const BASELINE_VERIFIED = 5376;
    const BASELINE_TOTAL = 19124;
    const BASELINE_LOST = 2873038;

    res.json({
      by_category: byCategory,
      live_total_reports: liveTotalReports,
      live_total_amount: Math.round(liveTotalAmount * 100) / 100,
      verified_reports: BASELINE_VERIFIED + liveTotalReports,
      total_scam_reports: BASELINE_TOTAL + liveTotalReports,
      lost_to_scams: Math.round(BASELINE_LOST + liveTotalAmount),
      average_handling_time: '24 Hours',
    });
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
    console.log(`FraudsWatchlist server running on http://0.0.0.0:${PORT} (SQLite: ${dbPath})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FraudsWatchlist server:', err);
  process.exit(1);
});
