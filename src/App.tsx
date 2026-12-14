import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  List,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AppView, LayoutMode, PlatformStats, Report, ReportCategory } from './types';
import { BRAND_NAME, LINKS } from './config/brand';
import { SEED_REPORTS } from './data/seed';
import {
  computeStatsFromReports,
  fetchReports,
  fetchStats,
  filterReportsLocally,
} from './lib/api';
import {
  getTelegramWebApp,
  initTelegramWebApp,
  openExternalUrl,
  triggerHaptic,
} from './lib/telegram';
import { BrandAvatar } from './components/BrandAvatar';
import { ReportCard } from './components/ReportCard';
import { ReportListRow } from './components/ReportListRow';
import { ReportDetailModal } from './components/ReportDetailModal';
import { DirectoryView } from './components/DirectoryView';
import { ProjectsView } from './components/ProjectsView';
import { AboutView } from './components/AboutView';
import { SubmitReportView } from './components/SubmitReportView';
import { Footer, NavigationDrawer, NetworkModal } from './components/FooterAndModals';

const PAGE_LIMIT = 6;

const CATEGORY_TABS: Array<{ id: ReportCategory; label: string }> = [
  { id: 'scams', label: 'Scams' },
  { id: 'impersonation', label: 'Impersonation' },
  { id: 'appealed', label: 'Appealed' },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('database');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [networkOpen, setNetworkOpen] = useState(false);
  const [showBanner, setShowBanner] = useState(true);

  // Database filters & pagination
  const [category, setCategory] = useState<ReportCategory>('scams');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cards');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);

  // Data state
  const [activeReports, setActiveReports] = useState<Report[]>(SEED_REPORTS);
  const activeReportsRef = useRef<Report[]>(SEED_REPORTS);
  const [reports, setReports] = useState<Report[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [stats, setStats] = useState<PlatformStats>(() => computeStatsFromReports(SEED_REPORTS));
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  // Initialize Telegram WebApp SDK on mount
  useEffect(() => {
    return initTelegramWebApp();
  }, []);

  // Sync Telegram WebApp BackButton with active overlay or sub-view
  useEffect(() => {
    const tg = getTelegramWebApp();
    const backBtn = tg?.BackButton;
    if (!backBtn) return;

    const shouldShow =
      Boolean(selectedReport) || networkOpen || drawerOpen || activeView !== 'database';

    const handleBack = () => {
      triggerHaptic('light');
      if (selectedReport) {
        setSelectedReport(null);
      } else if (networkOpen) {
        setNetworkOpen(false);
      } else if (drawerOpen) {
        setDrawerOpen(false);
      } else if (activeView !== 'database') {
        setActiveView('database');
      }
    };

    if (shouldShow) {
      backBtn.show();
      backBtn.onClick(handleBack);
    } else {
      backBtn.hide();
    }

    return () => {
      backBtn.offClick(handleBack);
    };
  }, [selectedReport, networkOpen, drawerOpen, activeView]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const refreshStatsOnly = useCallback(async (sourceOverride?: Report[]) => {
    const fallbackList = sourceOverride ?? activeReportsRef.current;
    const statsRes = await fetchStats(fallbackList);
    setStats(statsRes.data);
    if (statsRes.offlineFallback) {
      setOfflineMode(true);
    }
  }, []);

  const loadDatabase = useCallback(
    async (isManualRefresh = false, sourceOverride?: Report[]) => {
      if (isManualRefresh) {
        setSyncing(true);
      } else {
        setLoading(true);
      }

      const fallbackList = sourceOverride ?? activeReportsRef.current;

      const [reportsRes, statsRes] = await Promise.all([
        fetchReports(
          {
            category,
            q: debouncedQuery,
            page,
            limit: PAGE_LIMIT,
          },
          fallbackList
        ),
        fetchStats(fallbackList),
      ]);

      setReports(reportsRes.data.items);
      setTotalReports(reportsRes.data.total);
      setTotalPages(reportsRes.data.total_pages);
      const isOffline = reportsRes.offlineFallback || statsRes.offlineFallback;
      setOfflineMode(isOffline);

      if (!reportsRes.offlineFallback) {
        // Keep activeReports synced with loaded items for resilient client state
        setActiveReports((prev) => {
          const byId = new Map(prev.map((r) => [r.id, r]));
          for (const item of reportsRes.data.items) {
            byId.set(item.id, item);
          }
          const merged = Array.from(byId.values()).sort((a, b) => b.id - a.id);
          activeReportsRef.current = merged;
          return merged;
        });
      }

      setStats(
        statsRes.offlineFallback ? computeStatsFromReports(fallbackList) : statsRes.data
      );
      setLoading(false);
      setSyncing(false);
    },
    [category, debouncedQuery, page]
  );

  useEffect(() => {
    void loadDatabase(false);
  }, [loadDatabase]);

  // Ensure stats refresh when opening the About Us / Platform Statistics view
  useEffect(() => {
    if (activeView === 'about') {
      void refreshStatsOnly();
    }
  }, [activeView, refreshStatsOnly]);

  const handleCategoryChange = (nextCategory: ReportCategory) => {
    triggerHaptic('light');
    setCategory(nextCategory);
    setPage(1);
  };

  const handleReportCreated = (created: Report, isOffline: boolean) => {
    const nextList = [created, ...activeReportsRef.current.filter((r) => r.id !== created.id)];
    activeReportsRef.current = nextList;
    setActiveReports(nextList);

    // Immediately update stats in state without page reload
    if (isOffline) {
      setOfflineMode(true);
      setStats(computeStatsFromReports(nextList));
      const localPage = filterReportsLocally(nextList, {
        category: created.category,
        q: '',
        page: 1,
        limit: PAGE_LIMIT,
      });
      setReports(localPage.items);
      setTotalReports(localPage.total);
      setTotalPages(localPage.total_pages);
    } else {
      setStats((prev) => ({
        ...prev,
        by_category: {
          ...prev.by_category,
          [created.category]: (prev.by_category[created.category] ?? 0) + 1,
        },
        live_total_reports: prev.live_total_reports + 1,
        live_total_amount: prev.live_total_amount + (Number(created.amount) || 0),
        verified_reports: prev.verified_reports + 1,
        total_scam_reports: prev.total_scam_reports + 1,
        lost_to_scams: Math.round(prev.lost_to_scams + (Number(created.amount) || 0)),
      }));
    }

    setCategory(created.category);
    setPage(1);
    setSearchInput('');
    setDebouncedQuery('');

    if (!isOffline) {
      void loadDatabase(true, nextList);
    }
  };

  const handleReportUpdated = (updated: Report, isOffline: boolean) => {
    const nextList = activeReportsRef.current.map((r) => (r.id === updated.id ? updated : r));
    activeReportsRef.current = nextList;
    setActiveReports(nextList);
    setSelectedReport(updated);

    if (isOffline) {
      setStats(computeStatsFromReports(nextList));
      const localPage = filterReportsLocally(nextList, {
        category,
        q: debouncedQuery,
        page,
        limit: PAGE_LIMIT,
      });
      setReports(localPage.items);
      setTotalReports(localPage.total);
      setTotalPages(localPage.total_pages);
    } else {
      void loadDatabase(true, nextList);
    }
  };

  const handleNavigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[var(--tg-viewport-stable-height)] flex flex-col bg-[#09090B] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#181A20] bg-[#09090B]/92 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Custom Circular PFP + Brand Title */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              handleNavigate('database');
            }}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DA1F2] rounded-full"
          >
            <BrandAvatar size="sm" />
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              {BRAND_NAME}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'database', label: 'Database' },
                { id: 'directory', label: 'Middlemen' },
                { id: 'projects', label: 'Projects' },
                { id: 'about', label: 'About Us' },
                { id: 'submit', label: 'Submit' },
              ] as Array<{ id: AppView; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  handleNavigate(item.id);
                }}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === item.id
                    ? 'text-white font-semibold'
                    : 'hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Desktop Primary Action + Mobile Hamburger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.BOT);
              }}
              className="hidden md:inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#1DA1F2] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0EA5E9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join Telegram
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setDrawerOpen(true);
              }}
              aria-label="Open menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#E4E4E7] hover:bg-[#16181D] hover:text-white transition-colors md:hidden cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8">
        {/* Optional Announcement Banner Slot */}
        {showBanner && activeView === 'database' && (
          <div className="mb-7 mx-auto max-w-3xl rounded-2xl border border-[#1E3A5F]/80 bg-gradient-to-r from-[#0F1E36] via-[#132645] to-[#0E1B30] px-4 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                openExternalUrl(LINKS.CHANNEL);
              }}
              className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
            >
              <BrandAvatar size="sm" />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white truncate">
                  @FraudsWatchlist Verified Alerts
                </p>
                <p className="text-xs text-[#93C5FD] truncate">
                  Real-time scam proofs, impersonator UIDs, and instant bot lookup.
                </p>
              </div>
              <ExternalLink className="w-4 h-4 text-[#93C5FD] shrink-0 hidden sm:block" />
            </button>

            <button
              type="button"
              onClick={() => setShowBanner(false)}
              aria-label="Dismiss announcement"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#93C5FD] hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active View Routing */}
        {activeView === 'database' && (
          <section className="space-y-6">
            {/* Hero Title & Subtitle */}
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <h1
                className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                Scam Report Database
              </h1>
              <p className="text-base text-[#A1A1AA] leading-relaxed">
                Access verified scam reports and take control of your online safety. Knowledge is
                protection.
              </p>
            </div>

            {/* Search Input + Sync Button */}
            <div className="mx-auto max-w-2xl flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#71717A]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by UID or @username"
                  aria-label="Search reports by UID or username"
                  className="w-full min-h-[50px] rounded-xl border border-[#22252A] bg-[#0D0E11] pl-12 pr-10 py-3 text-base text-white placeholder-[#71717A] focus:border-[#1DA1F2] focus:outline-none transition-colors"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  void loadDatabase(true);
                }}
                disabled={syncing}
                aria-label="Refresh reports from backend"
                title="Refresh database"
                className="min-h-[50px] min-w-[50px] inline-flex items-center justify-center rounded-xl border border-[#22252A] bg-[#0D0E11] px-3.5 text-[#D4D4D8] hover:border-[#3A404B] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Segmented Category Tabs + Layout Switcher Row */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              {/* Category Tabs */}
              <div
                className="inline-grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-2xl border border-[#22252A] bg-[#0D0E11] p-1.5"
                role="tablist"
                aria-label="Report categories"
              >
                {CATEGORY_TABS.map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleCategoryChange(tab.id)}
                      className={`min-h-[42px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-[#09090B] shadow-sm'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Layout Switcher & Directory Shortcut */}
              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                <div
                  className="inline-flex items-center gap-1 rounded-2xl border border-[#22252A] bg-[#0D0E11] p-1.5"
                  role="group"
                  aria-label="Layout mode"
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setLayoutMode('cards');
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      layoutMode === 'cards'
                        ? 'bg-white text-[#09090B]'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0" />
                    <span>Cards</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setLayoutMode('list');
                    }}
                    className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      layoutMode === 'list'
                        ? 'bg-white text-[#09090B]'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <List className="w-4 h-4 shrink-0" />
                    <span>List</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    handleNavigate('directory');
                  }}
                  className="min-h-[48px] inline-flex items-center gap-1.5 rounded-2xl border border-[#22252A] bg-[#111214] px-3.5 py-2 text-xs font-semibold text-[#D4D4D8] hover:border-[#3A404B] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#1DA1F2] shrink-0" />
                  <span>Middlemen</span>
                </button>
              </div>
            </div>

            {/* Quiet Offline Fallback Notice (only if backend unreachable) */}
            {offlineMode && (
              <div className="rounded-xl border border-amber-700/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-300 flex items-center justify-between gap-3">
                <span>Backend offline — showing local verified seed archive.</span>
                <button
                  type="button"
                  onClick={() => void loadDatabase(true)}
                  className="underline underline-offset-2 font-semibold hover:text-white cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Report Results */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-64 rounded-2xl border border-[#22252A] bg-[#111214] p-5 animate-pulse space-y-4"
                  >
                    <div className="flex justify-between">
                      <div className="h-5 w-40 rounded bg-[#1E2128]" />
                      <div className="h-5 w-14 rounded bg-[#1E2128]" />
                    </div>
                    <div className="h-4 w-32 rounded bg-[#1A1D24]" />
                    <div className="space-y-2 pt-2">
                      <div className="h-3.5 w-full rounded bg-[#1A1D24]" />
                      <div className="h-3.5 w-5/6 rounded bg-[#1A1D24]" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-6">
                      <div className="h-11 rounded-xl bg-[#1E2128]" />
                      <div className="h-11 rounded-xl bg-[#1E2128]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : reports.length === 0 ? (
              <div className="rounded-2xl border border-[#22252A] bg-[#111214] p-10 text-center space-y-3">
                <p className="font-display text-lg font-bold text-white">No matching reports found</p>
                <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
                  {debouncedQuery
                    ? `No ${category} entries matched "${debouncedQuery}". Try searching another UID, @username, or switch tabs.`
                    : `There are currently no entries in the ${category} category.`}
                </p>
                {debouncedQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="mt-2 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#E4E4E7] cursor-pointer"
                  >
                    Clear Search
                  </button>
                )}
              </div>
            ) : layoutMode === 'cards' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {reports.map((report) => (
                  <ReportCard
                    key={report.id}
                    report={report}
                    onViewReport={(r) => setSelectedReport(r)}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#22252A] bg-[#111214] divide-y divide-[#22252A]">
                {reports.map((report) => (
                  <ReportListRow
                    key={report.id}
                    report={report}
                    onViewReport={(r) => setSelectedReport(r)}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {!loading && totalReports > 0 && (
              <div className="pt-4 flex flex-col items-center gap-2.5">
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => {
                      triggerHaptic('light');
                      setPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[44px] min-w-[92px] inline-flex items-center justify-center gap-1 rounded-xl border border-[#22252A] bg-[#111214] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-[#3A404B] hover:bg-[#191C22] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Prev</span>
                  </button>

                  <span className="font-mono text-xs text-[#9CA3AF] tabular-nums px-2">
                    {page} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => {
                      triggerHaptic('light');
                      setPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="min-h-[44px] min-w-[92px] inline-flex items-center justify-center gap-1 rounded-xl border border-[#22252A] bg-[#111214] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-[#3A404B] hover:bg-[#191C22] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#71717A] tabular-nums">
                  Showing {reports.length} of {totalReports} {category} reports
                </p>
              </div>
            )}
          </section>
        )}

        {activeView === 'directory' && <DirectoryView />}
        {activeView === 'projects' && <ProjectsView />}
        {activeView === 'about' && (
          <AboutView
            stats={stats}
            refreshing={syncing}
            onRefreshStats={() => {
              triggerHaptic('light');
              void loadDatabase(true);
            }}
          />
        )}
        {activeView === 'submit' && (
          <SubmitReportView
            activeReports={activeReports}
            onReportCreated={handleReportCreated}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenNetwork={() => setNetworkOpen(true)}
        onNavigateSubmit={() => handleNavigate('submit')}
      />

      {/* Overlays & Modals */}
      <NavigationDrawer
        open={drawerOpen}
        activeView={activeView}
        onClose={() => setDrawerOpen(false)}
        onNavigate={handleNavigate}
      />

      <ReportDetailModal
        report={selectedReport}
        activeReports={activeReports}
        onClose={() => setSelectedReport(null)}
        onReportUpdated={handleReportUpdated}
      />

      <NetworkModal open={networkOpen} onClose={() => setNetworkOpen(false)} />
    </div>
  );
}
