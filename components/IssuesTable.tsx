'use client';

import React, { useState } from 'react';
import { Paperclip, Plus } from 'lucide-react';
import { isBadCall, mediaLinks } from '@/lib/constants';
import type { IssueRecord } from '@/lib/types';

interface IssuesTableProps {
  issues: IssueRecord[];
  onSelectIssue: (issue: IssueRecord) => void;
  onNewIssue: () => void;
}

const PAGE_SIZE = 20;

function statusBadgeClasses(status: string): string {
  switch (status) {
    case 'Solved':
      return 'bg-[#e2f2e7] text-[#2f7d4f] border-[#2f7d4f]/20';
    case 'Pending':
      return 'bg-[#fdf3d7] text-[#b7791f] border-[#b7791f]/20';
    case 'Processing':
      return 'bg-[#e3ecfd] text-[#2563eb] border-[#2563eb]/20';
    case 'Follow Up':
      return 'bg-[#ece5fb] text-[#6b3fc4] border-[#6b3fc4]/20';
    case 'Unsolved':
      return 'bg-[#fbe7e3] text-[#c0392b] border-[#c0392b]/20';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export default function IssuesTable({
  issues,
  onSelectIssue,
  onNewIssue,
}: IssuesTableProps) {
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  if (!issues.length) {
    return (
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl p-12 text-center shadow-sm">
        <p className="text-sm text-[#5f6f66]">No issues match the current filters.</p>
        <button
          type="button"
          onClick={onNewIssue}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-xs font-semibold shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Issue</span>
        </button>
      </div>
    );
  }

  const total = issues.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), pages);
  const start = showAll ? 0 : (safePage - 1) * PAGE_SIZE;
  const pageItems = showAll ? issues : issues.slice(start, start + PAGE_SIZE);

  return (
    <div>
      <div className="bg-white/80 backdrop-blur-md border border-white/80 rounded-2xl overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse min-w-[980px] text-[13.5px]">
          <thead>
            <tr className="bg-white/70 text-[#5f6f66] text-[11px] font-bold uppercase tracking-wider border-b border-[#172b22]/10">
              <th className="p-3 whitespace-nowrap">Date</th>
              <th className="p-3 whitespace-nowrap">Order ID / Name</th>
              <th className="p-3 whitespace-nowrap">Book</th>
              <th className="p-3 whitespace-nowrap">Issue</th>
              <th className="p-3 whitespace-nowrap">Agent</th>
              <th className="p-3 whitespace-nowrap">Call</th>
              <th className="p-3 whitespace-nowrap">Status</th>
              <th className="p-3 whitespace-nowrap">Last Updated</th>
              <th className="p-3 whitespace-nowrap">Media</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((iss) => {
              const ml = mediaLinks(iss);
              const badCall = isBadCall(iss);
              return (
                <tr
                  key={iss.id}
                  onClick={() => onSelectIssue(iss)}
                  className="border-b border-[#172b22]/5 hover:bg-emerald-500/5 transition-colors cursor-pointer align-top"
                >
                  <td className="p-3 text-[#5f6f66] font-mono-tabular whitespace-nowrap text-xs">
                    {iss.date}
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-[#17211c] font-mono-tabular">
                      {iss.orderId}
                    </div>
                    <div className="text-xs text-[#5f6f66] font-mono-tabular mt-0.5">
                      {iss.contact}
                    </div>
                  </td>
                  <td className="p-3 max-w-[340px]">
                    <div className="font-medium text-[#17211c]">{iss.bookName}</div>
                    {iss.comments && (
                      <div className="text-xs text-[#5f6f66] mt-0.5 line-clamp-2">
                        {iss.comments}
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-[#17211c] whitespace-nowrap">{iss.issueType}</td>
                  <td className="p-3 text-[#17211c] whitespace-nowrap">{iss.agent}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md border text-xs font-semibold ${
                        badCall
                          ? 'bg-[#fbe7e3] text-[#c0392b] border-[#c0392b]/20'
                          : 'bg-[#172b22]/5 text-[#4c5a52] border-[#172b22]/10'
                      }`}
                    >
                      {iss.callStatus || '—'}
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md border text-xs font-semibold ${statusBadgeClasses(
                        iss.issueStatus
                      )}`}
                    >
                      {iss.issueStatus || 'Pending'}
                    </span>
                  </td>
                  <td className="p-3 text-xs whitespace-nowrap">
                    <div className="font-mono-tabular text-[#17211c]">
                      {iss.lastUpdatedAt || '—'}
                    </div>
                    <div className="text-[#5f6f66] mt-0.5">
                      by {iss.lastUpdatedBy || '—'}
                    </div>
                  </td>
                  <td
                    className="p-3 whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {ml.length ? (
                      <div className="flex items-center gap-1.5">
                        {ml.map((u, idx) => (
                          <a
                            key={`${iss.id}-m-${idx}`}
                            href={u}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-[#172b22]/10 bg-white text-[#2563eb] hover:underline text-xs"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>{idx + 1}</span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[#5f6f66]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5 text-xs">
        {showAll ? (
          <>
            <span className="mr-auto text-[#5f6f66]">
              Showing all {total} issues on one page
            </span>
            <button
              type="button"
              onClick={() => {
                setShowAll(false);
                setPage(1);
              }}
              className="px-3.5 py-2 rounded-xl border border-white/80 bg-white/90 text-[#17211c] font-medium shadow-sm hover:bg-white"
            >
              Show {PAGE_SIZE} per page
            </button>
          </>
        ) : (
          <>
            <span className="mr-auto text-[#5f6f66]">
              Total {total} issues — showing {start + 1}–{start + pageItems.length} ({PAGE_SIZE} per page)
            </span>
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="px-3.5 py-2 rounded-xl border border-white/80 bg-white/90 text-[#17211c] font-medium shadow-sm hover:bg-white"
            >
              Show All ({total})
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3.5 py-2 rounded-xl border border-white/80 bg-white/90 text-[#17211c] font-medium shadow-sm hover:bg-white disabled:opacity-45"
            >
              ← Previous
            </button>
            <span className="text-[#5f6f66] font-mono-tabular">
              Page {safePage} / {pages}
            </span>
            <button
              type="button"
              disabled={safePage >= pages}
              onClick={() => {
                setPage((p) => Math.min(pages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-3.5 py-2 rounded-xl border border-white/80 bg-white/90 text-[#17211c] font-medium shadow-sm hover:bg-white disabled:opacity-45"
            >
              Next →
            </button>
          </>
        )}
      </div>
    </div>
  );
}
