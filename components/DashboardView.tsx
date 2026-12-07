'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart2,
  BookOpen,
  Calendar,
  Clock,
  Layers,
  PieChart,
  Users,
} from 'lucide-react';
import { STATUS_COLORS, bookCategory, isBadCall } from '@/lib/constants';
import type { ActivityEvent, IssueRecord, SessionUser } from '@/lib/types';

interface DashboardViewProps {
  issues: IssueRecord[];
  activity: { events: ActivityEvent[]; users: string[] };
  user: SessionUser;
  today: string;
  onSelectIssue: (issue: IssueRecord) => void;
}

function dateShift(baseStr: string, offsetDays: number): string {
  const base = new Date(`${baseStr}T00:00:00`);
  const d = new Date(base.getTime() + offsetDays * 86400000);
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function DashboardView({
  issues,
  activity,
  user,
  today,
  onSelectIssue,
}: DashboardViewProps) {
  const [showAllBooks, setShowAllBooks] = useState(false);
  const [actUser, setActUser] = useState<string>(user.name || 'ALL');

  const computed = useMemo(() => {
    const total = issues.length;
    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};
    const byBook: Record<
      string,
      { name: string; total: number; solved: number; types: Record<string, number> }
    > = {};
    const byCat: Record<string, number> = {};
    const byAgent: Record<string, { total: number; solved: number }> = {};
    const byDay: Record<string, number> = {};

    let solved = 0;
    let notPick = 0;
    let todayN = 0;
    let weekN = 0;
    const weekFrom = today ? dateShift(today, -6) : '';

    for (const iss of issues) {
      const st = iss.issueStatus || 'Pending';
      byStatus[st] = (byStatus[st] || 0) + 1;
      if (st === 'Solved') solved++;

      const itype = iss.issueType || '—';
      byType[itype] = (byType[itype] || 0) + 1;

      const bn = (iss.bookName || '—').trim() || '—';
      if (!byBook[bn]) {
        byBook[bn] = { name: bn, total: 0, solved: 0, types: {} };
      }
      byBook[bn].total++;
      if (st === 'Solved') byBook[bn].solved++;
      byBook[bn].types[itype] = (byBook[bn].types[itype] || 0) + 1;

      const ct = bookCategory(bn);
      byCat[ct] = (byCat[ct] || 0) + 1;

      const ag = iss.agent || '—';
      if (!byAgent[ag]) byAgent[ag] = { total: 0, solved: 0 };
      byAgent[ag].total++;
      if (st === 'Solved') byAgent[ag].solved++;

      if (iss.date) byDay[iss.date] = (byDay[iss.date] || 0) + 1;
      if (isBadCall(iss) && st !== 'Solved') notPick++;
      if (today && iss.date === today) todayN++;
      if (weekFrom && iss.date >= weekFrom && iss.date <= today) weekN++;
    }

    const rate = total ? Math.round((solved * 1000) / total) / 10 : 0;
    const open = total - solved;

    const typesSorted = Object.keys(byType).sort((a, b) => byType[b] - byType[a]);
    const catsSorted = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]);
    const booksSorted = Object.values(byBook).sort((a, b) => b.total - a.total);
    const agentsSorted = Object.entries(byAgent)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.total - a.total);

    const days: Array<{ ds: string; v: number }> = [];
    let maxDay = 1;
    if (today) {
      for (let i = 13; i >= 0; i--) {
        const ds = dateShift(today, -i);
        const v = byDay[ds] || 0;
        days.push({ ds, v });
        if (v > maxDay) maxDay = v;
      }
    }

    return {
      total,
      solved,
      open,
      rate,
      todayN,
      weekN,
      notPick,
      byStatus,
      byType,
      typesSorted,
      byCat,
      catsSorted,
      booksSorted,
      agentsSorted,
      days,
      maxDay,
    };
  }, [issues, today]);

  const activityStats = useMemo(() => {
    const events = activity.events || [];
    const users = activity.users || [];
    const filtered = events.filter((e) => actUser === 'ALL' || e.user === actUser);

    const agg = (list: ActivityEvent[]) => {
      const uniqueOrders = new Set<string>();
      let solved = 0;
      let created = 0;
      for (const e of list) {
        if (e.orderId) uniqueOrders.add(e.orderId);
        if (e.action === 'Solved') solved++;
        if (e.action === 'Created') created++;
      }
      return {
        att: list.length,
        issues: uniqueOrders.size,
        solved,
        created,
      };
    };

    const todayA = agg(filtered.filter((e) => e.date === today));
    const ym = today.slice(0, 7);
    const monthA = agg(filtered.filter((e) => e.date.slice(0, 7) === ym));
    const dailyRows = [];
    for (let i = 0; i < 14; i++) {
      const ds = dateShift(today, -i);
      dailyRows.push({ ds, ...agg(filtered.filter((e) => e.date === ds)) });
    }

    return { users, todayA, monthA, dailyRows };
  }, [activity, actUser, today]);

  if (!issues.length) {
    return (
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-12 text-center text-[#5f6f66]">
        No issues recorded yet. Click <b>+ New Issue</b> to add the first record.
      </div>
    );
  }

  const statusOrder = ['Solved', 'Pending', 'Processing', 'Follow Up', 'Unsolved'];
  const C = 2 * Math.PI * 52;
  let acc = 0;

  return (
    <div className="space-y-4">
      {/* 6 Gradient KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { cls: 'from-[#14532d] to-[#1d9e75]', n: computed.total, t: 'Total Issues' },
          { cls: 'from-[#1e40af] to-[#3b82f6]', n: `${computed.rate}%`, t: 'Solve Rate' },
          { cls: 'from-[#7c2d12] to-[#ea580c]', n: computed.open, t: 'Open' },
          { cls: 'from-[#581c87] to-[#9333ea]', n: computed.todayN, t: "Today's Issues" },
          { cls: 'from-[#134e4a] to-[#0d9488]', n: computed.weekN, t: 'Last 7 Days' },
          { cls: 'from-[#7f1d1d] to-[#dc2626]', n: computed.notPick, t: 'Customer Not Pick' },
        ].map((k) => (
          <div
            key={k.t}
            className={`rounded-2xl p-4 text-white bg-gradient-to-br ${k.cls} shadow-md`}
          >
            <div className="text-2xl sm:text-3xl font-extrabold font-mono-tabular leading-tight">
              {k.n}
            </div>
            <div className="text-xs text-white/90 mt-1">{k.t}</div>
          </div>
        ))}
      </div>

      {/* Donut + 14 Day Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-[#177a52]" />
            <span>Issues by Status</span>
          </h3>
          <div className="flex items-center gap-6 flex-wrap">
            <svg width="140" height="140" viewBox="0 0 140 140" className="shrink-0">
              <g transform="rotate(-90 70 70)">
                {statusOrder.map((st) => {
                  const v = computed.byStatus[st] || 0;
                  if (!v) return null;
                  const len = (v / computed.total) * C;
                  const offset = -acc;
                  acc += len;
                  return (
                    <circle
                      key={st}
                      cx="70"
                      cy="70"
                      r="52"
                      fill="none"
                      stroke={STATUS_COLORS[st] || '#64748b'}
                      strokeWidth="17"
                      strokeDasharray={`${len.toFixed(1)} ${(C - len).toFixed(1)}`}
                      strokeDashoffset={offset.toFixed(1)}
                    />
                  );
                })}
              </g>
              <text
                x="70"
                y="66"
                textAnchor="middle"
                fontSize="24"
                fontWeight="800"
                fill="#17211c"
              >
                {computed.total}
              </text>
              <text x="70" y="85" textAnchor="middle" fontSize="11" fill="#5f6f66">
                Total
              </text>
            </svg>
            <div className="flex-1 min-w-[180px] space-y-2">
              {statusOrder.map((st) => {
                const v = computed.byStatus[st] || 0;
                if (!v) return null;
                return (
                  <div key={st} className="flex items-center gap-2.5 text-xs sm:text-sm">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[st] }}
                    />
                    <span className="text-[#17211c]">{st}</span>
                    <b className="ml-auto font-mono-tabular text-[#17211c]">
                      {v} ({Math.round((v * 100) / computed.total)}%)
                    </b>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
            <Calendar className="w-4 h-4 text-[#177a52]" />
            <span>Last 14 Days — Issue Trend</span>
          </h3>
          <div className="flex items-end gap-1.5 h-36 pt-2">
            {computed.days.map((d) => (
              <div
                key={d.ds}
                className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0"
              >
                <span className="text-[10px] font-bold font-mono-tabular text-[#17211c]">
                  {d.v || ''}
                </span>
                <div
                  className="w-3/4 rounded-t-md bg-gradient-to-b from-[#34c98a] to-[#177a52] min-h-[3px]"
                  style={{ height: `${Math.max(4, Math.round((d.v * 100) / computed.maxDay))}%` }}
                />
                <span className="text-[10px] text-[#5f6f66] font-mono-tabular whitespace-nowrap">
                  {d.ds.slice(8)}/{d.ds.slice(5, 7)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Issue Types Horizontal Bars */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
          <BarChart2 className="w-4 h-4 text-[#177a52]" />
          <span>Issue Types — Most Common Problems</span>
        </h3>
        <div className="space-y-2.5">
          {computed.typesSorted.map((t, idx) => {
            const count = computed.byType[t];
            const maxT = computed.byType[computed.typesSorted[0]] || 1;
            const pct = Math.round((count * 100) / maxT);
            return (
              <div key={t} className="flex items-center gap-3 text-xs">
                <span className="w-40 shrink-0 truncate font-medium text-[#17211c]">{t}</span>
                <div className="flex-1 h-3.5 rounded-md bg-[#172b22]/5 overflow-hidden">
                  <div
                    className={`h-full rounded-md ${
                      idx === 0
                        ? 'bg-gradient-to-r from-[#dc2626] to-[#f97316]'
                        : 'bg-gradient-to-r from-[#1d9e75] to-[#2fbf8f]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-20 text-right font-mono-tabular text-[#5f6f66] shrink-0">
                  {count} ({Math.round((count * 100) / computed.total)}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Book Categories */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
          <Layers className="w-4 h-4 text-[#177a52]" />
          <span>Issues by Book Category</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {computed.catsSorted.map((c) => (
            <div
              key={c}
              className="rounded-xl border border-[#172b22]/10 bg-white/70 p-3.5"
            >
              <div className="text-xl font-extrabold font-mono-tabular text-[#17211c]">
                {computed.byCat[c]}
              </div>
              <div className="text-xs text-[#5f6f66] mt-0.5">
                {c} — {Math.round((computed.byCat[c] * 100) / computed.total)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Book-wise Report Table */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
          <BookOpen className="w-4 h-4 text-[#177a52]" />
          <span>Book-wise Report — Issues per Book</span>
        </h3>
        <div className="overflow-x-auto rounded-xl border border-[#172b22]/10">
          <table className="w-full text-xs sm:text-sm min-w-[700px]">
            <thead className="bg-emerald-950/5 text-[#5f6f66] text-[11px] uppercase">
              <tr>
                <th className="p-2.5 text-left">#</th>
                <th className="p-2.5 text-left">Book Name</th>
                <th className="p-2.5 text-left">Category</th>
                <th className="p-2.5 text-right">Total</th>
                <th className="p-2.5 text-right">Solved</th>
                <th className="p-2.5 text-right">Open</th>
                <th className="p-2.5 text-right">Solve %</th>
                <th className="p-2.5 text-left">Main Issue</th>
              </tr>
            </thead>
            <tbody>
              {(showAllBooks ? computed.booksSorted : computed.booksSorted.slice(0, 10)).map(
                (b, i) => {
                  const r = b.total ? Math.round((b.solved * 1000) / b.total) / 10 : 0;
                  const topType = Object.keys(b.types).sort((x, y) => b.types[y] - b.types[x])[0];
                  return (
                    <tr key={b.name} className="border-t border-[#172b22]/5">
                      <td className="p-2.5 font-mono-tabular text-[#5f6f66]">{i + 1}</td>
                      <td className="p-2.5 font-semibold text-[#17211c]">{b.name}</td>
                      <td className="p-2.5 text-[#5f6f66]">{bookCategory(b.name)}</td>
                      <td className="p-2.5 text-right font-bold font-mono-tabular">{b.total}</td>
                      <td className="p-2.5 text-right font-mono-tabular">{b.solved}</td>
                      <td className="p-2.5 text-right font-mono-tabular">{b.total - b.solved}</td>
                      <td className="p-2.5 text-right font-mono-tabular">{r}%</td>
                      <td className="p-2.5 text-[#5f6f66]">
                        {topType} ({b.types[topType]})
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
        </div>
        {computed.booksSorted.length > 10 && (
          <button
            type="button"
            onClick={() => setShowAllBooks((v) => !v)}
            className="mt-3 px-3.5 py-2 rounded-xl border border-[#172b22]/15 bg-white text-xs font-semibold text-[#17211c] hover:bg-emerald-50"
          >
            {showAllBooks
              ? 'Show Top 10 only'
              : `Show all books (${computed.booksSorted.length})`}
          </button>
        )}
      </div>

      {/* Agent Leaderboard + Recent 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-[#177a52]" />
            <span>Agent Leaderboard</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="text-[#5f6f66] text-[11px] uppercase border-b border-[#172b22]/10">
                <tr>
                  <th className="p-2 text-left">Agent</th>
                  <th className="p-2 text-right">Total</th>
                  <th className="p-2 text-right">Solved</th>
                  <th className="p-2 text-right">Open</th>
                  <th className="p-2 text-right">Solve %</th>
                </tr>
              </thead>
              <tbody>
                {computed.agentsSorted.map((a) => {
                  const r = a.total ? Math.round((a.solved * 1000) / a.total) / 10 : 0;
                  return (
                    <tr key={a.name} className="border-t border-[#172b22]/5">
                      <td className="p-2 font-semibold text-[#17211c]">{a.name}</td>
                      <td className="p-2 text-right font-mono-tabular">{a.total}</td>
                      <td className="p-2 text-right font-mono-tabular">{a.solved}</td>
                      <td className="p-2 text-right font-mono-tabular">{a.total - a.solved}</td>
                      <td className="p-2 text-right font-mono-tabular">{r}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-[#177a52]" />
            <span>Recent 5 Issues</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="text-[#5f6f66] text-[11px] uppercase border-b border-[#172b22]/10">
                <tr>
                  <th className="p-2 text-left">Order ID</th>
                  <th className="p-2 text-left">Book</th>
                  <th className="p-2 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {issues.slice(0, 5).map((iss) => (
                  <tr
                    key={iss.id}
                    onClick={() => onSelectIssue(iss)}
                    className="border-t border-[#172b22]/5 hover:bg-emerald-50/70 cursor-pointer"
                  >
                    <td className="p-2">
                      <div className="font-semibold font-mono-tabular text-[#17211c]">
                        {iss.orderId}
                      </div>
                      <div className="text-[11px] text-[#5f6f66] font-mono-tabular">{iss.date}</div>
                    </td>
                    <td className="p-2 text-[#17211c] max-w-[220px] truncate">{iss.bookName}</td>
                    <td className="p-2 font-semibold text-xs text-[#177a52]">{iss.issueStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Daily Work Update (ActivityLog) */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-3">
          <Activity className="w-4 h-4 text-[#177a52]" />
          <span>Daily Work Update — who worked on how many issues</span>
        </h3>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <label className="text-xs font-semibold text-[#5f6f66]">Show</label>
          <select
            value={actUser}
            onChange={(e) => setActUser(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#172b22]/15 bg-white text-xs font-medium"
          >
            <option value="ALL">Everyone</option>
            {activityStats.users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
            {actUser !== 'ALL' && !activityStats.users.includes(actUser) && (
              <option value={actUser}>{actUser}</option>
            )}
          </select>
          <span className="text-xs text-[#5f6f66]">
            Each Save / Update = 1 attempt — repeated work on the same issue counts every time.
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-4">
          {[
            { cls: 'from-[#1e40af] to-[#3b82f6]', n: activityStats.todayA.att, t: "Today's Attempts" },
            { cls: 'from-[#14532d] to-[#1d9e75]', n: activityStats.todayA.issues, t: 'Issues Worked Today' },
            { cls: 'from-[#134e4a] to-[#0d9488]', n: activityStats.todayA.solved, t: 'Solved Today' },
            { cls: 'from-[#581c87] to-[#9333ea]', n: activityStats.monthA.att, t: 'Attempts This Month' },
            { cls: 'from-[#7c2d12] to-[#ea580c]', n: activityStats.monthA.issues, t: 'Issues Worked This Month' },
            { cls: 'from-[#14532d] to-[#1d9e75]', n: activityStats.monthA.solved, t: 'Solved This Month' },
          ].map((k) => (
            <div key={k.t} className={`rounded-xl p-3 text-white bg-gradient-to-br ${k.cls}`}>
              <div className="text-xl font-extrabold font-mono-tabular">{k.n}</div>
              <div className="text-[11px] text-white/90">{k.t}</div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#172b22]/10">
          <table className="w-full text-xs sm:text-sm min-w-[520px]">
            <thead className="bg-emerald-950/5 text-[#5f6f66] text-[11px] uppercase">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-right">Attempts</th>
                <th className="p-2.5 text-right">Issues Worked</th>
                <th className="p-2.5 text-right">Solved</th>
                <th className="p-2.5 text-right">New Issues</th>
              </tr>
            </thead>
            <tbody>
              {activityStats.dailyRows.map((row) => (
                <tr
                  key={row.ds}
                  className={`border-t border-[#172b22]/5 ${
                    row.ds === today ? 'bg-emerald-50/70 font-semibold' : ''
                  }`}
                >
                  <td className="p-2.5 font-mono-tabular">
                    {row.ds} {row.ds === today ? '(Today)' : ''}
                  </td>
                  <td className="p-2.5 text-right font-mono-tabular">{row.att}</td>
                  <td className="p-2.5 text-right font-mono-tabular">{row.issues}</td>
                  <td className="p-2.5 text-right font-mono-tabular">{row.solved}</td>
                  <td className="p-2.5 text-right font-mono-tabular">{row.created}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
