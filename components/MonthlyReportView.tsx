'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, Download, FileSpreadsheet, PhoneCall, Puzzle, Users } from 'lucide-react';
import { isBadCall, monthLabelFromYM } from '@/lib/constants';
import { exportIssuesToCsv, exportIssuesToXlsx } from '@/lib/excel';
import type { IssueRecord } from '@/lib/types';

interface MonthlyReportViewProps {
  issues: IssueRecord[];
  today: string;
  onNotify: (msg: string, err?: boolean) => void;
}

export default function MonthlyReportView({
  issues,
  today,
  onNotify,
}: MonthlyReportViewProps) {
  const [reportMonth, setReportMonth] = useState(today.slice(0, 7));

  const { list, stats, byAgent, byType, byCall, byDay } = useMemo(() => {
    const filtered = issues.filter((i) => i.date && i.date.slice(0, 7) === reportMonth);
    const st = {
      total: filtered.length,
      solved: 0,
      pending: 0,
      processing: 0,
      unsolved: 0,
      followUp: 0,
      notPick: 0,
      rate: 0,
    };

    const agentMap: Record<string, { total: number; solved: number }> = {};
    const typeMap: Record<string, number> = {};
    const callMap: Record<string, number> = {};
    const dayMap: Record<string, number> = {};

    for (const iss of filtered) {
      const s = (iss.issueStatus || 'Pending').toLowerCase();
      if (s === 'solved') st.solved++;
      else if (s === 'pending') st.pending++;
      else if (s === 'processing') st.processing++;
      else if (s === 'unsolved') st.unsolved++;
      else if (s === 'follow up') st.followUp++;

      if (isBadCall(iss) && s !== 'solved') st.notPick++;

      const ag = iss.agent || '—';
      if (!agentMap[ag]) agentMap[ag] = { total: 0, solved: 0 };
      agentMap[ag].total++;
      if (s === 'solved') agentMap[ag].solved++;

      const itype = iss.issueType || '—';
      typeMap[itype] = (typeMap[itype] || 0) + 1;

      const cs = iss.callStatus || '—';
      callMap[cs] = (callMap[cs] || 0) + 1;

      if (iss.date) dayMap[iss.date] = (dayMap[iss.date] || 0) + 1;
    }

    st.rate = st.total ? Math.round((st.solved * 1000) / st.total) / 10 : 0;

    return {
      list: filtered,
      stats: st,
      byAgent: Object.entries(agentMap).sort((a, b) => b[1].total - a[1].total),
      byType: Object.entries(typeMap).sort((a, b) => b[1] - a[1]),
      byCall: Object.entries(callMap).sort((a, b) => b[1] - a[1]),
      byDay: Object.entries(dayMap).sort((a, b) => a[0].localeCompare(b[0])),
    };
  }, [issues, reportMonth]);

  function handleExportCsv() {
    if (!list.length) {
      onNotify('No issues this month — the CSV will be empty.', true);
      return;
    }
    exportIssuesToCsv(list, `TRSP-Monthly-Report-${reportMonth}.csv`);
    onNotify(`Monthly CSV downloaded: ${monthLabelFromYM(reportMonth)}`);
  }

  function handleExportXlsx() {
    if (!list.length) {
      onNotify('No issues this month — the Excel file will be empty.', true);
      return;
    }
    exportIssuesToXlsx(list, `TRSP-Monthly-Report-${reportMonth}.xlsx`);
    onNotify(`Monthly Excel (.xlsx) downloaded: ${monthLabelFromYM(reportMonth)}`);
  }

  return (
    <div className="space-y-4">
      {/* Month selector + export toolbar */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-3.5 shadow-sm flex flex-wrap items-center gap-3">
        <label className="text-xs font-semibold text-[#5f6f66] inline-flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-[#177a52]" />
          <span>Select month</span>
        </label>
        <input
          type="month"
          value={reportMonth}
          onChange={(e) => setReportMonth(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#172b22]/15 bg-white text-sm font-mono-tabular"
        />
        <span className="text-sm font-bold text-[#14532d]">{monthLabelFromYM(reportMonth)}</span>

        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#172b22]/15 bg-white hover:bg-emerald-50 text-xs font-semibold text-[#17211c] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-xs font-semibold shadow-sm hover:brightness-105 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export .xlsx
          </button>
        </div>
      </div>

      {/* 8 Monthly KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Issues', val: stats.total, bar: 'from-[#1d9e75] to-[#34c98a]' },
          { label: 'Solved', val: stats.solved, bar: 'from-[#7c4dff] to-[#a78bfa]' },
          { label: 'Pending', val: stats.pending, bar: 'from-[#2563eb] to-[#60a5fa]' },
          { label: 'Processing', val: stats.processing, bar: 'from-[#d9930d] to-[#f59e0b]' },
          { label: 'Follow Up', val: stats.followUp, bar: 'from-[#2f6fed] to-[#38bdf8]' },
          { label: 'Unsolved', val: stats.unsolved, bar: 'from-[#059669] to-[#34d399]' },
          { label: 'Customer Not Pick', val: stats.notPick, bar: 'from-[#dc2626] to-[#f97316]' },
          { label: 'Solve Rate', val: `${stats.rate}%`, bar: 'from-[#0d9488] to-[#2dd4bf]' },
        ].map((c) => (
          <div
            key={c.label}
            className="relative overflow-hidden bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-4 shadow-sm"
          >
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${c.bar}`} />
            <div className="text-2xl font-extrabold font-mono-tabular text-[#17211c]">
              {c.val}
            </div>
            <div className="text-xs text-[#5f6f66] mt-0.5">{c.label}</div>
          </div>
        ))}
      </div>

      {/* Breakdowns: Agent & Issue Type + Call Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-[#177a52]" />
            <span>Agent-wise Report</span>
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
                {byAgent.length ? (
                  byAgent.map(([name, v]) => {
                    const r = v.total ? Math.round((v.solved * 1000) / v.total) / 10 : 0;
                    return (
                      <tr key={name} className="border-t border-[#172b22]/5">
                        <td className="p-2 font-semibold text-[#17211c]">{name}</td>
                        <td className="p-2 text-right font-mono-tabular">{v.total}</td>
                        <td className="p-2 text-right font-mono-tabular">{v.solved}</td>
                        <td className="p-2 text-right font-mono-tabular">{v.total - v.solved}</td>
                        <td className="p-2 text-right font-mono-tabular">{r}%</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-[#5f6f66]">
                      No data for this month
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-3">
              <Puzzle className="w-4 h-4 text-[#177a52]" />
              <span>Issue Type-wise</span>
            </h3>
            <table className="w-full text-xs sm:text-sm">
              <thead className="text-[#5f6f66] text-[11px] uppercase border-b border-[#172b22]/10">
                <tr>
                  <th className="p-2 text-left">Issue Type</th>
                  <th className="p-2 text-right">Count</th>
                </tr>
              </thead>
              <tbody>
                {byType.length ? (
                  byType.map(([type, count]) => (
                    <tr key={type} className="border-t border-[#172b22]/5">
                      <td className="p-2 text-[#17211c]">{type}</td>
                      <td className="p-2 text-right font-mono-tabular font-semibold">{count}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={2} className="p-4 text-center text-[#5f6f66]">
                      No data for this month
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-3">
              <PhoneCall className="w-4 h-4 text-[#177a52]" />
              <span>Call Status</span>
            </h3>
            <table className="w-full text-xs sm:text-sm">
              <thead className="text-[#5f6f66] text-[11px] uppercase border-b border-[#172b22]/10">
                <tr>
                  <th className="p-2 text-left">Call Status</th>
                  <th className="p-2 text-right">Count</th>
                </tr>
              </thead>
              <tbody>
                {byCall.length ? (
                  byCall.map(([cs, count]) => (
                    <tr key={cs} className="border-t border-[#172b22]/5">
                      <td className="p-2 text-[#17211c]">{cs}</td>
                      <td className="p-2 text-right font-mono-tabular font-semibold">{count}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={2} className="p-4 text-center text-[#5f6f66]">
                      No data for this month
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Daily Breakdown */}
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#17211c] flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-[#177a52]" />
          <span>Daily Breakdown — {monthLabelFromYM(reportMonth)}</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="text-[#5f6f66] text-[11px] uppercase border-b border-[#172b22]/10">
              <tr>
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-right">Issues</th>
              </tr>
            </thead>
            <tbody>
              {byDay.length ? (
                byDay.map(([d, count]) => (
                  <tr key={d} className="border-t border-[#172b22]/5">
                    <td className="p-2 font-mono-tabular">{d}</td>
                    <td className="p-2 text-right font-mono-tabular font-semibold">{count}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={2} className="p-4 text-center text-[#5f6f66]">
                    No data for this month
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
