import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { extractBearerToken, verifySessionToken } from '@/lib/auth';

const MAX_BLOB_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      return NextResponse.json({
        ok: false,
        fallbackRequired: true,
        message: 'BLOB_READ_WRITE_TOKEN is not set. Use URL paste or compressed image fallback.',
      });
    }

    const formData = await req.formData();
    const file = formData.get('file');
    const orderId = String(formData.get('orderId') || 'issue')
      .replace(/[^A-Za-z0-9_-]/g, '_')
      .slice(0, 40);

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, message: 'No file provided.' }, { status: 400 });
    }
    if (file.size > MAX_BLOB_BYTES) {
      return NextResponse.json(
        { ok: false, message: 'File exceeds 15 MB limit.' },
        { status: 400 }
      );
    }

    const mime = file.type || '';
    if (!mime.startsWith('image/') && !mime.startsWith('video/')) {
      return NextResponse.json(
        { ok: false, message: 'Only image and video files are allowed.' },
        { status: 400 }
      );
    }

    const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
    const pathname = `trsp-media/${orderId}_${Date.now()}_${safeName}`;
    const blob = await put(pathname, file, { access: 'public' });

    return NextResponse.json({
      ok: true,
      url: blob.url,
      storage: 'vercel-blob',
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
