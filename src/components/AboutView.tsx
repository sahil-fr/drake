import { AlertCircle, RefreshCw, Shield, Target, Users } from 'lucide-react';
import type { PlatformStats } from '../types';

interface AboutViewProps {
  stats: PlatformStats | null;
  loading?: boolean;
  error?: string | null;
  refreshing?: boolean;
  onRefreshStats?: () => void;
}

export function AboutView({
  stats,
  loading = false,
  error = null,
  refreshing = false,
  onRefreshStats,
}: AboutViewProps) {
  const verifiedReports = stats ? stats.verified_reports.toLocaleString('en-US') : '—';
  const lostToScams = stats
    ? `$${Math.round(stats.lost_to_scams).toLocaleString('en-US')}`
    : '—';
  const totalScamReports = stats ? stats.total_scam_reports.toLocaleString('en-US') : '—';
  const handlingTime = stats?.average_handling_time || '—';

  return (
    <section className="space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <h1
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          About Us
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed">
          Learn more about our mission to protect the community from scams and fraudulent activities.
        </p>
      </div>

      {/* Our Mission Card */}
      <article className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <Target className="w-6 h-6 text-[#1DA1F2] shrink-0" />
          <h2 className="font-display text-2xl font-bold text-white">Our Mission</h2>
        </div>
        <p className="mt-4 text-base leading-relaxed text-[#D4D4D8]">
          We're dedicated to creating a safer online trading environment by providing a comprehensive
          database of verified scam reports. FraudsWatchlist empowers users to check Telegram UIDs,
          spot impersonators, review archived evidence, and protect themselves from fraudulent
          activities across online marketplaces and communities.
        </p>
      </article>

      {/* Three Pillar Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#22C55E]/10 text-[#22C55E]">
            <Shield className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-white">Verified Reports</h3>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            All reports are verified and cross-referenced to ensure accuracy and reliability.
          </p>
        </article>

        <article className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#1DA1F2]/10 text-[#1DA1F2]">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-white">Community Driven</h3>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            Built by the community, for the community. Every report helps protect others.
          </p>
        </article>

        <article className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#A855F7]/10 text-[#C084FC]">
            <Target className="w-7 h-7" />
          </div>
          <h3 className="font-display text-lg font-bold text-white">Prevention Focus</h3>
          <p className="text-sm leading-relaxed text-[#A1A1AA]">
            Our goal is prevention — helping you avoid scams and impersonators before they happen.
          </p>
        </article>
      </div>

      {/* Platform Statistics Card */}
      <article className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 sm:p-8">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="flex items-center justify-center gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Platform Statistics
            </h2>
            {onRefreshStats && (
              <button
                type="button"
                onClick={onRefreshStats}
                disabled={refreshing || loading}
                aria-label="Refresh platform statistics"
                title="Refresh statistics"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#22252A] bg-[#16181D] text-[#A1A1AA] hover:border-[#3A404B] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing || loading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
          {stats && !error && (
            <p className="text-xs text-[#71717A] tabular-nums">
              {stats.by_category.scams} scams · {stats.by_category.impersonation} impersonations ·{' '}
              {stats.by_category.appealed} appealed
            </p>
          )}
        </div>

        {error ? (
          <div className="mt-6 rounded-xl border border-red-700/40 bg-red-950/30 px-4 py-3 text-sm text-red-200 flex items-center justify-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-center">
            <div className="space-y-1.5 py-2">
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#22C55E] tabular-nums">
                {loading && !stats ? '...' : verifiedReports}
              </p>
              <p className="text-sm text-[#A1A1AA]">Verified Reports</p>
            </div>

            <div className="space-y-1.5 py-2">
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#38BDF8] tabular-nums">
                {loading && !stats ? '...' : lostToScams}
              </p>
              <p className="text-sm text-[#A1A1AA]">Lost to Scams</p>
            </div>

            <div className="space-y-1.5 py-2">
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#C084FC] tabular-nums">
                {loading && !stats ? '...' : totalScamReports}
              </p>
              <p className="text-sm text-[#A1A1AA]">Total Scam Reports</p>
            </div>

            <div className="space-y-1.5 py-2">
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#EAB308] tabular-nums">
                {loading && !stats ? '...' : handlingTime}
              </p>
              <p className="text-sm text-[#A1A1AA]">Average Handling Time</p>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
