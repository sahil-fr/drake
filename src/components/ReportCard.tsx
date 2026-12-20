import { ExternalLink } from 'lucide-react';
import type { Report } from '../types';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { TelegramCircleIcon } from './BrandAvatar';
import { CopyButton } from './CopyButton';

interface ReportCardProps {
  report: Report;
  onViewReport: (report: Report) => void;
}

function formatAmount(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReportCard({ report, onViewReport }: ReportCardProps) {
  const handleOpenProof = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('light');
    openExternalUrl(report.proof_link);
  };

  const handleOpenModal = () => {
    triggerHaptic('light');
    onViewReport(report);
  };

  if (report.category === 'impersonation') {
    const hasRealUser = Boolean(report.real_name || report.real_username || report.real_uid);
    const realName = report.real_name || 'N/A';
    const realUsername = report.real_username || 'N/A';
    const realUid = report.real_uid || 'N/A';

    const impName = report.imp_name || report.display_name;
    const impUsername = report.imp_username || report.username || 'N/A';
    const impUid = report.imp_uid || report.uid || 'N/A';
    const displayUid = report.uid || 'N/A';

    return (
      <article className="flex flex-col justify-between rounded-2xl border border-[#22252A] bg-[#111214] p-5 transition-colors hover:border-[#30353E]">
        <div>
          <div className="flex items-center gap-2.5">
            <TelegramCircleIcon className="w-6 h-6" />
            <h3 className="font-display text-lg font-bold text-white leading-snug truncate">
              {report.display_name}
            </h3>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
              UID: {displayUid}
            </span>
            {report.uid && <CopyButton value={report.uid} label="Copy UID" />}
          </div>

          {/* Stacked comparison when real user exists, otherwise show reported impersonator card */}
          <div className="mt-4 space-y-3">
            {hasRealUser && (
              <div className="rounded-xl border border-[#1E3A5F] bg-[#0E1826] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#38BDF8]">Real User</span>
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]" aria-hidden="true" />
                </div>

                <div className="mt-3 space-y-2.5">
                  <div>
                    <p className="text-[11px] font-medium tracking-wider text-[#64748B]">DISPLAY NAME</p>
                    <p className="mt-0.5 text-sm font-medium text-white break-words">{realName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium tracking-wider text-[#64748B]">USERNAME</p>
                    <p className="mt-0.5 text-sm font-medium text-white">
                      {realUsername !== 'N/A' ? (
                        <span className="underline decoration-white/60 underline-offset-4">{realUsername}</span>
                      ) : (
                        <span className="text-[#94A3B8]">N/A</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium tracking-wider text-[#64748B]">USER ID</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm text-white tabular-nums">{realUid}</span>
                      {realUid !== 'N/A' && (
                        <CopyButton
                          value={realUid}
                          label="Copy"
                          className="border-[#1E3A5F] bg-[#132236]"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Impersonator Card */}
            <div className="rounded-xl border border-[#5B1D22] bg-[#210E11] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#F87171]">Impersonator</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
              </div>

              <div className="mt-3 space-y-2.5">
                <div>
                  <p className="text-[11px] font-medium tracking-wider text-[#9A6B70]">DISPLAY NAME</p>
                  <p className="mt-0.5 text-sm font-medium text-white break-words">{impName}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium tracking-wider text-[#9A6B70]">USERNAME</p>
                  <p className="mt-0.5 text-sm font-medium text-white">
                    {impUsername !== 'N/A' ? (
                      <span className="underline decoration-white/60 underline-offset-4">{impUsername}</span>
                    ) : (
                      <span className="text-[#CBD5E1]">N/A</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium tracking-wider text-[#9A6B70]">USER ID</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm text-white tabular-nums">{impUid}</span>
                    {impUid !== 'N/A' && (
                      <CopyButton
                        value={impUid}
                        label="Copy"
                        className="border-[#5B1D22] bg-[#2E1317]"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {!hasRealUser && (
              <p className="text-xs leading-relaxed text-[#A1A1AA]">{report.description}</p>
            )}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#1D2026] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full border border-[#6E2329] bg-[#271013] px-3 py-0.5 text-xs font-medium text-[#F87171]">
                Impersonation
              </span>
              {report.status && (
                <span className="inline-flex items-center rounded-full border border-amber-600/40 bg-amber-950/40 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                  {report.status}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-[#71717A] tabular-nums">{report.report_no}</span>
          </div>

          <button
            type="button"
            onClick={handleOpenModal}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:scale-[0.99] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>Expand</span>
          </button>
        </div>
      </article>
    );
  }

  // Scams & Appealed Card
  const isAppealed = report.category === 'appealed';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#22252A] bg-[#111214] p-5 transition-colors hover:border-[#30353E]">
      <div>
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <TelegramCircleIcon className="w-6 h-6 mt-0.5" />
            <div className="min-w-0">
              <h3 className="font-display text-lg font-bold text-white leading-snug break-words">
                <span>{report.display_name}</span>
                {report.username && (
                  <>
                    <span className="mx-1.5 font-normal text-[#71717A]">-</span>
                    <span className="underline decoration-white/80 underline-offset-4 break-all">
                      {report.username}
                    </span>
                  </>
                )}
              </h3>
            </div>
          </div>

          <span className="font-display text-xl font-bold text-[#22C55E] tabular-nums whitespace-nowrap shrink-0">
            {formatAmount(report.amount)}
          </span>
        </div>

        {/* Status / UID / Copy Row */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(isAppealed || report.appeal_status) && (
            <span className="inline-flex items-center rounded-full border border-amber-600/50 bg-amber-950/50 px-3 py-0.5 text-xs font-semibold text-amber-400">
              {report.appeal_status || 'Resolved'}
            </span>
          )}
          <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
            UID: {report.uid || 'N/A'}
          </span>
          {report.uid && <CopyButton value={report.uid} label="Copy UID" />}
          <span className="ml-auto font-mono text-xs text-[#71717A] tabular-nums">
            {report.report_no}
          </span>
        </div>

        {/* Divider + Summary */}
        <div className="mt-4 pt-3.5 border-t border-[#1C1F25]">
          <p className="text-[15px] leading-relaxed text-[#E4E4E7] line-clamp-3">
            {report.description}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleOpenModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:scale-[0.99] whitespace-nowrap cursor-pointer"
        >
          <ExternalLink className="w-4 h-4 shrink-0" />
          <span>View Report</span>
        </button>

        <button
          type="button"
          onClick={handleOpenProof}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1DA1F2] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0EA5E9] active:scale-[0.99] whitespace-nowrap cursor-pointer"
        >
          <span>Proof Channel</span>
        </button>
      </div>
    </article>
  );
}
