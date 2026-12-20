import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, X } from 'lucide-react';
import type { Report, ReportCategory } from '../types';
import { LINKS } from '../config/brand';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { updateReportStatus } from '../lib/api';
import { TelegramPlaneIcon } from './BrandAvatar';
import { CopyButton } from './CopyButton';

interface ReportDetailModalProps {
  report: Report | null;
  onClose: () => void;
  onReportUpdated?: (updated: Report) => void;
}

function formatAmount(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReportDetailModal({
  report,
  onClose,
  onReportUpdated,
}: ReportDetailModalProps) {
  const [updating, setUpdating] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  useEffect(() => {
    setStatusFeedback(null);
    if (!report) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [report, onClose]);

  if (!report) return null;

  const handleToggleAppeal = async () => {
    const nextCategory: ReportCategory = report.category === 'appealed' ? 'scams' : 'appealed';
    setUpdating(true);
    setStatusFeedback(null);
    try {
      const updated = await updateReportStatus(report.id, nextCategory);
      triggerHaptic('success');
      onReportUpdated?.(updated);
      setStatusFeedback(
        nextCategory === 'appealed'
          ? 'Status updated to Appealed / Resolved.'
          : 'Report restored to active Scams list.'
      );
    } catch (err) {
      setStatusFeedback(err instanceof Error ? err.message : 'Unable to update report status.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl border border-[#242830] bg-[#111214] p-6 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2
              id="report-modal-title"
              className="font-display text-2xl font-bold text-white leading-tight break-words"
            >
              <span>{report.display_name}</span>
              {report.username && (
                <>
                  <span className="mx-1.5 font-normal text-[#71717A]">-</span>
                  <span className="underline decoration-white/85 underline-offset-4 break-all">
                    {report.username}
                  </span>
                </>
              )}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-[#9CA3AF] tabular-nums">
              Report {report.report_no}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {report.category !== 'impersonation' && (
              <span className="font-display text-2xl font-bold text-[#22C55E] tabular-nums">
                {formatAmount(report.amount)}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report details"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#9CA3AF] transition-colors hover:bg-[#1C1F26] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* UID & Status Row */}
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {(report.category === 'appealed' || report.appeal_status) && (
            <span className="inline-flex items-center rounded-full border border-amber-600/50 bg-amber-950/50 px-3 py-0.5 text-xs font-semibold text-amber-400">
              {report.appeal_status || 'Resolved'}
            </span>
          )}
          {report.category === 'impersonation' && (
            <>
              <span className="inline-flex items-center rounded-full border border-[#6E2329] bg-[#271013] px-3 py-0.5 text-xs font-semibold text-[#F87171]">
                Impersonation
              </span>
              {report.status && (
                <span className="inline-flex items-center rounded-full border border-amber-600/40 bg-amber-950/40 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                  {report.status}
                </span>
              )}
            </>
          )}
          <span className="font-mono text-sm italic text-[#9CA3AF] tabular-nums">
            UID: {report.uid || 'N/A'}
          </span>
        </div>

        {report.uid && (
          <div className="mt-2.5">
            <CopyButton value={report.uid} label="Copy UID" />
          </div>
        )}

        {/* Impersonation identity details */}
        {report.category === 'impersonation' && (() => {
          const hasRealUser = Boolean(report.real_name || report.real_username || report.real_uid);
          return (
            <div className={`mt-4 grid grid-cols-1 ${hasRealUser ? 'sm:grid-cols-2' : ''} gap-3`}>
              {hasRealUser && (
                <div className="rounded-xl border border-[#1E3A5F] bg-[#0E1826] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#38BDF8]">Real User</span>
                    <span className="h-2 w-2 rounded-full bg-[#0EA5E9]" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">{report.real_name || 'N/A'}</p>
                  <p className="text-xs text-[#94A3B8] underline underline-offset-2">
                    {report.real_username || 'N/A'}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#CBD5E1] tabular-nums">
                    ID: {report.real_uid || 'N/A'}
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-[#5B1D22] bg-[#210E11] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F87171]">Impersonator</span>
                  <span className="h-2 w-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
                </div>
                <p className="mt-2 text-sm font-semibold text-white">{report.imp_name || report.display_name}</p>
                <p className="text-xs text-[#FCA5A5]">{report.imp_username || report.username || 'N/A'}</p>
                <p className="mt-1 font-mono text-xs text-[#FECACA] tabular-nums">
                  ID: {report.imp_uid || report.uid || 'N/A'}
                </p>
              </div>
            </div>
          );
        })()}

        {/* Report Description */}
        <div className="mt-5 pt-4 border-t border-[#22252A]">
          <p className="text-sm font-medium text-[#9CA3AF]">Report Description:</p>
          <p className="mt-2.5 text-[15px] leading-relaxed text-white whitespace-pre-wrap break-words">
            {report.description}
          </p>
        </div>

        {statusFeedback && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3.5 py-2.5 text-xs text-[#86EFAC]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusFeedback}</span>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              openExternalUrl(report.proof_link);
            }}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#1DA1F2] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0EA5E9] active:scale-[0.99] cursor-pointer"
          >
            <TelegramPlaneIcon className="w-4 h-4 shrink-0" />
            <span>View Proof Channel</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E222A] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#272C36] active:scale-[0.99] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Reports</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-[#71717A]">
            <button
              type="button"
              onClick={() => openExternalUrl(LINKS.BOT)}
              className="hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
            >
              Appeal via @FraudsWatchlistBOT
            </button>
            {report.category !== 'impersonation' && (
              <button
                type="button"
                disabled={updating}
                onClick={handleToggleAppeal}
                className="hover:text-white underline underline-offset-4 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {updating
                  ? 'Updating...'
                  : report.category === 'appealed'
                    ? 'Reopen as Scam'
                    : 'Mark Resolved / Appealed'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
