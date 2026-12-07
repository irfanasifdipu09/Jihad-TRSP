import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';
import { hasAnyAdminPasscodeConfigured, isPreviewMode } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    const adminConfigured = await hasAnyAdminPasscodeConfigured();
    return NextResponse.json({
      authenticated: Boolean(user),
      user,
      previewMode: isPreviewMode(),
      adminClaimAvailable: !adminConfigured,
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Status check failed' },
      { status: 500 }
    );
  }
}
