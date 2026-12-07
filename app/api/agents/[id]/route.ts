import { NextResponse } from 'next/server';
import { extractBearerToken, hashPasscode, verifySessionToken } from '@/lib/auth';
import { updateAgentById } from '@/lib/db';
import type { Role } from '@/lib/types';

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
    if (!user.isAdmin) {
      return NextResponse.json(
        { ok: false, message: 'শুধুমাত্র Admin AgentMap এডিট করতে পারবেন।' },
        { status: 403 }
      );
    }

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: 'Invalid agent ID.' }, { status: 400 });
    }

    const body = (await req.json()) as {
      name?: string;
      role?: Role;
      active?: boolean;
      pin?: string;
      clearPin?: boolean;
    };

    const patch: {
      name?: string;
      role?: Role;
      active?: boolean;
      pinHash?: string | null;
      clearPin?: boolean;
    } = {};

    if (body.name !== undefined) {
      const trimmed = String(body.name).trim();
      if (!trimmed) {
        return NextResponse.json({ ok: false, message: 'Agent name cannot be empty.' }, { status: 400 });
      }
      patch.name = trimmed;
    }
    if (body.role !== undefined) {
      patch.role = body.role === 'Admin' ? 'Admin' : 'Agent';
    }
    if (body.active !== undefined) {
      patch.active = Boolean(body.active);
    }
    if (body.clearPin) {
      patch.clearPin = true;
    } else if (body.pin && String(body.pin).trim()) {
      patch.pinHash = hashPasscode(String(body.pin).trim());
    }

    const updated = await updateAgentById(id, patch);
    if (!updated) {
      return NextResponse.json({ ok: false, message: 'Agent not found.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, agent: updated, message: 'AgentMap updated.' });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Failed to update agent' },
      { status: 500 }
    );
  }
}
