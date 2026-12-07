import * as XLSX from 'xlsx';
import type { IssueRecord } from './types';

export interface ParsedSheet {
  sheetName: string;
  headers: string[];
  rawRows: Array<Record<string, string>>;
}

export interface LoadedWorkbook {
  workbook: XLSX.WorkBook;
  sheetNames: string[];
  defaultSheetName: string;
  rowCounts: Record<string, number>;
}

export type IssueFieldKey =
  | 'date'
  | 'orderId'
  | 'contact'
  | 'issueType'
  | 'purchase'
  | 'bookName'
  | 'comments'
  | 'source'
  | 'action'
  | 'agent'
  | 'validity'
  | 'callStatus'
  | 'issueStatus'
  | 'remark'
  | 'media';

export const IMPORT_FIELD_DEFS: Array<{ key: IssueFieldKey; label: string; required?: boolean }> = [
  { key: 'date', label: 'Date (YYYY-MM-DD)' },
  { key: 'orderId', label: 'Order ID / Name', required: true },
  { key: 'contact', label: 'Contact / Phone' },
  { key: 'issueType', label: 'Issue Type' },
  { key: 'purchase', label: 'Purchase (Online/Off-line)' },
  { key: 'bookName', label: 'Problem Book Name' },
  { key: 'comments', label: 'Comments' },
  { key: 'source', label: 'Source' },
  { key: 'action', label: 'Action' },
  { key: 'agent', label: 'Agent' },
  { key: 'validity', label: 'Validity' },
  { key: 'callStatus', label: 'Call Status' },
  { key: 'issueStatus', label: 'Issue Status' },
  { key: 'remark', label: 'Remark' },
  { key: 'media', label: 'Media Links' },
];

