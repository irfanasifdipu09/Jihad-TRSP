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
  upsertAdminAgent,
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
    const passcode = String(body.passcode || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, message: 'সঠিক ইমেইল অ্যাড্রেস দিন (Valid email is required).' },
        { status: 400 }
      );
    }

    const existing = await findAgentByEmail(email);

    // 1. If a passcode/PIN was entered (not blank):
    if (passcode !== '') {
      // First check if it matches process.env.ADMIN_PASSCODE (when ADMIN_PASSCODE is set)
      if (process.env.ADMIN_PASSCODE?.trim() && verifyEnvAdminPasscode(passcode)) {
        const adminAgent = await upsertAdminAgent(email, providedName);
        const sessionUser: SessionUser = {
          id: adminAgent.id,
          email: adminAgent.email,
          name: adminAgent.name,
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
      }

      // Otherwise check personal PIN or claimed admin passcode hash (only if ADMIN_PASSCODE is unset for claimed admin)
      const personalPinMatch = Boolean(
        existing?.pinHash && verifyPasscodeHash(passcode, existing.pinHash)
      );
      const claimedHash =
        !process.env.ADMIN_PASSCODE?.trim() && existing?.role === 'Admin'
          ? await getConfigValue('admin_passcode_hash')
          : null;
      const claimedMatch = Boolean(claimedHash && verifyPasscodeHash(passcode, claimedHash));

      if (!personalPinMatch && !claimedMatch) {
        return NextResponse.json(
          { ok: false, requiresPasscode: true, message: 'Invalid Admin Passcode / PIN' },
          { status: 401 }
        );
      }

      if (existing && !existing.active) {
        return NextResponse.json(
          {
            ok: false,
            message: `এই অ্যাকাউন্ট (${email}) Admin বন্ধ রেখেছেন। চালু করতে Admin-কে বলুন।`,
          },
          { status: 403 }
        );
      }

      if (existing) {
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

      return NextResponse.json(
        { ok: false, requiresPasscode: true, message: 'Invalid Admin Passcode / PIN' },
        { status: 401 }
      );
    }

    // 2. Passcode/PIN field left blank: keep existing behavior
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
          return NextResponse.json(
            {
              ok: false,
              requiresPasscode: true,
              message: 'Admin পাসকোড দিন (Admin passcode required).',
            },
            { status: 401 }
          );
        }
      } else if (existing.pinHash) {
        return NextResponse.json(
          {
            ok: false,
            requiresPasscode: true,
            message: 'এই অ্যাকাউন্টের PIN দিন (Account PIN required).',
          },
          { status: 401 }
        );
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

    // Auto-register brand-new users as Agent role by default when passcode is blank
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
      isMapped: false,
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
