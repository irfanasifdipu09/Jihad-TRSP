import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';
import {
  BUILTIN_OPTIONS,
  dhakaNowLabel,
  dhakaToday,
  formatMonthLabel,
  normalizeOrderId,
} from '@/lib/constants';
import { insertIssue, listIssues, logActivity } from '@/lib/db';
import { normalizeOptionValue, sanitizeMediaString } from '@/lib/validation';

interface ImportRowInput {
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

function normalizeDateString(raw: string | undefined): string {
  const s = String(raw ?? '').trim();
  if (!s) return dhakaToday();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${parsed.getFullYear()}-${p(parsed.getMonth() + 1)}-${p(parsed.getDate())}`;
  }
  return dhakaToday();
}

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }
    if (!user.isAdmin) {
      return NextResponse.json(
        { ok: false, message: 'শুধুমাত্র Admin Excel/CSV ডাটা ইমপোর্ট করতে পারবেন।' },
        { status: 403 }
      );
    }

    const body = (await req.json()) as { rows?: ImportRowInput[] };
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!rows.length) {
      return NextResponse.json({ ok: false, message: 'No rows provided for import.' }, { status: 400 });
    }
    if (rows.length > 2000) {
      return NextResponse.json(
        { ok: false, message: 'Maximum 2,000 rows per import batch.' },
        { status: 400 }
      );
    }

    const existing = await listIssues();
    const seenOrders = new Set(existing.map((i) => normalizeOrderId(i.orderId)));
    const now = dhakaNowLabel();

    let inserted = 0;
    let skippedDuplicates = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const orderId = String(r.orderId ?? '').trim();
      const norm = normalizeOrderId(orderId);
      if (!norm) {
        errors.push(`Row ${idx + 1}: Missing Order ID/Name`);
        continue;
      }
      if (seenOrders.has(norm)) {
        skippedDuplicates++;
        continue;
      }
      seenOrders.add(norm);

      const date = normalizeDateString(r.date);
      const issueStatus = normalizeOptionValue(r.issueStatus, BUILTIN_OPTIONS.issueStatus, 'Pending');
      const agentName = String(r.agent ?? '').trim() || user.name;

      await insertIssue({
        date,
        orderId,
        contact: String(r.contact ?? '').trim() || '—',
        issueType: normalizeOptionValue(r.issueType, BUILTIN_OPTIONS.issueType, 'Book Exchange'),
        purchase: normalizeOptionValue(r.purchase, BUILTIN_OPTIONS.purchase, 'Online'),
        bookName: String(r.bookName ?? '').trim() || '—',
        comments: String(r.comments ?? '').trim(),
        source: normalizeOptionValue(r.source, BUILTIN_OPTIONS.source, 'Incoming'),
        action: normalizeOptionValue(r.action, BUILTIN_OPTIONS.action, BUILTIN_OPTIONS.action[0]),
        agent: agentName,
        validity: normalizeOptionValue(r.validity, BUILTIN_OPTIONS.validity, 'Valid'),
        callStatus: normalizeOptionValue(r.callStatus, BUILTIN_OPTIONS.callStatus, ''),
        issueStatus,
        remark: String(r.remark ?? '').trim(),
        month: formatMonthLabel(date),
        media: sanitizeMediaString(r.media),
        lastUpdatedAt: now,
        lastUpdatedBy: user.name,
        lastUpdatedByEmail: user.email,
        createdBy: agentName,
        createdByEmail: user.email,
        solvedBy: issueStatus === 'Solved' ? user.name : '',
        solvedAt: issueStatus === 'Solved' ? now : '',
      });
      inserted++;
    }

    if (inserted > 0) {
      await logActivity({
        ts: now,
        date: now.slice(0, 10),
        user: user.name,
        email: user.email,
        orderId: `IMPORT-${inserted}`,
        issueId: null,
        action: 'Updated',
        details: `Bulk Excel import: ${inserted} inserted, ${skippedDuplicates} duplicates skipped`,
      });
    }

    return NextResponse.json({
      ok: true,
      inserted,
      skippedDuplicates,
      errors: errors.slice(0, 20),
      message: `Import complete: ${inserted} rows added, ${skippedDuplicates} duplicates skipped.`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Import failed' },
      { status: 500 }
    );
  }
}
