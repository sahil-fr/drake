import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Database,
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
import { ApiError, fetchReports, fetchStats } from './lib/api';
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
import { Footer, NavigationDrawer } from './components/FooterAndModals';

const PAGE_LIMIT = 6;

const CATEGORY_TABS: Array<{ id: ReportCategory; label: string }> = [
  { id: 'scams', label: 'Scams' },
  { id: 'impersonation', label: 'Impersonation' },
  { id: 'appealed', label: 'Appealed' },
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('database');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Database filters & pagination
  const [category, setCategory] = useState<ReportCategory>('scams');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('cards');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);

  // Live Neon PostgreSQL state (no mock/seed data)
  const [reports, setReports] = useState<Report[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [dbError, setDbError] = useState<{ message: string; code?: string } | null>(null);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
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
      Boolean(selectedReport) || drawerOpen || activeView !== 'database';

    const handleBack = () => {
      triggerHaptic('light');
      if (selectedReport) {
        setSelectedReport(null);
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
  }, [selectedReport, drawerOpen, activeView]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const refreshStatsOnly = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const nextStats = await fetchStats();
      setStats(nextStats);
    } catch (err) {
      setStats(null);
      setStatsError(
        err instanceof Error ? err.message : 'Unable to load statistics from Neon PostgreSQL.'
      );
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadDatabase = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setSyncing(true);
      } else {
        setLoading(true);
      }
      setDbError(null);
      setStatsError(null);

      const [reportsOutcome, statsOutcome] = await Promise.allSettled([
        fetchReports({
          category,
          q: debouncedQuery,
          page,
          limit: PAGE_LIMIT,
        }),
        fetchStats(),
      ]);

      if (reportsOutcome.status === 'fulfilled') {
        setReports(reportsOutcome.value.items);
        setTotalReports(reportsOutcome.value.total);
        setTotalPages(reportsOutcome.value.total_pages);
      } else {
        const err = reportsOutcome.reason;
        setReports([]);
        setTotalReports(0);
        setTotalPages(1);
        setDbError({
          message:
            err instanceof Error
              ? err.message
              : 'Unable to load reports from Neon PostgreSQL.',
          code: err instanceof ApiError ? err.code : undefined,
        });
      }

      if (statsOutcome.status === 'fulfilled') {
        setStats(statsOutcome.value);
      } else {
        const err = statsOutcome.reason;
        setStats(null);
        setStatsError(
          err instanceof Error
            ? err.message
            : 'Unable to load statistics from Neon PostgreSQL.'
        );
      }

      setLoading(false);
      setSyncing(false);
    },
    [category, debouncedQuery, page]
  );

  useEffect(() => {
    void loadDatabase(false);
  }, [loadDatabase]);

  // Refresh stats when navigating to About Us view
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

  const handleReportCreated = (created: Report) => {
    setCategory(created.category);
    setPage(1);
    setSearchInput('');
    setDebouncedQuery('');
    void loadDatabase(true);
  };

  const handleReportUpdated = (updated: Report) => {
    setSelectedReport(updated);
    void loadDatabase(true);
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
                { id: 'directory', label: 'Middleman' },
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
                openExternalUrl(LINKS.CHANNEL);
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
                aria-label="Refresh reports from database"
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
                  <span>Middleman</span>
                </button>
              </div>
            </div>

            {/* Report Results: Loading / Error / Empty / Data */}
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
            ) : dbError ? (
              <div className="rounded-2xl border border-red-800/50 bg-[#160F10] p-8 text-center space-y-3 max-w-xl mx-auto">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-950/70 text-red-400">
                  {dbError.code === 'DATABASE_NOT_CONFIGURED' ? (
                    <Database className="w-6 h-6" />
                  ) : (
                    <AlertCircle className="w-6 h-6" />
                  )}
                </div>
                <h2 className="font-display text-lg font-bold text-white">
                  {dbError.code === 'DATABASE_NOT_CONFIGURED'
                    ? 'Database Connection Required'
                    : 'Failed to Load Reports'}
                </h2>
                <p className="text-sm text-[#D4D4D8] leading-relaxed">{dbError.message}</p>
                {dbError.code === 'DATABASE_NOT_CONFIGURED' && (
                  <p className="text-xs text-[#9CA3AF]">
                    Set the backend environment variable{' '}
                    <code className="font-mono text-white">DATABASE_URL</code> with your Neon
                    PostgreSQL connection string, then retry.
                  </p>
                )}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void loadDatabase(true)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-white px-5 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#E4E4E7] transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                    <span>Retry Connection</span>
                  </button>
                </div>
              </div>
            ) : reports.length === 0 ? (
              <div className="rounded-2xl border border-[#22252A] bg-[#111214] p-10 text-center space-y-3">
                <p className="font-display text-lg font-bold text-white">No matching reports found</p>
                <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
                  {debouncedQuery
                    ? `No ${category} entries matched "${debouncedQuery}". Try searching another UID, @username, or switch tabs.`
                    : `There are currently no approved entries in the ${category} category.`}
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
                    key={String(report.id)}
                    report={report}
                    onViewReport={(r) => setSelectedReport(r)}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#22252A] bg-[#111214] divide-y divide-[#22252A]">
                {reports.map((report) => (
                  <ReportListRow
                    key={String(report.id)}
                    report={report}
                    onViewReport={(r) => setSelectedReport(r)}
                  />
                ))}
              </div>
            )}

            {/* Pagination Controls (counter text removed across all categories) */}
            {!loading && !dbError && totalReports > 0 && (
              <div className="pt-4 flex items-center justify-center gap-3">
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
            )}
          </section>
        )}

        {activeView === 'directory' && <DirectoryView />}
        {activeView === 'projects' && <ProjectsView />}
        {activeView === 'about' && (
          <AboutView
            stats={stats}
            loading={statsLoading}
            error={statsError}
            refreshing={syncing}
            onRefreshStats={() => {
              triggerHaptic('light');
              void refreshStatsOnly();
            }}
          />
        )}
        {activeView === 'submit' && <SubmitReportView onReportCreated={handleReportCreated} />}
      </main>

      {/* Footer */}
      <Footer />

      {/* Overlays & Modals */}
      <NavigationDrawer
        open={drawerOpen}
        activeView={activeView}
        onClose={() => setDrawerOpen(false)}
        onNavigate={handleNavigate}
      />

      <ReportDetailModal
        report={selectedReport}
        onClose={() => setSelectedReport(null)}
        onReportUpdated={handleReportUpdated}
      />
    </div>
  );
}
