'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderKanban,
  Info,
  LogOut,
  Menu,
  PhoneOff,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  BUILTIN_OPTIONS,
  computeStats,
  dhakaToday,
  isBadCall,
} from '@/lib/constants';
import { exportIssuesToXlsx } from '@/lib/excel';
import type {
  ActivityEvent,
  DashboardStats,
  IssueRecord,
  SessionUser,
  TrackerOptions,
} from '@/lib/types';
import AgentMapModal from './AgentMapModal';
import DashboardView from './DashboardView';
import ExcelImportModal from './ExcelImportModal';
import IssueModal from './IssueModal';
import IssuesTable from './IssuesTable';
import LoginScreen from './LoginScreen';
import MonthlyReportView from './MonthlyReportView';

type ViewKey = 'dash' | 'all' | 'mine' | 'monthly' | 'notpick';

function formatDateStr(d: Date): string {
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function IssueTrackerApp() {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string>('');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [adminClaimAvailable, setAdminClaimAvailable] = useState(false);
  const [blobConfigured, setBlobConfigured] = useState(false);

  const [options, setOptions] = useState<TrackerOptions>(BUILTIN_OPTIONS);
  const [issues, setIssues] = useState<IssueRecord[]>([]);
  const [agents, setAgents] = useState<string[]>([]);
  const [activity, setActivity] = useState<{ events: ActivityEvent[]; users: string[] }>({
    events: [],
    users: [],
  });
  const [today, setToday] = useState<string>(dhakaToday());
  const [stats, setStats] = useState<DashboardStats>({
    total: 0,
    today: 0,
    solved: 0,
    pending: 0,
    processing: 0,
    unsolved: 0,
    followUp: 0,
    notPick: 0,
    mine: 0,
    solveRate: 0,
    open: 0,
  });

  const [view, setView] = useState<ViewKey>('all');
  const [sideCollapsed, setSideCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fAgent, setFAgent] = useState('');
  const [fType, setFType] = useState('');
  const [fCall, setFCall] = useState('');
  const [fDatePreset, setFDatePreset] = useState('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');

  // Modals
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<IssueRecord | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [agentMapOpen, setAgentMapOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);

  const notify = useCallback((msg: string, err = false) => {
    setToast({ msg, err });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial server status check
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/status');
        const data = await res.json();
        if (!active) return;
        setPreviewMode(Boolean(data.previewMode));
        setAdminClaimAvailable(Boolean(data.adminClaimAvailable));
        setBlobConfigured(Boolean(data.blobConfigured));
      } catch {
        // ignore
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadWorkspaceData = useCallback(
    async (authToken: string) => {
      setRefreshing(true);
      try {
        const res = await fetch('/api/init', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          if (res.status === 401) {
            setUser(null);
            setToken('');
          }
          notify(data.message || 'Failed to load workspace data.', true);
          return;
        }
        setUser(data.user);
        setOptions(data.options || BUILTIN_OPTIONS);
        setIssues(data.issues || []);
        setAgents(data.agents || []);
        setActivity(data.activity || { events: [], users: [] });
        setToday(data.today || dhakaToday());
        setStats(
          data.stats || computeStats(data.issues || [], data.user?.name || '', data.today || dhakaToday())
        );
        setPreviewMode(Boolean(data.previewMode));
        setBlobConfigured(Boolean(data.blobConfigured));
      } catch {
        notify('Network error loading workspace.', true);
      } finally {
        setRefreshing(false);
      }
    },
    [notify]
  );

  function handleAuthenticated(newToken: string, newUser: SessionUser, isPreview: boolean) {
    setToken(newToken);
    setUser(newUser);
    setPreviewMode(isPreview);
    setWelcomeDismissed(false);
    loadWorkspaceData(newToken);
  }

  function handleSignOut() {
    setToken('');
    setUser(null);
    setIssues([]);
    setView('all');
  }

  function handleDatePresetChange(preset: string) {
    setFDatePreset(preset);
    const base = today ? new Date(`${today}T00:00:00`) : new Date();
    let from = '';
    let to = '';
    if (preset === 'today') {
      from = formatDateStr(base);
      to = from;
    } else if (preset === '7d') {
      const d = new Date(base);
      d.setDate(d.getDate() - 6);
      from = formatDateStr(d);
      to = formatDateStr(base);
    } else if (preset === 'month') {
      from = formatDateStr(new Date(base.getFullYear(), base.getMonth(), 1));
      to = formatDateStr(new Date(base.getFullYear(), base.getMonth() + 1, 0));
    } else if (preset === 'lastmonth') {
      from = formatDateStr(new Date(base.getFullYear(), base.getMonth() - 1, 1));
      to = formatDateStr(new Date(base.getFullYear(), base.getMonth(), 0));
    }
    if (preset !== 'custom') {
      setFFrom(from);
      setFTo(to);
    }
  }

  const filteredIssues = useMemo(() => {
    const query = q.trim().toLowerCase();
    return issues.filter((iss) => {
      if (view === 'mine' && (!user || iss.agent !== user.name)) return false;
      if (view === 'notpick' && (!isBadCall(iss) || iss.issueStatus === 'Solved')) return false;
      if (fStatus && iss.issueStatus !== fStatus) return false;
      if (fAgent && iss.agent !== fAgent) return false;
      if (fType && iss.issueType !== fType) return false;
      if (fCall && iss.callStatus !== fCall) return false;
      if (fFrom && iss.date < fFrom) return false;
      if (fTo && iss.date > fTo) return false;
      if (query) {
        const hay = `${iss.orderId} ${iss.contact} ${iss.bookName} ${iss.agent} ${iss.issueType} ${iss.comments}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [issues, view, user, fStatus, fAgent, fType, fCall, fFrom, fTo, q]);

  function openNewIssue() {
    setEditingIssue(null);
    setIssueModalOpen(true);
    setMobileMenuOpen(false);
  }

  function openEditIssue(iss: IssueRecord) {
    setEditingIssue(iss);
    setIssueModalOpen(true);
  }

  function handleExportExcel() {
    const target = view === 'monthly' ? issues : filteredIssues;
    if (!target.length) {
      notify('No issues to export.', true);
      return;
    }
    exportIssuesToXlsx(target, `TRSP-Issues-${today}.xlsx`);
    notify(`Exported ${target.length} issues to Excel (.xlsx).`);
    setMobileMenuOpen(false);
  }

  function handleSelectView(v: ViewKey) {
    setView(v);
    setMobileMenuOpen(false);
  }

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#5f6f66]">
        Loading TRSP Issue Tracker…
      </div>
    );
  }

  if (!user || !token) {
    return (
      <LoginScreen
        previewMode={previewMode}
        adminClaimAvailable={adminClaimAvailable}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const pageTitleMap: Record<ViewKey, string> = {
    all: 'TRSP Issue Tracker',
    mine: 'My Issues',
    monthly: 'Monthly Report',
    notpick: 'Customer Not Pick',
    dash: 'Dashboard',
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex flex-col items-center gap-2.5 pt-2 pb-4 px-2 text-center">
        <div className="w-20 h-20 rounded-full border-[3px] border-[#c0392b] bg-white flex flex-col items-center justify-center shadow-sm">
          <BookOpen className="w-6 h-6 text-[#14532d]" />
          <span className="text-[11px] font-extrabold tracking-widest text-[#17211c] mt-0.5">
            TRSP
          </span>
        </div>
        <div className="text-lg font-extrabold tracking-tight text-[#14532d]">
          TRSP <span className="text-[#17211c] font-bold">Issue Tracker</span>
        </div>
      </div>

      {/* Menu */}
      <div className="text-[11px] tracking-widest text-[#5f6f66] px-2.5 pt-3 pb-1.5 font-semibold">
        MENU
      </div>
      <nav className="space-y-0.5">
        <button
          type="button"
          onClick={() => handleSelectView('dash')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap ${
            view === 'dash'
              ? 'bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white font-semibold shadow-md'
              : 'text-[#17211c] hover:bg-white/80'
          }`}
        >
          <TrendingUp className="w-4 h-4 shrink-0" />
          <span>Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('all')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap ${
            view === 'all'
              ? 'bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white font-semibold shadow-md'
              : 'text-[#17211c] hover:bg-white/80'
          }`}
        >
          <FolderKanban className="w-4 h-4 shrink-0" />
          <span>All Issues</span>
          <span
            className={`ml-auto px-2 py-0.5 rounded-full text-xs font-mono-tabular ${
              view === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-[#172b22]/10 text-[#5f6f66]'
            }`}
          >
            {stats.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('mine')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap ${
            view === 'mine'
              ? 'bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white font-semibold shadow-md'
              : 'text-[#17211c] hover:bg-white/80'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span>My Issues</span>
          <span
            className={`ml-auto px-2 py-0.5 rounded-full text-xs font-mono-tabular ${
              view === 'mine'
                ? 'bg-white/20 text-white'
                : 'bg-[#172b22]/10 text-[#5f6f66]'
            }`}
          >
            {stats.mine}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('monthly')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap ${
            view === 'monthly'
              ? 'bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white font-semibold shadow-md'
              : 'text-[#17211c] hover:bg-white/80'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>Monthly Report</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('notpick')}
          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all whitespace-nowrap ${
            view === 'notpick'
              ? 'bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white font-semibold shadow-md'
              : 'text-[#17211c] hover:bg-white/80'
          }`}
        >
          <PhoneOff className="w-4 h-4 shrink-0" />
          <span>Customer Not Pick</span>
          <span
            className={`ml-auto px-2 py-0.5 rounded-full text-xs font-mono-tabular ${
              view === 'notpick'
                ? 'bg-white/20 text-white'
                : 'bg-[#172b22]/10 text-[#5f6f66]'
            }`}
          >
            {stats.notPick}
          </span>
        </button>
      </nav>

      {/* Workspace */}
      <div className="text-[11px] tracking-widest text-[#5f6f66] px-2.5 pt-4 pb-1.5 font-semibold">
        WORKSPACE
      </div>
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={openNewIssue}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#17211c] hover:bg-white/80 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4 text-[#177a52] shrink-0" />
          <span>+ New Issue</span>
        </button>

        <button
          type="button"
          onClick={() => {
            loadWorkspaceData(token);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#17211c] hover:bg-white/80 transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-4 h-4 text-[#2563eb] shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>

        <button
          type="button"
          onClick={handleExportExcel}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#17211c] hover:bg-white/80 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4 text-[#177a52] shrink-0" />
          <span>Export .xlsx</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!user.isAdmin) {
              notify('শুধুমাত্র Admin Excel/CSV ডাটা ইমপোর্ট করতে পারবেন।', true);
              return;
            }
            setImportModalOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#17211c] hover:bg-white/80 transition-colors whitespace-nowrap"
        >
          <Upload className="w-4 h-4 text-[#b7791f] shrink-0" />
          <span>Import .xlsx / .csv</span>
        </button>

        {user.isAdmin && (
          <button
            type="button"
            onClick={() => {
              setAgentMapOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#17211c] hover:bg-white/80 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[#6b3fc4] shrink-0" />
            <span>AgentMap Settings</span>
          </button>
        )}
      </div>

      {/* Bottom Agent Card */}
      <div className="mt-auto pt-4">
        <div className="bg-white/90 backdrop-blur-md border border-white/80 rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#17211c] truncate">{user.name}</div>
              <div className="text-xs text-[#5f6f66] break-all mt-0.5">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 rounded-lg text-[#5f6f66] hover:bg-red-50 hover:text-red-600 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <span
            className={`inline-block mt-2 text-[11px] px-2.5 py-0.5 rounded-md font-semibold ${
              user.isAdmin
                ? 'bg-[#e2f2e7] text-[#2f7d4f]'
                : 'bg-[#e3ecfd] text-[#2563eb]'
            }`}
          >
            {user.role}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen relative">
      {/* Desktop Sidebar */}
      {!sideCollapsed && (
        <aside className="hidden md:flex w-[248px] shrink-0 bg-white/60 backdrop-blur-xl border-r border-white/70 px-3 py-4 sticky top-0 h-screen flex-col">
          {sidebarContent}
        </aside>
      )}

      {/* Desktop Collapse Toggle */}
      <button
        type="button"
        onClick={() => setSideCollapsed((v) => !v)}
        title={sideCollapsed ? 'Show sidebar' : 'Hide sidebar'}
        aria-label={sideCollapsed ? 'Show sidebar' : 'Hide sidebar'}
        className={`hidden md:flex fixed top-3.5 z-40 w-8 h-8 rounded-full border border-white/80 bg-white/90 shadow-md items-center justify-center text-[#177a52] hover:bg-white transition-all ${
          sideCollapsed ? 'left-3' : 'left-[232px]'
        }`}
      >
        {sideCollapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
      </button>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[260px] max-w-[85vw] bg-[#f4f9f6] h-full p-4 shadow-2xl overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg text-[#5f6f66] hover:bg-black/5"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 sm:px-7 py-6 pb-16">
        {/* Preview Mode Dismissible Banner */}
        {previewMode && !previewDismissed && (
          <div className="mb-3 rounded-2xl bg-sky-50/90 border border-sky-200 px-4 py-2.5 text-xs text-sky-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-sky-700 shrink-0" />
              <span>
                <b>Preview Mode (No DB connected yet)</b> — Running with 6 seeded sample issues in memory. Set <code className="font-mono">DATABASE_URL</code> in environment variables to enable Neon Postgres persistence.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewDismissed(true)}
              className="p-1 rounded-md text-sky-700 hover:bg-sky-200/50 shrink-0"
              aria-label="Dismiss preview notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Welcome Banner for Auto-Registered Agents */}
        {!user.isMapped && !welcomeDismissed && (
          <div className="mb-4 rounded-2xl bg-[#fff7e0]/90 backdrop-blur-sm border border-[#eed9a0] px-4 py-3 text-sm text-[#6d5410] flex items-start justify-between gap-3">
            <div>
              স্বাগতম! আপনি নতুন Agent হিসেবে অটো যোগ হয়ে যাবেন — আপনার নাম{' '}
              <b>{user.name}</b> (আপনার ইমেইল থেকে নেওয়া, লক থাকবে)। আপনি Issue তুলতে ও এডিট করতে পারবেন। নামটা বদলাতে চাইলে Admin-কে বলুন, AgentMap-এ ঠিক করে দেবেন।
            </div>
            <button
              type="button"
              onClick={() => setWelcomeDismissed(true)}
              className="p-1 rounded-md text-[#6d5410] hover:bg-amber-200/40 shrink-0"
              aria-label="Dismiss welcome banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Topbar */}
        <header className="flex items-center gap-3 flex-wrap mb-5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-xl border border-white/80 bg-white/90 text-[#17211c] shadow-sm"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="w-9 h-9 rounded-full border-2 border-[#c0392b] bg-white flex items-center justify-center shadow-sm shrink-0">
            <BookOpen className="w-4 h-4 text-[#14532d]" />
          </div>

          <h1 className="text-2xl sm:text-[27px] font-extrabold tracking-tight bg-gradient-to-r from-[#14532d] to-[#0d9488] bg-clip-text text-transparent">
            {pageTitleMap[view]}
          </h1>

          <div className="ml-auto flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadWorkspaceData(token)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/80 bg-white/90 text-sm font-medium text-[#17211c] shadow-sm hover:bg-white transition-all whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 text-[#2563eb] ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={openNewIssue}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-sm font-semibold shadow-md hover:brightness-105 transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Issue</span>
            </button>
          </div>
        </header>

        {/* 8 KPI Cards (shown on All Issues, My Issues, Customer Not Pick) */}
        {view !== 'dash' && view !== 'monthly' && (
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 mb-5">
            {[
              { n: stats.total, t: 'Total Issues', filter: 'all', bar: 'from-[#1d9e75] to-[#34c98a]' },
              { n: stats.pending, t: 'Pending', filter: 'Pending', bar: 'from-[#2563eb] to-[#60a5fa]' },
              { n: stats.processing, t: 'Processing', filter: 'Processing', bar: 'from-[#d9930d] to-[#f59e0b]' },
              { n: stats.followUp, t: 'Follow Up', filter: 'Follow Up', bar: 'from-[#2f6fed] to-[#38bdf8]' },
              { n: stats.solved, t: 'Solved', filter: 'Solved', bar: 'from-[#7c4dff] to-[#a78bfa]' },
              { n: stats.unsolved, t: 'Unsolved', filter: 'Unsolved', bar: 'from-[#059669] to-[#34d399]' },
              { n: stats.notPick, t: 'Customer Not Pick', filter: 'notpick', bar: 'from-[#dc2626] to-[#f97316]' },
              { n: `${stats.solveRate}%`, t: 'Solve Rate', filter: 'all', bar: 'from-[#0d9488] to-[#2dd4bf]' },
            ].map((c) => (
              <button
                key={c.t}
                type="button"
                onClick={() => {
                  if (c.filter === 'notpick') {
                    setView('notpick');
                  } else {
                    setView('all');
                    setFStatus(c.filter === 'all' ? '' : c.filter);
                  }
                }}
                className="relative overflow-hidden text-left bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${c.bar}`} />
                <div className="text-2xl sm:text-[28px] font-extrabold font-mono-tabular text-[#17211c] leading-tight">
                  {c.n}
                </div>
                <div className="text-xs text-[#5f6f66] mt-1">{c.t}</div>
              </button>
            ))}
          </section>
        )}

        {/* Search & Filters Toolbar (shown on table views) */}
        {view !== 'dash' && view !== 'monthly' && (
          <section className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-3.5 shadow-sm mb-4 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5f6f66] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search: Order ID, Phone, Book Name, Agent…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75] focus:ring-2 focus:ring-[#1d9e75]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75]"
              >
                <option value="">All Status</option>
                {options.issueStatus.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={fAgent}
                onChange={(e) => setFAgent(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75]"
              >
                <option value="">All Agents</option>
                {agents.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={fType}
                onChange={(e) => setFType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75]"
              >
                <option value="">All Issue Types</option>
                {options.issueType.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                value={fCall}
                onChange={(e) => setFCall(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75]"
              >
                <option value="">All Call Status</option>
                {options.callStatus.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#5f6f66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={fDatePreset}
                  onChange={(e) => handleDatePresetChange(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] focus:outline-none focus:border-[#1d9e75]"
                >
                  <option value="">All Dates</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="month">This Month</option>
                  <option value="lastmonth">Last Month</option>
                  <option value="custom">Custom Range…</option>
                </select>
              </div>

              <input
                type="date"
                value={fFrom}
                onChange={(e) => {
                  setFFrom(e.target.value);
                  if (fDatePreset && fDatePreset !== 'custom') setFDatePreset('custom');
                }}
                title="From date"
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] font-mono-tabular focus:outline-none focus:border-[#1d9e75]"
              />

              <input
                type="date"
                value={fTo}
                onChange={(e) => {
                  setFTo(e.target.value);
                  if (fDatePreset && fDatePreset !== 'custom') setFDatePreset('custom');
                }}
                title="To date"
                className="w-full px-3 py-2 rounded-xl border border-[#172b22]/10 bg-white/90 text-sm text-[#17211c] font-mono-tabular focus:outline-none focus:border-[#1d9e75]"
              />
            </div>
          </section>
        )}

        {/* Active View Content */}
        {view === 'dash' ? (
          <DashboardView
            issues={issues}
            activity={activity}
            user={user}
            today={today}
            onSelectIssue={openEditIssue}
          />
        ) : view === 'monthly' ? (
          <MonthlyReportView issues={issues} today={today} onNotify={notify} />
        ) : (
          <IssuesTable
            issues={filteredIssues}
            onSelectIssue={openEditIssue}
            onNewIssue={openNewIssue}
          />
        )}
      </main>

      {/* Modals */}
      {issueModalOpen && (
        <IssueModal
          key={editingIssue ? `edit-${editingIssue.id}` : 'new'}
          open={issueModalOpen}
          editing={editingIssue}
          user={user}
          options={options}
          token={token}
          blobConfigured={blobConfigured}
          onClose={() => setIssueModalOpen(false)}
          onSaved={(msg) => {
            setIssueModalOpen(false);
            notify(msg);
            loadWorkspaceData(token);
          }}
          onError={(msg) => notify(msg, true)}
        />
      )}

      <ExcelImportModal
        open={importModalOpen}
        token={token}
        onClose={() => setImportModalOpen(false)}
        onImported={(msg) => {
          setImportModalOpen(false);
          notify(msg);
          loadWorkspaceData(token);
        }}
        onError={(msg) => notify(msg, true)}
      />

      {agentMapOpen && (
        <AgentMapModal
          open={agentMapOpen}
          token={token}
          onClose={() => setAgentMapOpen(false)}
          onUpdated={(msg) => {
            notify(msg);
            loadWorkspaceData(token);
          }}
          onError={(msg) => notify(msg, true)}
        />
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className={`fixed left-1/2 -translate-x-1/2 bottom-6 z-50 px-5 py-3 rounded-xl shadow-2xl text-sm text-white max-w-[92vw] ${
              toast.err ? 'bg-[#8f2b1f]' : 'bg-[#141a16]/95'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
