import { ExternalLink } from 'lucide-react';
import type { Report } from '../types';
import { openExternalUrl, triggerHaptic } from '../lib/telegram';
import { CopyButton } from './CopyButton';

interface ReportListRowProps {
  report: Report;
  onViewReport: (report: Report) => void;
}

function formatAmount(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReportListRow({ report, onViewReport }: ReportListRowProps) {
  const handleProof = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('light');
    openExternalUrl(report.proof_link);
  };

  if (report.category === 'impersonation') {
    const subtitle = report.real_name ? `Impersonating ${report.real_name}` : report.description;

    return (
      <div className="p-5 transition-colors hover:bg-[#15171B]">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2 min-w-0">
            <h3 className="font-display text-lg font-bold text-white leading-snug break-words">
              {report.display_name}
              {report.username && (
                <>
                  <span className="mx-1.5 font-normal text-[#71717A]">-</span>
                  <span className="underline decoration-white/80 underline-offset-4 break-all">
                    {report.username}
                  </span>
                </>
              )}
            </h3>
            <p className="text-sm text-[#D4D4D8] line-clamp-2">{subtitle}</p>
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <span className="font-mono text-xs text-[#71717A] tabular-nums">{report.report_no}</span>
              <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
                UID: {report.uid || 'N/A'}
              </span>
              {report.uid && <CopyButton value={report.uid} label="Copy UID" />}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="inline-flex items-center rounded-full border border-[#6E2329] bg-[#271013] px-3 py-0.5 text-xs font-medium text-[#F87171]">
                Impersonation
              </span>
              {report.status && (
                <span className="inline-flex items-center rounded-full border border-amber-600/40 bg-amber-950/40 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                  {report.status}
                </span>
              )}
            </div>
          </div>

          <div className="md:w-44 shrink-0 pt-1 md:pt-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onViewReport(report);
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>Expand</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 transition-colors hover:bg-[#15171B]">
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-6">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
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
            {(report.category === 'appealed' || report.appeal_status) && (
              <span className="inline-flex items-center rounded-full border border-amber-600/50 bg-amber-950/50 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
                {report.appeal_status || 'Resolved'}
              </span>
            )}
          </div>

          <p className="text-sm text-[#D4D4D8] line-clamp-2 leading-relaxed">{report.description}</p>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <span className="font-mono text-xs text-[#71717A] tabular-nums">{report.report_no}</span>
            <span className="font-mono text-xs italic text-[#9CA3AF] tabular-nums">
              UID: {report.uid || 'N/A'}
            </span>
            {report.uid && <CopyButton value={report.uid} label="Copy UID" />}
          </div>
        </div>

        <div className="flex flex-col gap-3 md:items-end shrink-0">
          <span className="font-display text-xl font-bold text-[#22C55E] tabular-nums">
            {formatAmount(report.amount)}
          </span>

          <div className="grid grid-cols-2 gap-2.5 w-full md:w-auto">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onViewReport(report);
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] whitespace-nowrap cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>View Report</span>
            </button>

            <button
              type="button"
              onClick={handleProof}
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#1DA1F2] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0EA5E9] whitespace-nowrap cursor-pointer"
            >
              Proof Channel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
