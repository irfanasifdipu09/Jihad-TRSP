import { BUILTIN_OPTIONS } from './constants';

export interface IssuePayload {
  date?: string;
  orderId?: string;
  contact?: string;
  issueType?: string;
  purchase?: string;
  bookName?: string;
  comments?: string;
  source?: string;
  action?: string;
  agent?: string;
  validity?: string;
  callStatus?: string;
  issueStatus?: string;
  remark?: string;
  media?: string;
}

export function validateIssuePayload(p: IssuePayload): string {
  const required: Array<[keyof IssuePayload, string]> = [
    ['date', 'Date'],
    ['orderId', 'Order ID/Name'],
    ['contact', 'Contact'],
    ['issueType', 'Issue Type'],
    ['purchase', 'Purchase'],
    ['bookName', 'Problem Book Name'],
    ['source', 'Source'],
    ['action', 'Action'],
    ['validity', 'Validity'],
  ];

  for (const [key, label] of required) {
    if (!String(p[key] ?? '').trim()) {
      return `${label} is required.`;
    }
  }

  const dateVal = String(p.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal) || Number.isNaN(new Date(`${dateVal}T00:00:00`).getTime())) {
    return 'Date is invalid (expected YYYY-MM-DD).';
  }

  return '';
}

export function sanitizeMediaString(raw: string | undefined): string {
  if (!raw) return '';
  const lines = String(raw)
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 5);

  const safe = lines.filter((item) => {
    if (item.startsWith('https://') || item.startsWith('http://')) {
      return true;
    }
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(item)) {
      return item.length <= 2_500_000; // safe size cap for compressed data URLs
    }
    return false;
  });

  return safe.join('\n');
}

export function normalizeOptionValue(value: string | undefined, list: string[], fallback = ''): string {
  const v = String(value ?? '').trim();
  if (!v) return fallback;
  const exact = list.find((item) => item === v);
  if (exact) return exact;
  const ci = list.find((item) => item.trim().toLowerCase() === v.toLowerCase());
  return ci || v;
}

export function isValidIssueStatus(status: string): boolean {
  return BUILTIN_OPTIONS.issueStatus.includes(status);
}
