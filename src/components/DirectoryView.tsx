import { useState } from 'react';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { TRUSTED_PROFILES } from '../data/seed';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { TelegramPlaneIcon } from './BrandAvatar';
import { CopyButton } from './CopyButton';

export function DirectoryView() {
  const [avatarError, setAvatarError] = useState(false);

  return (
    <section className="space-y-8">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <h1
          className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white"
          style={{ textWrap: 'balance' }}
        >
          Trusted Middleman
        </h1>
        <p className="text-base text-[#A1A1AA] leading-relaxed">
          Always verify the exact Telegram UID before initiating a deal or sending funds.
        </p>
      </div>

      {/* Single Verified Trusted Middleman Card */}
      <div className="mx-auto max-w-md">
        {TRUSTED_PROFILES.map((profile) => (
          <article
            key={profile.id}
            className="rounded-2xl border border-[#22252A] bg-[#111214] p-6 flex flex-col justify-between transition-colors hover:border-[#30353E]"
          >
            <div>
              <div className="flex items-center gap-4">
                <div className="relative h-16 w-16 shrink-0 rounded-full overflow-hidden border border-[#2B2F37] bg-[#0D1117]">
                  {!avatarError ? (
                    <img
                      src={profile.avatarUrl}
                      alt={`${profile.displayName} profile picture`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-display text-lg font-extrabold text-[#38BDF8]">
                      {profile.initials}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-2xl font-bold text-white truncate">
                      {profile.displayName}
                    </h2>
                    <BadgeCheck className="w-5 h-5 text-[#1DA1F2] shrink-0" aria-label="Verified" />
                  </div>
                  <p className="text-sm text-[#9CA3AF] truncate">{profile.handle}</p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 pt-4 border-t border-[#1C1F25]">
                <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
                  UID: {profile.uid}
                </span>
                <CopyButton value={profile.uid} label="Copy UID" />
              </div>
            </div>

            {/* Telegram button only (OGU removed) */}
            <div className="mt-5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  openExternalUrl(profile.telegramUrl);
                }}
                className="w-full min-h-[48px] inline-flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:scale-[0.99] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <TelegramPlaneIcon className="w-4 h-4 text-[#09090B]" />
                  <span>Telegram</span>
                </span>
                <ExternalLink className="w-4 h-4 text-[#52525B]" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
