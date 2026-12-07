import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';
import { dhakaNowLabel, formatMonthLabel } from '@/lib/constants';
import { findDuplicateOrder, findIssueById, logActivity, updateIssueRecord } from '@/lib/db';
import {
  isValidIssueStatus,
  sanitizeMediaString,
  validateIssuePayload,
  type IssuePayload,
} from '@/lib/validation';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'Invalid issue ID.' }, { status: 400 });
    }

    const existing = await findIssueById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, message: `Issue পাওয়া যায়নি (#${id})।` },
        { status: 404 }
      );
    }

    const body = (await req.json()) as IssuePayload;
    const err = validateIssuePayload(body);
    if (err) {
      return NextResponse.json({ ok: false, message: err }, { status: 400 });
    }

    const requestedStatus = String(body.issueStatus || existing.issueStatus || 'Pending').trim();
    if (!isValidIssueStatus(requestedStatus)) {
      return NextResponse.json({ ok: false, message: 'Invalid Issue Status.' }, { status: 400 });
    }

    if (requestedStatus !== existing.issueStatus && !user.isAdmin) {
      return NextResponse.json(
        {
          ok: false,
          statusBlocked: true,
          message: `Issue Status শুধুমাত্র Admin পরিবর্তন করতে পারবেন। আপনার বাকি পরিবর্তনও সংরক্ষণ করা হয়নি — Status আগেরটাই (${existing.issueStatus || 'Pending'}) রেখে আবার Save করুন।`,
        },
        { status: 403 }
      );
    }

    const orderId = String(body.orderId || '').trim();
    const dup = await findDuplicateOrder(orderId, id);
    if (dup) {
      return NextResponse.json(
        {
          ok: false,
          duplicate: true,
          message: `এই Order ID/Name অন্য একটি Issue-তে আছে (#${dup.id})।`,
        },
        { status: 409 }
      );
    }

    const date = String(body.date || '').trim();
    const now = dhakaNowLabel();
    const nextMedia =
      body.media !== undefined ? sanitizeMediaString(body.media) : existing.media;

    const solvedBy =
      requestedStatus === 'Solved' && existing.issueStatus !== 'Solved'
        ? user.name
        : existing.solvedBy;
    const solvedAt =
      requestedStatus === 'Solved' && existing.issueStatus !== 'Solved'
        ? now
        : existing.solvedAt;

    const updated = await updateIssueRecord(id, {
      date,
      orderId,
      contact: String(body.contact || '').trim(),
      issueType: String(body.issueType || '').trim(),
      purchase: String(body.purchase || '').trim(),
      bookName: String(body.bookName || '').trim(),
      comments: String(body.comments || '').trim(),
      source: String(body.source || '').trim(),
      action: String(body.action || '').trim(),
      agent: existing.agent || user.name,
      validity: String(body.validity || '').trim(),
      callStatus: String(body.callStatus || '').trim(),
      issueStatus: requestedStatus,
      remark: String(body.remark || '').trim(),
      month: formatMonthLabel(date),
      media: nextMedia,
      lastUpdatedAt: now,
      lastUpdatedBy: user.name,
      lastUpdatedByEmail: user.email,
      createdBy: existing.createdBy || existing.agent || user.name,
      createdByEmail: existing.createdByEmail || user.email,
      solvedBy,
      solvedAt,
    });

    if (!updated) {
      return NextResponse.json({ ok: false, message: 'Update failed.' }, { status: 500 });
    }

    const actAction =
      requestedStatus === 'Solved' && existing.issueStatus !== 'Solved'
        ? 'Solved'
        : requestedStatus !== existing.issueStatus
          ? 'Status Change'
          : 'Updated';

    const changeParts: string[] = [];
    if (existing.issueStatus !== updated.issueStatus) {
      changeParts.push(`Issue Status: "${existing.issueStatus}" → "${updated.issueStatus}"`);
    }
    if (existing.callStatus !== updated.callStatus) {
      changeParts.push(`Call Status: "${existing.callStatus || '-'}" → "${updated.callStatus || '-'}"`);
    }

    await logActivity({
      ts: now,
      date: now.slice(0, 10),
      user: user.name,
      email: user.email,
      orderId: updated.orderId,
      issueId: updated.id,
      action: actAction,
      details: changeParts.join('; ') || actAction,
    });

    return NextResponse.json({
      ok: true,
      issue: updated,
      message: `আপডেট সংরক্ষণ হয়েছে। Last Updated: ${now} (${user.name})`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Update failed' },
      { status: 500 }
    );
  }
}
