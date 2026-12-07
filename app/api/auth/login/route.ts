import { NextResponse } from 'next/server';
import {
  signSessionToken,
  verifyEnvAdminPasscode,
  verifyPasscodeHash,
} from '@/lib/auth';
import { deriveNameFromEmail } from '@/lib/constants';
import {
  createAgent,
  findAgentByEmail,
  getConfigValue,
  hasAnyAdminPasscodeConfigured,
  isPreviewMode,
} from '@/lib/db';
import type { SessionUser } from '@/lib/types';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      name?: string;
      passcode?: string;
    };

    const email = String(body.email || '').toLowerCase().trim();
    const providedName = String(body.name || '').trim();
    const passcode = String(body.passcode || '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, message: 'সঠিক ইমেইল অ্যাড্রেস দিন (Valid email is required).' },
        { status: 400 }
      );
    }

    const existing = await findAgentByEmail(email);

    if (existing) {
      if (!existing.active) {
        return NextResponse.json(
          {
            ok: false,
            message: `এই অ্যাকাউন্ট (${email}) Admin বন্ধ রেখেছেন। চালু করতে Admin-কে বলুন।`,
          },
          { status: 403 }
        );
      }

      if (existing.role === 'Admin') {
        const adminPassConfigured = await hasAnyAdminPasscodeConfigured();
        if (adminPassConfigured || existing.pinHash) {
          if (!passcode) {
            return NextResponse.json(
              { ok: false, requiresPasscode: true, message: 'Admin পাসকোড দিন (Admin passcode required).' },
              { status: 401 }
            );
          }
          const envMatch = verifyEnvAdminPasscode(passcode);
          const agentPinMatch = existing.pinHash ? verifyPasscodeHash(passcode, existing.pinHash) : false;
          const claimedHash = await getConfigValue('admin_passcode_hash');
          const claimedMatch = claimedHash ? verifyPasscodeHash(passcode, claimedHash) : false;

          if (!envMatch && !agentPinMatch && !claimedMatch) {
            return NextResponse.json(
              { ok: false, requiresPasscode: true, message: 'ভুল Admin পাসকোড (Invalid passcode).' },
              { status: 401 }
            );
          }
        }
      } else if (existing.pinHash) {
        if (!passcode || !verifyPasscodeHash(passcode, existing.pinHash)) {
          return NextResponse.json(
            { ok: false, requiresPasscode: true, message: 'এই অ্যাকাউন্টের PIN সঠিক নয়।' },
            { status: 401 }
          );
        }
      }

      const sessionUser: SessionUser = {
        id: existing.id,
        email: existing.email,
        name: existing.name,
        role: existing.role,
        isAdmin: existing.role === 'Admin',
        isMapped: true,
      };
      const token = signSessionToken(sessionUser);
      return NextResponse.json({
        ok: true,
        token,
        user: sessionUser,
        previewMode: isPreviewMode(),
      });
    }

    // Auto-register brand-new users as Agent role by default
    const derivedName = providedName || deriveNameFromEmail(email);
    const created = await createAgent({
      email,
      name: derivedName,
      role: 'Agent',
      active: true,
      pinHash: null,
    });

    const sessionUser: SessionUser = {
      id: created.id,
      email: created.email,
      name: created.name,
      role: 'Agent',
      isAdmin: false,
      isMapped: false, // triggers Bengali welcome banner for newly auto-registered agents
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
      { ok: false, message: err instanceof Error ? err.message : 'Login failed' },
      { status: 500 }
    );
  }
}
