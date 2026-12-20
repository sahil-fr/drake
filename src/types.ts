export type ReportCategory = 'scams' | 'impersonation' | 'appealed';

export type LayoutMode = 'cards' | 'list';

export type AppView = 'database' | 'directory' | 'projects' | 'about' | 'submit';

export interface Report {
  id: number | string;
  report_no: string;
  category: ReportCategory;
  display_name: string;
  username: string;
  uid: string;
  amount: number;
  description: string;
  proof_link: string;
  appeal_status?: string | null;
  status?: string | null;
  real_name?: string | null;
  real_username?: string | null;
  real_uid?: string | null;
  imp_name?: string | null;
  imp_username?: string | null;
  imp_uid?: string | null;
  created_at: string;
}

export interface PaginatedReportsResponse {
  items: Report[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface PlatformStats {
  by_category: Record<ReportCategory, number>;
  live_total_reports: number;
  live_total_amount: number;
  verified_reports: number;
  total_scam_reports: number;
  lost_to_scams: number;
  average_handling_time: string;
}

export interface CreateReportInput {
  category: ReportCategory;
  display_name: string;
  username: string;
  uid: string;
  amount: number;
  description: string;
  proof_link: string;
  real_name?: string;
  real_username?: string;
  real_uid?: string;
  imp_name?: string;
  imp_username?: string;
  imp_uid?: string;
}

export interface TrustedProfile {
  id: string;
  displayName: string;
  handle: string;
  uid: string;
  role: string;
  avatarUrl: string;
  telegramUrl: string;
  initials: string;
}

export interface ProjectItem {
  id: string;
  handle: string;
  title: string;
  description: string;
  url: string;
  logoUrl?: string;
  badgeText: string;
  accentColor: string;
}
