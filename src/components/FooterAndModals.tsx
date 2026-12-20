import { Network, X } from 'lucide-react';
import type { AppView } from '../types';
import { BRAND_NAME, BRAND_TAGLINE, LINKS } from '../config/brand';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { BrandAvatar, TelegramPlaneIcon } from './BrandAvatar';

interface NavigationDrawerProps {
  open: boolean;
  activeView: AppView;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'database', label: 'Database' },
  { id: 'directory', label: 'Trusted Middleman' },
  { id: 'projects', label: 'Projects' },
  { id: 'about', label: 'About Us' },
];

export function NavigationDrawer({
  open,
  activeView,
  onClose,
  onNavigate,
}: NavigationDrawerProps) {
  if (!open) return null;

  const handleSelect = (view: AppView) => {
    triggerHaptic('light');
    onNavigate(view);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-[#0C0D10] border-l border-[#22252A] h-full flex flex-col p-5 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Row */}
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-3">
            <BrandAvatar size="md" />
            <span className="font-display text-lg font-bold text-white">{BRAND_NAME}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#D4D4D8] hover:bg-[#191C22] hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation Card Container matching screenshot */}
        <div className="rounded-2xl border border-[#22252A] bg-[#111214] p-4 space-y-2">
          <nav className="space-y-1.5" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full min-h-[48px] text-left rounded-xl px-4 py-3 text-base font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#09090B]'
                      : 'text-[#E4E4E7] hover:bg-[#1A1D24] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.BOT);
              }}
              className="w-full min-h-[48px] text-left rounded-xl px-4 py-3 text-base font-medium text-[#A1A1AA] hover:bg-[#1A1D24] hover:text-white transition-colors cursor-pointer"
            >
              Appeal Report
            </button>
          </nav>

          <div className="pt-3 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.CHANNEL);
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#1DA1F2] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0EA5E9] cursor-pointer"
            >
              <TelegramPlaneIcon className="w-4 h-4 shrink-0" />
              <span>Join Telegram</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.BOT);
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] cursor-pointer"
            >
              Submit a Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-14 border-t border-[#1D2026] bg-[#0B0C0F] pb-safe">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          {/* Brand emblem + tagline */}
          <div className="flex items-start gap-4">
            <BrandAvatar size="lg" />
            <div>
              <p className="font-display text-lg font-bold text-white">{BRAND_NAME}</p>
              <p className="mt-1 text-sm text-[#9CA3AF] max-w-xs leading-relaxed">
                {BRAND_TAGLINE}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.NETWORK);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#2B2F37] bg-[#121418] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#3F4550] hover:bg-[#191C22] whitespace-nowrap cursor-pointer"
            >
              <Network className="w-4 h-4 text-[#D4D4D8]" />
              <span>Join Network</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.BOT);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] whitespace-nowrap cursor-pointer"
            >
              <span>Submit a Report</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.CHANNEL);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1DA1F2] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0EA5E9] whitespace-nowrap cursor-pointer"
            >
              <TelegramPlaneIcon className="w-4 h-4" />
              <span>Join Telegram</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
