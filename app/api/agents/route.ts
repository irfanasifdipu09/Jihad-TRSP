import { NextResponse } from 'next/server';
import { extractBearerToken, hashPasscode, verifySessionToken } from '@/lib/auth';
import { createAgent, findAgentByEmail, listAgents } from '@/lib/db';
import type { Role } from '@/lib/types';

export async function GET(req: Request) {
  try {
    const token = extractBearerToken(req);
    const user = verifySessionToken(token);
    if (!user) {
      return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
    }
    if (!user.isAdmin) {
      return NextResponse.json(
        { ok: false, message: 'শুধুমাত্র Admin AgentMap দেখতে ও পরিবর্তন করতে পারবেন।' },
        { status: 403 }
      );
    }

    const agents = await listAgents();
    return NextResponse.json({ ok: true, agents });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Failed to list agents' },
      { status: 500 }
    );
  }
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
        { ok: false, message: 'শুধুমাত্র Admin নতুন Agent যোগ করতে পারবেন।' },
        { status: 403 }
      );
    }

    const body = (await req.json()) as {
      email?: string;
      name?: string;
      role?: Role;
      active?: boolean;
      pin?: string;
    };

    const email = String(body.email || '').toLowerCase().trim();
    const name = String(body.name || '').trim();
    const role: Role = body.role === 'Admin' ? 'Admin' : 'Agent';
    const active = body.active !== false;
    const pin = String(body.pin || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, message: 'Valid email is required.' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ ok: false, message: 'Agent name is required.' }, { status: 400 });
    }

    const dup = await findAgentByEmail(email);
    if (dup) {
      return NextResponse.json(
        { ok: false, message: 'This email already exists in AgentMap.' },
        { status: 409 }
      );
    }

    const pinHash = pin ? hashPasscode(pin) : null;
    const agent = await createAgent({ email, name, role, active, pinHash });
    return NextResponse.json({ ok: true, agent, message: 'Agent added to AgentMap.' });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : 'Failed to create agent' },
      { status: 500 }
    );
  }
}
