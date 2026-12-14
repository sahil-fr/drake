import { useState } from 'react';
import { CheckCircle2, ExternalLink, Terminal } from 'lucide-react';
import type { Report, ReportCategory } from '../types';
import { LINKS } from '../config/brand';
import { createReport, runBotAddReportCommand } from '../lib/api';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { TelegramPlaneIcon } from './BrandAvatar';

interface SubmitReportViewProps {
  activeReports: Report[];
  onReportCreated: (report: Report, offlineFallback: boolean) => void;
}

export function SubmitReportView({ activeReports, onReportCreated }: SubmitReportViewProps) {
  const [category, setCategory] = useState<ReportCategory>('scams');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [uid, setUid] = useState('');
  const [amount, setAmount] = useState('0');
  const [proofLink, setProofLink] = useState<string>(LINKS.CHANNEL);
  const [description, setDescription] = useState('');

  // Impersonation fields
  const [realName, setRealName] = useState('');
  const [realUsername, setRealUsername] = useState('');
  const [realUid, setRealUid] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Bot command tester state
  const [botCommand, setBotCommand] = useState(
    '/addreport @scammer_demo | 8899112233 | 350 | https://t.me/FraudsWatchlist | Took $350 USDT for an account transfer and blocked buyer immediately.'
  );
  const [botSubmitting, setBotSubmitting] = useState(false);
  const [botResult, setBotResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const { report: created, offlineFallback } = await createReport(
        {
          category,
          display_name: displayName.trim() || username.replace(/^@/, '').trim(),
          username: username.trim(),
          uid: uid.trim(),
          amount: Number(amount) || 0,
          proof_link: proofLink.trim() || LINKS.CHANNEL,
          description: description.trim(),
          real_name: category === 'impersonation' ? realName.trim() : undefined,
          real_username: category === 'impersonation' ? realUsername.trim() : undefined,
          real_uid: category === 'impersonation' ? realUid.trim() : undefined,
          imp_name: category === 'impersonation' ? displayName.trim() : undefined,
          imp_username: category === 'impersonation' ? username.trim() || 'N/A' : undefined,
          imp_uid: category === 'impersonation' ? uid.trim() : undefined,
        },
        activeReports
      );

      triggerHaptic('success');
      setSuccessMsg(
        offlineFallback
          ? `Saved ${created.report_no} locally and updated Platform Statistics.`
          : `Saved ${created.report_no} to live SQLite database and updated Platform Statistics.`
      );
      setDisplayName('');
      setUsername('');
      setUid('');
      setAmount('0');
      setDescription('');
      setRealName('');
      setRealUsername('');
      setRealUid('');
      onReportCreated(created, offlineFallback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunBotCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBotResult(null);
    setBotSubmitting(true);
    try {
      const res = await runBotAddReportCommand(botCommand, activeReports);
      triggerHaptic('success');
      setBotResult({ ok: true, text: res.message });
      onReportCreated(res.report, res.offlineFallback);
    } catch (err) {
      setBotResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to execute bot command.',
      });
    } finally {
      setBotSubmitting(false);
    }
  };

  return (
    <section className="space-y-8 max-w-3xl mx-auto">
      <div className="text-center space-y-3">
        <h1
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          Submit a Report
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed">
          File evidence directly through @FraudsWatchlistBOT on Telegram or publish a verified entry to the live database below.
        </p>
      </div>

      {/* Primary Telegram Bot CTA Card */}
      <div className="rounded-2xl border border-[#1E3A5F] bg-[#0D1622] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-white">Submit via Telegram Bot</h2>
          <p className="text-sm text-[#94A3B8]">
            Attach chat screenshots, transaction hashes, and forwarded messages directly in @FraudsWatchlistBOT.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            openExternalUrl(LINKS.BOT);
          }}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1DA1F2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0EA5E9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <TelegramPlaneIcon className="w-4 h-4" />
          <span>Open @FraudsWatchlistBOT</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Direct API Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-xl font-bold text-white">Publish Report to Database</h2>
          <p className="mt-1 text-xs text-[#71717A]">
            Persists immediately via POST /api/reports into SQLite and updates Platform Statistics.
          </p>
        </div>

        {/* Category Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#A1A1AA]">Report Category</label>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#22252A] bg-[#09090B] p-1">
            {(['scams', 'impersonation', 'appealed'] as ReportCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold capitalize transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-white text-[#09090B]'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="display_name" className="block text-xs font-medium text-[#A1A1AA]">
              Display Name *
            </label>
            <input
              id="display_name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Scammer Alias"
              className="w-full min-h-[44px] rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="username" className="block text-xs font-medium text-[#A1A1AA]">
              Telegram @username
            </label>
            <input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@username (optional if hidden)"
              className="w-full min-h-[44px] rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="uid" className="block text-xs font-medium text-[#A1A1AA]">
              Telegram UID *
            </label>
            <input
              id="uid"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="e.g. 8747938526"
              className="w-full min-h-[44px] rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="amount" className="block text-xs font-medium text-[#A1A1AA]">
              Amount Lost (USD)
            </label>
            <input
              id="amount"
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none"
            />
          </div>
        </div>

        {category === 'impersonation' && (
          <div className="rounded-xl border border-[#1E3A5F] bg-[#0E1826] p-4 space-y-3">
            <p className="text-xs font-semibold text-[#38BDF8]">Real User Being Impersonated</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
                placeholder="Real Display Name"
                className="w-full min-h-[42px] rounded-lg border border-[#1E3A5F] bg-[#09111C] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
              <input
                value={realUsername}
                onChange={(e) => setRealUsername(e.target.value)}
                placeholder="Real @username"
                className="w-full min-h-[42px] rounded-lg border border-[#1E3A5F] bg-[#09111C] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
              <input
                value={realUid}
                onChange={(e) => setRealUid(e.target.value)}
                placeholder="Real User ID"
                className="w-full min-h-[42px] rounded-lg border border-[#1E3A5F] bg-[#09111C] px-3 py-2 font-mono text-sm text-white placeholder-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="proof_link" className="block text-xs font-medium text-[#A1A1AA]">
            Proof Channel URL
          </label>
          <input
            id="proof_link"
            type="url"
            value={proofLink}
            onChange={(e) => setProofLink(e.target.value)}
            placeholder="https://t.me/FraudsWatchlist"
            className="w-full min-h-[44px] rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="description" className="block text-xs font-medium text-[#A1A1AA]">
            Report Description *
          </label>
          <textarea
            id="description"
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include timeline, transaction details, and warning notes for the community..."
            className="w-full rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 text-sm text-white placeholder-[#52525B] focus:border-[#1DA1F2] focus:outline-none resize-y"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-red-700/50 bg-red-950/40 px-4 py-2.5 text-xs text-red-300">
            {error}
          </p>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-4 py-2.5 text-xs text-[#86EFAC]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Publishing Report...' : 'Publish Verified Report'}
        </button>
      </form>

      {/* Admin Bot Command Console */}
      <form
        onSubmit={handleRunBotCommand}
        className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Terminal className="w-5 h-5 text-[#1DA1F2] shrink-0" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Admin Bot Command Ingestion
            </h2>
            <p className="text-xs text-[#71717A]">
              Test the exact Telegram admin command format used by backend/bot_sync.py.
            </p>
          </div>
        </div>

        <textarea
          rows={3}
          value={botCommand}
          onChange={(e) => setBotCommand(e.target.value)}
          className="w-full rounded-xl border border-[#22252A] bg-[#09090B] px-3.5 py-2.5 font-mono text-xs text-[#E4E4E7] focus:border-[#1DA1F2] focus:outline-none"
        />

        {botResult && (
          <p
            className={`rounded-xl border px-3.5 py-2 text-xs ${
              botResult.ok
                ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#86EFAC]'
                : 'border-red-700/50 bg-red-950/40 text-red-300'
            }`}
          >
            {botResult.text}
          </p>
        )}

        <button
          type="submit"
          disabled={botSubmitting}
          className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#2B2F37] bg-[#16181D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F232B] transition-colors disabled:opacity-50 cursor-pointer"
        >
          {botSubmitting ? 'Executing Command...' : 'Run /addreport Command'}
        </button>
      </form>
    </section>
  );
}
