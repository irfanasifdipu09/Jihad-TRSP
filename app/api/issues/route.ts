import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';
import {
  BUILTIN_OPTIONS,
  dhakaNowLabel,
  formatMonthLabel,
  NOTIFY_CALL_STATUSES,
} from '@/lib/constants';
import { findDuplicateOrder, insertIssue, logActivity } from '@/lib/db';
import {
  isValidIssueStatus,
  sanitizeMediaString,
  validateIssuePayload,
  type IssuePayload,
} from '@/lib/validation';

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as IssuePayload;
    const err = validateIssuePayload(body);
    if (err) {
      return NextResponse.json({ ok: false, message: err }, { status: 400 });
    }

    const orderId = String(body.orderId || '').trim();
    const dup = await findDuplicateOrder(orderId);
    if (dup) {
      return NextResponse.json(
        {
          ok: false,
          duplicate: true,
          message: `এই Order ID/Name দিয়ে আগেই একটি Issue তোলা আছে (#${dup.id})। একই Order ID দিয়ে দ্বিতীয় Issue তোলা যাবে না।`,
        },
        { status: 409 }
      );
    }

    const date = String(body.date || '').trim();
    const now = dhakaNowLabel();
    const requestedStatus = String(body.issueStatus || 'Pending').trim();
    const issueStatus =
      user.isAdmin && isValidIssueStatus(requestedStatus) ? requestedStatus : 'Pending';
    const callStatus = String(body.callStatus || '').trim();

    const saved = await insertIssue({
      date,
      orderId,
      contact: String(body.contact || '').trim(),
      issueType: String(body.issueType || '').trim(),
      purchase: String(body.purchase || '').trim(),
      bookName: String(body.bookName || '').trim(),
      comments: String(body.comments || '').trim(),
      source: String(body.source || '').trim(),
      action: String(body.action || '').trim(),
      agent: user.name,
      validity: String(body.validity || '').trim(),
      callStatus,
      issueStatus,
      remark: String(body.remark || '').trim(),
      month: formatMonthLabel(date),
      media: sanitizeMediaString(body.media),
      lastUpdatedAt: now,
      lastUpdatedBy: user.name,
      lastUpdatedByEmail: user.email,
      createdBy: user.name,
      createdByEmail: user.email,
      solvedBy: issueStatus === 'Solved' ? user.name : '',
      solvedAt: issueStatus === 'Solved' ? now : '',
    });

    await logActivity({
      ts: now,
      date: now.slice(0, 10),
      user: user.name,
      email: user.email,
      orderId: saved.orderId,
      issueId: saved.id,
      action: issueStatus === 'Solved' ? 'Solved' : 'Created',
      details: 'নতুন Issue তোলা হয়েছে',
    });

    const callAlert = NOTIFY_CALL_STATUSES.includes(saved.callStatus)
      ? ' (Customer Not Pick — ফলো-আপ তালিকায় যুক্ত হয়েছে)'
      : '';

    return NextResponse.json({
      ok: true,
      issue: saved,
      message: `Issue সফলভাবে তোলা হয়েছে (#${saved.id})${callAlert}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create issue';
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}

export function GET() {
  return NextResponse.json({ ok: true, options: BUILTIN_OPTIONS });
}
