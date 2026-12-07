import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';
import { BUILTIN_OPTIONS, computeStats, dhakaToday } from '@/lib/constants';
import { isPreviewMode, listActivity, listAgents, listIssues } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }

    const [issues, allAgents, activity] = await Promise.all([
      listIssues(),
      listAgents(),
      listActivity(40),
    ]);

    const today = dhakaToday();
    const stats = computeStats(issues, user.name, today);
    const activeAgentNames = Array.from(
      new Set(allAgents.filter((a) => a.active).map((a) => a.name))
    ).sort();

    return NextResponse.json({
      ok: true,
      user,
      options: BUILTIN_OPTIONS,
      stats,
      issues,
      agents: activeAgentNames,
      activity,
      today,
      previewMode: isPreviewMode(),
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Failed to load data' },
      { status: 500 }
    );
  }
}
