import { useMemo, useState } from 'react';
import { BadgeCheck, ExternalLink, Search, X } from 'lucide-react';
import { TRUSTED_PROFILES } from '../data/seed';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { OguBadgeIcon, TelegramPlaneIcon } from './BrandAvatar';
import { CopyButton } from './CopyButton';

export function DirectoryView() {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TRUSTED_PROFILES;
    return TRUSTED_PROFILES.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.uid.includes(q.replace(/^@/, '')) ||
        p.role.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <section className="space-y-7">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <h1
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          Trusted Middlemen
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed">
          Browse our verified directory of trusted middlemen to ensure safe transactions in your deals. Always verify UID before sending funds.
        </p>
      </div>

      {/* Search filter */}
      <div className="max-w-xl mx-auto">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#71717A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter verified profiles by name, @handle, or UID"
            className="w-full min-h-[48px] rounded-xl border border-[#22252A] bg-[#0E0F12] pl-12 pr-10 py-3 text-sm text-white placeholder-[#71717A] focus:border-[#1DA1F2] focus:outline-none transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear filter"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#71717A] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Verified Profiles Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#22252A] bg-[#111214] p-10 text-center">
          <p className="text-base font-medium text-white">No verified profiles match "{search}"</p>
          <p className="mt-1 text-sm text-[#71717A]">Try searching by handle or clear your filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((profile) => (
            <article
              key={profile.id}
              className="rounded-2xl border border-[#22252A] bg-[#111214] p-5 flex flex-col justify-between transition-colors hover:border-[#30353E]"
            >
              <div>
                <div className="flex items-center gap-3.5">
                  <div
                    className="h-14 w-14 shrink-0 rounded-full flex items-center justify-center font-display text-lg font-extrabold tracking-tight border"
                    style={{
                      backgroundColor: profile.avatarBg,
                      borderColor: `${profile.avatarAccent}55`,
                      color: profile.avatarAccent,
                    }}
                    aria-hidden="true"
                  >
                    {profile.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-display text-xl font-bold text-white truncate">
                        {profile.displayName}
                      </h2>
                      <BadgeCheck className="w-5 h-5 text-[#1DA1F2] shrink-0" aria-label="Verified" />
                    </div>
                    <p className="text-sm text-[#9CA3AF] truncate">{profile.handle}</p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-[#71717A]">{profile.role}</p>

                <div className="mt-3 flex items-center justify-between gap-2 pt-3 border-t border-[#1C1F25]">
                  <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
                    UID: {profile.uid}
                  </span>
                  <CopyButton value={profile.uid} label="Copy UID" />
                </div>
              </div>

              {/* Full-width white action buttons with left icon and right external-link icon */}
              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    openExternalUrl(profile.telegramUrl);
                  }}
                  className="w-full min-h-[46px] inline-flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:scale-[0.99] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <TelegramPlaneIcon className="w-4 h-4 text-[#09090B]" />
                    <span>Telegram</span>
                  </span>
                  <ExternalLink className="w-4 h-4 text-[#52525B]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    openExternalUrl(profile.oguUrl);
                  }}
                  className="w-full min-h-[46px] inline-flex items-center justify-between rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:scale-[0.99] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <OguBadgeIcon className="w-5 h-5" />
                    <span>OGU</span>
                  </span>
                  <ExternalLink className="w-4 h-4 text-[#52525B]" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
