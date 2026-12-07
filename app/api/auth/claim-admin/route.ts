import { NextResponse } from 'next/server';
import { hashPasscode, signSessionToken } from '@/lib/auth';
import { deriveNameFromEmail } from '@/lib/constants';
import {
  createAgent,
  findAgentByEmail,
  hasAnyAdminPasscodeConfigured,
  isPreviewMode,
  setConfigValue,
  updateAgentById,
} from '@/lib/db';
import type { SessionUser } from '@/lib/types';

export async function POST(req: Request) {
  try {
    const alreadyConfigured = await hasAnyAdminPasscodeConfigured();
    if (alreadyConfigured) {
      return NextResponse.json(
        { ok: false, message: 'Admin passcode is already configured. Please sign in normally.' },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      email?: string;
      name?: string;
      passcode?: string;
    };
    const email = String(body.email || '').toLowerCase().trim();
    const passcode = String(body.passcode || '').trim();
    const providedName = String(body.name || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, message: 'Valid Admin email is required.' },
        { status: 400 }
      );
    }
    if (passcode.length < 4) {
      return NextResponse.json(
        { ok: false, message: 'Admin passcode must be at least 4 characters.' },
        { status: 400 }
      );
    }

    const passcodeHash = hashPasscode(passcode);
    await setConfigValue('admin_passcode_hash', passcodeHash);

    const existing = await findAgentByEmail(email);
    const finalName = providedName || existing?.name || deriveNameFromEmail(email) || 'Jihad';
    let agentRecord;
    if (existing) {
      agentRecord = await updateAgentById(existing.id, {
        name: finalName,
        role: 'Admin',
        active: true,
        pinHash: passcodeHash,
      });
    } else {
      agentRecord = await createAgent({
        email,
        name: finalName,
        role: 'Admin',
        active: true,
        pinHash: passcodeHash,
      });
    }

    if (!agentRecord) {
      return NextResponse.json({ ok: false, message: 'Failed to create Admin account.' }, { status: 500 });
    }

    const sessionUser: SessionUser = {
      id: agentRecord.id,
      email: agentRecord.email,
      name: agentRecord.name,
      role: 'Admin',
      isAdmin: true,
      isMapped: true,
    };

    const token = signSessionToken(sessionUser);
    return NextResponse.json({
      ok: true,
      token,
      user: sessionUser,
      previewMode: isPreviewMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Admin setup failed' },
      { status: 500 }
    );
  }
}
