'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  IMPORT_FIELD_DEFS,
  autoDetectMapping,
  parseSpreadsheetFile,
  type IssueFieldKey,
  type ParsedSheet,
} from '@/lib/excel';

interface ExcelImportModalProps {
  open: boolean;
  token: string;
  onClose: () => void;
  onImported: (message: string) => void;
  onError: (message: string) => void;
}

export default function ExcelImportModal({
  open,
  token,
  onClose,
  onImported,
  onError,
}: ExcelImportModalProps) {
  const [parsed, setParsed] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<Record<IssueFieldKey, string>>({
    date: '',
    orderId: '',
    contact: '',
    issueType: '',
    purchase: '',
    bookName: '',
    comments: '',
    source: '',
    action: '',
    agent: '',
    validity: '',
    callStatus: '',
    issueStatus: '',
    remark: '',
    media: '',
  });
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);

  if (!open) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const sheet = await parseSpreadsheetFile(file);
      setParsed(sheet);
      setFileName(file.name);
      setMapping(autoDetectMapping(sheet.headers));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to parse spreadsheet.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleConfirmImport() {
    if (!parsed) return;
    if (!mapping.orderId) {
      onError('Please map the "Order ID / Name" column before importing.');
      return;
    }

    setImporting(true);
    try {
      const mappedRows = parsed.rawRows.map((row) => {
        const obj: Record<string, string> = {};
        for (const def of IMPORT_FIELD_DEFS) {
          const header = mapping[def.key];
          if (header) {
            obj[def.key] = row[header] ?? '';
          }
        }
        return obj;
      });

      const res = await fetch('/api/issues/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ rows: mappedRows }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.message || 'Import failed.');
        setImporting(false);
        return;
      }
      setImporting(false);
      setParsed(null);
      setFileName('');
      onImported(data.message);
    } catch {
      setImporting(false);
      onError('Network error during bulk import.');
    }
  }

  const previewRows = parsed ? parsed.rawRows.slice(0, 5) : [];

  return (
    <div className="fixed inset-0 z-50 bg-[#121c17]/50 backdrop-blur-sm overflow-y-auto flex items-start justify-center p-3 sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-4xl bg-white/95 backdrop-blur-xl border border-white/80 rounded-2xl shadow-2xl p-5 sm:p-7 my-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#17211c] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#177a52]" />
              <span>Import Issues from Excel / CSV</span>
            </h2>
            <p className="text-xs text-[#5f6f66] mt-1">
              Upload your `.xlsx`, `.xls`, or `.csv` file, confirm column mapping, and bulk-insert rows into the database. Duplicate Order IDs are skipped automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5f6f66] hover:bg-black/5"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-700/25 rounded-2xl p-6 bg-emerald-50/40 hover:bg-emerald-50/70 transition-colors cursor-pointer">
            <Upload className="w-7 h-7 text-[#177a52] mb-2" />
            <span className="text-sm font-semibold text-[#17211c]">
              {fileName ? `Selected: ${fileName}` : 'Choose .xlsx, .xls, or .csv file'}
            </span>
            <span className="text-xs text-[#5f6f66] mt-1">
              Supports UTF-8 Bengali &amp; English headers (auto-detects header row)
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {parsed && (
          <div className="mt-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-[#5f6f66]">
              <span>
                Sheet: <b className="text-[#17211c]">{parsed.sheetName}</b> ·{' '}
                <b className="text-[#17211c]">{parsed.rawRows.length}</b> data rows detected
              </span>
              <span className="text-[#177a52] font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Auto-mapped matching columns
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {IMPORT_FIELD_DEFS.map((def) => (
                <div key={def.key}>
                  <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                    {def.label} {def.required ? '*' : ''}
                  </label>
                  <select
                    value={mapping[def.key]}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [def.key]: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
                  >
                    <option value="">— Skip —</option>
                    {parsed.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {previewRows.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#5f6f66] mb-2">
                  Preview (First {previewRows.length} rows)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#172b22]/10">
                  <table className="w-full text-xs">
                    <thead className="bg-emerald-950/5 text-[#5f6f66]">
                      <tr>
                        <th className="p-2 text-left">Date</th>
                        <th className="p-2 text-left">Order ID</th>
                        <th className="p-2 text-left">Contact</th>
                        <th className="p-2 text-left">Book</th>
                        <th className="p-2 text-left">Issue</th>
                        <th className="p-2 text-left">Agent</th>
                        <th className="p-2 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((r, i) => (
                        <tr key={i} className="border-t border-[#172b22]/5">
                          <td className="p-2 font-mono-tabular">{r[mapping.date] || '—'}</td>
                          <td className="p-2 font-semibold font-mono-tabular">
                            {r[mapping.orderId] || '—'}
                          </td>
                          <td className="p-2 font-mono-tabular">{r[mapping.contact] || '—'}</td>
                          <td className="p-2 max-w-[200px] truncate">{r[mapping.bookName] || '—'}</td>
                          <td className="p-2">{r[mapping.issueType] || '—'}</td>
                          <td className="p-2">{r[mapping.agent] || '—'}</td>
                          <td className="p-2">{r[mapping.issueStatus] || 'Pending'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-[#172b22]/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#172b22]/15 bg-white text-sm font-medium text-[#17211c] hover:bg-black/5"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!parsed || importing}
            onClick={handleConfirmImport}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-sm font-semibold shadow-md hover:brightness-105 disabled:opacity-50"
          >
            {importing
              ? 'Importing…'
              : `Import ${parsed ? parsed.rawRows.length : 0} Rows`}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
