import type { DashboardStats, IssueRecord, TrackerOptions } from './types';

export const BUILTIN_OPTIONS: TrackerOptions = {
  issueType: [
    'Book Exchange',
    'Delivery Issue',
    'Payment Issue',
    'Binding Problem',
    'Wrong Product Placed',
    'Book Missing',
    'Gift Missing',
    'Printing Issue',
    'Page Missing',
    'Damaged books',
    'Wrong Product Shipped',
    'Library Book Exchange',
    'Double copy shipped',
    'Book Inormation',
    'Customer Problem',
    'Extra Book Shipped',
    'Used Book Shipped',
  ],
  purchase: ['Online', 'Off-line'],
  source: [
    'Social',
    'Incoming',
    'Feedback',
    'Daily Sheet',
    'Campaign',
    'Drop Call',
    'Order Confirm',
    'TawkTo',
    'Courier Marketing ',
  ],
  action: [
    'বই পরিবর্তন করে দিতে হবে',
    'বই পাঠিয়ে দিতে হবে',
    'রিটার্ন করতে চাচ্ছেন ',
    'পিডিএফ দিতে হবে',
    'কথা বলে জেনে নিতে হবে',
    'রিফান্ড চেয়েছেন',
    'গিফট দিতে হবে',
    'বই সম্পর্কে জানাতে হবে',
    'বই রিটার্ন আনতে হবে',
  ],
  validity: ['Valid', 'Invalid', 'Confused'],
  callStatus: ['Answerd', 'Not Pick', 'Switch Off', 'No Response', 'Busy'],
  issueStatus: ['Pending', 'Processing', 'Follow Up', 'Solved', 'Unsolved'],
};

export const NOTIFY_CALL_STATUSES = ['Not Pick', 'Switch Off'];

export const DEFAULT_AGENT_MAP: Array<{ email: string; name: string; role: 'Admin' | 'Agent'; active: boolean }> = [
  { email: 'rsp.csejusim@gmail.com', name: 'Jasim', role: 'Agent', active: true },
  { email: 'rsp.cse.zubaer@gmail.com', name: 'Zubaer', role: 'Agent', active: true },
  { email: 'rsp.csealamin637@gmail.com', name: 'alamin', role: 'Agent', active: true },
  { email: 'rsp.cse.tanvir123@gmail.com', name: 'Tanvir', role: 'Agent', active: true },
  { email: 'aaravraja38@gmail.com', name: 'Raja', role: 'Agent', active: true },
  { email: 'jihadzaman47@gmail.com', name: 'Ridoy', role: 'Agent', active: true },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthLabel(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTH_NAMES[d.getMonth()]} - ${d.getFullYear()}`;
}

export function monthLabelFromYM(ym: string): string {
  if (!ym || !ym.includes('-')) return '';
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return ym;
  return `${MONTH_NAMES[idx]} - ${y}`;
}

export function normalizeOrderId(v: string | null | undefined): string {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export function deriveNameFromEmail(email: string): string {
  const local = String(email || '').split('@')[0] || '';
  const parts = local
    .split(/[._-]+/)
    .map((t) => t.replace(/\d+$/g, ''))
    .filter((t) => t && !/^\d+$/.test(t));
  const name = parts
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1))
    .join(' ')
    .trim();
  return name || local || String(email || '');
}

export function isBadCall(issue: Pick<IssueRecord, 'callStatus'>): boolean {
  return NOTIFY_CALL_STATUSES.includes(issue.callStatus);
}

export function mediaLinks(issue: Pick<IssueRecord, 'media'>): string[] {
  return issue.media
    ? issue.media
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
}

export function bookCategory(name: string): string {
  const n = (name || '').toLowerCase();
  if (/medical|dental|afmc/.test(n)) return 'Medical Admission';
  if (/engineering/.test(n)) return 'Engineering Admission';
  if (/varsity|admission/.test(n)) return 'Varsity Admission';
  if (/a unit|gst/.test(n)) return 'A Unit / GST';
  if (/ssc/.test(n)) return 'SSC';
  if (/hsc/.test(n)) return 'HSC';
  if (/bcs/.test(n)) return 'BCS';
  if (/class/.test(n)) return 'School (Class)';
  return 'Other';
}

export function dhakaToday(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function dhakaNowLabel(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;
    const hr = map.hour === '24' ? '00' : map.hour;
    return `${map.year}-${map.month}-${map.day} ${hr}:${map.minute}`;
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function computeStats(issues: IssueRecord[], userName: string, today: string): DashboardStats {
  const stats: DashboardStats = {
    total: issues.length,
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
  };

  for (const iss of issues) {
    if (iss.date === today) stats.today++;
    const s = (iss.issueStatus || '').toLowerCase();
    if (s === 'solved') stats.solved++;
    else if (s === 'pending') stats.pending++;
    else if (s === 'processing') stats.processing++;
    else if (s === 'unsolved') stats.unsolved++;
    else if (s === 'follow up') stats.followUp++;

    if (NOTIFY_CALL_STATUSES.includes(iss.callStatus) && s !== 'solved') {
      stats.notPick++;
    }
    if (userName && iss.agent === userName) {
      stats.mine++;
    }
  }
  stats.solveRate = stats.total ? Math.round((stats.solved * 1000) / stats.total) / 10 : 0;
  stats.open = stats.total - stats.solved;
  return stats;
}

export const STATUS_COLORS: Record<string, string> = {
  Solved: '#1d9e75',
  Pending: '#d9930d',
  Processing: '#2f6fed',
  'Follow Up': '#7c4dff',
  Unsolved: '#d64545',
};

export const ISSUE_EXPORT_HEADERS = [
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
  'Month',
  'Media Links',
  'Last Updated At',
  'Last Updated By',
];