function formatCellValue(val: unknown): string {
  if (val == null) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${val.getFullYear()}-${p(val.getMonth() + 1)}-${p(val.getDate())}`;
  }
  return String(val).trim();
}

export function extractSheetData(wb: XLSX.WorkBook, sheetName: string): ParsedSheet {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    return { sheetName, headers: [], rawRows: [] };
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  if (!matrix.length) {
    return { sheetName, headers: [], rawRows: [] };
  }

  // Detect header row (handles both row 1 and row 5 like Google Sheet export)
  const keywords = ['order', 'contact', 'issue', 'book', 'agent', 'date', 'status'];
  let headerRowIdx = 0;
  let bestScore = -1;
  const scanLimit = Math.min(matrix.length, 10);
  for (let i = 0; i < scanLimit; i++) {
    const row = matrix[i] || [];
    const text = row.map((c) => String(c ?? '').toLowerCase()).join(' ');
    const score = keywords.reduce((acc, kw) => (text.includes(kw) ? acc + 1 : acc), 0);
    if (score > bestScore && row.filter((c) => String(c ?? '').trim() !== '').length >= 3) {
      bestScore = score;
      headerRowIdx = i;
    }
  }

  const rawHeaderCells = matrix[headerRowIdx] || [];
  const headers: string[] = [];
  const colIndices: number[] = [];
  rawHeaderCells.forEach((cell, idx) => {
    const h = String(cell ?? '').trim();
    if (h) {
      let unique = h;
      let suffix = 2;
      while (headers.includes(unique)) {
        unique = `${h} (${suffix++})`;
      }
      headers.push(unique);
      colIndices.push(idx);
    }
  });

  if (!headers.length) {
    return { sheetName, headers: [], rawRows: [] };
  }

  const rawRows: Array<Record<string, string>> = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const record: Record<string, string> = {};
    let hasData = false;
    headers.forEach((h, i) => {
      const val = formatCellValue(row[colIndices[i]]);
      record[h] = val;
      if (val) hasData = true;
    });
    if (hasData) {
      rawRows.push(record);
    }
  }

  return { sheetName, headers, rawRows };
}

export async function loadWorkbookSheets(file: File): Promise<LoadedWorkbook> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = wb.SheetNames || [];
  if (!sheetNames.length) {
    throw new Error('No sheets found inside this file.');
  }

  const rowCounts: Record<string, number> = {};
  for (const name of sheetNames) {
    const ws = wb.Sheets[name];
    const matrix = ws ? XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' }) : [];
    rowCounts[name] = matrix.filter((r) => r.some((c) => String(c ?? '').trim() !== '')).length;
  }

  // Prefer tab whose name includes Issue or Data; otherwise pick tab with the most rows
  const issueOrDataTabs = sheetNames.filter((name) => /issue|data/i.test(name));
  let defaultSheetName = sheetNames[0];
  if (issueOrDataTabs.length > 0) {
    defaultSheetName = issueOrDataTabs.reduce((best, cur) =>
      (rowCounts[cur] ?? 0) > (rowCounts[best] ?? 0) ? cur : best
    );
  } else {
    defaultSheetName = sheetNames.reduce((best, cur) =>
      (rowCounts[cur] ?? 0) > (rowCounts[best] ?? 0) ? cur : best
    );
  }

  return { workbook: wb, sheetNames, defaultSheetName, rowCounts };
}

export function autoDetectMapping(headers: string[]): Record<IssueFieldKey, string> {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const findHeader = (aliases: string[]): string => {
    for (const alias of aliases) {
      const exact = headers.find((h) => norm(h) === norm(alias));
      if (exact) return exact;
    }
    for (const alias of aliases) {
      const partial = headers.find((h) => norm(h).includes(norm(alias)));
      if (partial) return partial;
    }
    return '';
  };

  return {
    date: findHeader(['Date']),
    orderId: findHeader(['Order ID/Name', 'Order ID', 'OrderId', 'Order Name']),
    contact: findHeader(['Contact', 'Customer Contact', 'Phone', 'Mobile']),
    issueType: findHeader(['Issue Type', 'Issue']),
    purchase: findHeader(['Purchase']),
    bookName: findHeader(['Problem Book Name', 'Book Name', 'Book']),
    comments: findHeader(['Comments', 'Comment', 'Description']),
    source: findHeader(['Source']),
    action: findHeader(['Action']),
    agent: findHeader(['Agent']),
    validity: findHeader(['Validity']),
    callStatus: findHeader(['Call Status', 'Call']),
    issueStatus: findHeader(['Issue Status', 'Status']),
    remark: findHeader(['Remark', 'Remarks']),
    media: findHeader(['Media Links', 'Media']),
  };
}

export function exportIssuesToXlsx(issues: IssueRecord[], filename: string): void {
  const rows = issues.map((i) => ({
    Date: i.date,
    'Order ID/Name': i.orderId,
    Contact: i.contact,
    'Issue Type': i.issueType,
    Purchase: i.purchase,
    'Problem Book Name': i.bookName,
    Comments: i.comments,
    Source: i.source,
    Action: i.action,
    Agent: i.agent,
    Validity: i.validity,
    'Call Status': i.callStatus,
    'Issue Status': i.issueStatus,
    Remark: i.remark,
    Month: i.month,
    'Media Links': i.media,
    'Last Updated At': i.lastUpdatedAt,
    'Last Updated By': i.lastUpdatedBy,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'TRSP Issues');
  XLSX.writeFile(wb, filename);
}

export function exportIssuesToCsv(issues: IssueRecord[], filename: string): void {
  const head = [
    'Date',
    'Order ID/Name',
    'Contact',
    'Issue Type',
    'Purchase',
    'Problem Book Name',
    'Comments',
    'Source',
    'Action',
    'Agent',
    'Validity',
    'Call Status',
    'Issue Status',
    'Remark',
    'Last Updated At',
    'Last Updated By',
  ];
  const cell = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [head.join(',')];
  for (const i of issues) {
    lines.push(
      [
        i.date,
        i.orderId,
        i.contact,
        i.issueType,
        i.purchase,
        i.bookName,
        i.comments,
        i.source,
        i.action,
        i.agent,
        i.validity,
        i.callStatus,
        i.issueStatus,
        i.remark,
        i.lastUpdatedAt,
        i.lastUpdatedBy,
      ]
        .map(cell)
        .join(',')
    );
  }
  const blob = new Blob([`\ufeff${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
