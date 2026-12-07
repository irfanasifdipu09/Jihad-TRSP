import { neon } from '@neondatabase/serverless';
import {
  DEFAULT_AGENT_MAP,
  deriveNameFromEmail,
  dhakaNowLabel,
  dhakaToday,
  formatMonthLabel,
  normalizeOrderId,
} from './constants';
import type { ActivityEvent, AgentRecord, IssueRecord, Role } from './types';

interface InternalAgent extends AgentRecord {
  pinHash: string | null;
}

interface DemoStore {
  agents: InternalAgent[];
  issues: IssueRecord[];
  activity: ActivityEvent[];
  config: Record<string, string>;
  nextAgentId: number;
  nextIssueId: number;
  nextActivityId: number;
}

declare global {
  var __trspDemoStore: DemoStore | undefined;
  var __trspSchemaReady: Promise<void> | undefined;
}

export function isPreviewMode(): boolean {
  return !(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  return neon(url);
}

function createInitialDemoStore(): DemoStore {
  const today = dhakaToday();
  const month = formatMonthLabel(today);
  const d = new Date(`${today}T00:00:00`);
  const dayOffset = (offset: number) => {
    const dt = new Date(d.getTime() - offset * 86400000);
    const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  };

  const agents: InternalAgent[] = [
    ...DEFAULT_AGENT_MAP.map((a, idx) => ({
      id: idx + 1,
      email: a.email.toLowerCase(),
      name: a.name,
      role: a.role,
      active: a.active,
      hasPin: false,
      pinHash: null,
      createdAt: `${dayOffset(30)} 09:00`,
    })),
    {
      id: DEFAULT_AGENT_MAP.length + 1,
      email: 'irfanasifdipu0@gmail.com',
      name: 'Irfanasifdipu',
      role: 'Agent',
      active: true,
      hasPin: false,
      pinHash: null,
      createdAt: `${dayOffset(10)} 10:00`,
    },
  ];

  const issues: IssueRecord[] = [
    {
      id: 1,
      date: today,
      orderId: 'TRSP261204W8FZM',
      contact: '01828332950',
      issueType: 'Wrong Product Shipped',
      purchase: 'Online',
      bookName: 'Chemistry 1st Paper - HSC 2027 Quick Preparation Series',
      comments: 'রসায়ন ১ম পত্রের পরিবর্তে ২য় পত্র পাঠিয়ে দেওয়া হয়েছে।',
      source: 'Incoming',
      action: 'বই পরিবর্তন করে দিতে হবে',
      agent: 'Jasim',
      validity: 'Valid',
      callStatus: 'Not Pick',
      issueStatus: 'Pending',
      remark: 'বিকল্প সময়ে আবার কল করতে হবে',
      month,
      media: '',
      lastUpdatedAt: `${today} 16:01`,
      lastUpdatedBy: 'Jihad',
      lastUpdatedByEmail: 'admin@trsp.com',
      createdBy: 'Jasim',
      createdByEmail: 'rsp.csejusim@gmail.com',
      solvedBy: '',
      solvedAt: '',
    },
    {
      id: 2,
      date: today,
      orderId: 'TRSP261203WHKXN',
      contact: '01603264658',
      issueType: 'Gift Missing',
      purchase: 'Online',
      bookName: 'SSC Pocket Book 4th Edition 2025',
      comments: 'SSC Pocket Book 4th Edition 2025 বইটা যায়নি এই অর্ডার এর সাথে',
      source: 'Social',
      action: 'গিফট দিতে হবে',
      agent: 'Zubaer',
      validity: 'Valid',
      callStatus: 'Answerd',
      issueStatus: 'Solved',
      remark: 'কুরিয়ারে পাঠানো হয়েছে',
      month,
      media: '',
      lastUpdatedAt: `${today} 11:52`,
      lastUpdatedBy: 'Jihad',
      lastUpdatedByEmail: 'admin@trsp.com',
      createdBy: 'Zubaer',
      createdByEmail: 'rsp.cse.zubaer@gmail.com',
      solvedBy: 'Jihad',
      solvedAt: `${today} 11:52`,
    },
    {
      id: 3,
      date: today,
      orderId: 'TRSP261204DJFYB',
      contact: '01844361691',
      issueType: 'Page Missing',
      purchase: 'Online',
      bookName: 'Engineering & Varsity Admission Handbook - 1st Edition',
      comments: '17,20,21,24,25,28,29,32 পেজের সিরিয়াল ঠিক নাই।',
      source: 'Feedback',
      action: 'বই পরিবর্তন করে দিতে হবে',
      agent: 'Tanvir',
      validity: 'Valid',
      callStatus: 'Answerd',
      issueStatus: 'Solved',
      remark: 'নতুন কপি রিপ্লেস করা হয়েছে',
      month,
      media: '',
      lastUpdatedAt: `${today} 11:46`,
      lastUpdatedBy: 'Jihad',
      lastUpdatedByEmail: 'admin@trsp.com',
      createdBy: 'Tanvir',
      createdByEmail: 'rsp.cse.tanvir123@gmail.com',
      solvedBy: 'Jihad',
      solvedAt: `${today} 11:46`,
    },
    {
      id: 4,
      date: dayOffset(1),
      orderId: 'TRSP261129FJAEB',
      contact: '01755849210',
      issueType: 'Binding Problem',
      purchase: 'Online',
      bookName: 'Medical & Dental Admission Question Bank 2026',
      comments: 'বইয়ের শেষের দিকের বাঁধাই খুলে যাচ্ছে, নতুন কপি পাঠাতে হবে।',
      source: 'Order Confirm',
      action: 'বই পরিবর্তন করে দিতে হবে',
      agent: 'alamin',
      validity: 'Valid',
      callStatus: 'Switch Off',
      issueStatus: 'Follow Up',
      remark: 'কাস্টমারের ফোন বন্ধ পাওয়া গেছে',
      month: formatMonthLabel(dayOffset(1)),
      media: '',
      lastUpdatedAt: `${dayOffset(1)} 17:30`,
      lastUpdatedBy: 'alamin',
      lastUpdatedByEmail: 'rsp.csealamin637@gmail.com',
      createdBy: 'alamin',
      createdByEmail: 'rsp.csealamin637@gmail.com',
      solvedBy: '',
      solvedAt: '',
    },
    {
      id: 5,
      date: dayOffset(2),
      orderId: 'TRSP261128KLMNP',
      contact: '01911223344',
      issueType: 'Book Missing',
      purchase: 'Off-line',
      bookName: 'BCS Preliminary Digest 2026 Edition',
      comments: 'অর্ডারে ২টি বই ছিল কিন্তু প্যাকেটে ১টি পাওয়া গেছে।',
      source: 'Daily Sheet',
      action: 'বই পাঠিয়ে দিতে হবে',
      agent: 'Raja',
      validity: 'Valid',
      callStatus: 'Answerd',
      issueStatus: 'Processing',
      remark: 'প্যাকেজিং টিমকে জানানো হয়েছে',
      month: formatMonthLabel(dayOffset(2)),
      media: '',
      lastUpdatedAt: `${dayOffset(2)} 14:15`,
      lastUpdatedBy: 'Raja',
      lastUpdatedByEmail: 'aaravraja38@gmail.com',
      createdBy: 'Raja',
      createdByEmail: 'aaravraja38@gmail.com',
      solvedBy: '',
      solvedAt: '',
    },
    {
      id: 6,
      date: dayOffset(4),
      orderId: 'TRSP261125QWRTY',
      contact: '01534987654',
      issueType: 'Delivery Issue',
      purchase: 'Online',
      bookName: 'Varsity A Unit / GST Master Guide 2026',
      comments: 'কুরিয়ার ডেলিভারি ম্যান অতিরিক্ত চার্জ দাবি করছে ও পার্সেল হোল্ড করেছে।',
      source: 'TawkTo',
      action: 'কথা বলে জেনে নিতে হবে',
      agent: 'Ridoy',
      validity: 'Confused',
      callStatus: 'No Response',
      issueStatus: 'Unsolved',
      remark: 'কুরিয়ার হাব থেকে কনফার্মেশন পেন্ডিং',
      month: formatMonthLabel(dayOffset(4)),
      media: '',
      lastUpdatedAt: `${dayOffset(4)} 18:05`,
      lastUpdatedBy: 'Jihad',
      lastUpdatedByEmail: 'admin@trsp.com',
      createdBy: 'Ridoy',
      createdByEmail: 'jihadzaman47@gmail.com',
      solvedBy: '',
      solvedAt: '',
    },
  ];

  const activity: ActivityEvent[] = [
    {
      id: 1,
      ts: `${today} 10:15`,
      date: today,
      user: 'Jasim',
      email: 'rsp.csejusim@gmail.com',
      orderId: 'TRSP261204W8FZM',
      issueId: 1,
      action: 'Created',
      details: 'নতুন Issue তোলা হয়েছে',
    },
    {
      id: 2,
      ts: `${today} 11:46`,
      date: today,
      user: 'Jihad',
      email: 'admin@trsp.com',
      orderId: 'TRSP261204DJFYB',
      issueId: 3,
      action: 'Solved',
      details: 'Issue Status: "Pending" → "Solved"',
    },
    {
      id: 3,
      ts: `${today} 11:52`,
      date: today,
      user: 'Jihad',
      email: 'admin@trsp.com',
      orderId: 'TRSP261203WHKXN',
      issueId: 2,
      action: 'Solved',
      details: 'Issue Status: "Processing" → "Solved"',
    },
    {
      id: 4,
      ts: `${dayOffset(1)} 17:30`,
      date: dayOffset(1),
      user: 'alamin',
      email: 'rsp.csealamin637@gmail.com',
      orderId: 'TRSP261129FJAEB',
      issueId: 4,
      action: 'Updated',
      details: 'Call Status: "Not Pick" → "Switch Off"',
    },
  ];

  return {
    agents,
    issues,
    activity,
    config: {},
    nextAgentId: agents.length + 1,
    nextIssueId: issues.length + 1,
    nextActivityId: activity.length + 1,
  };
}

function getDemoStore(): DemoStore {
  if (!globalThis.__trspDemoStore) {
    globalThis.__trspDemoStore = createInitialDemoStore();
  }
  return globalThis.__trspDemoStore;
}

export async function ensureSchema(): Promise<void> {
  if (isPreviewMode()) {
    getDemoStore();
    return;
  }

  if (!globalThis.__trspSchemaReady) {
    globalThis.__trspSchemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS agents (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'Agent',
          active BOOLEAN NOT NULL DEFAULT TRUE,
          pin_hash TEXT,
          created_at TEXT NOT NULL
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS issues (
          id SERIAL PRIMARY KEY,
          date TEXT NOT NULL,
          order_id TEXT NOT NULL,
          order_id_norm TEXT NOT NULL UNIQUE,
          contact TEXT NOT NULL,
          issue_type TEXT NOT NULL,
          purchase TEXT NOT NULL,
          book_name TEXT NOT NULL,
          comments TEXT NOT NULL DEFAULT '',
          source TEXT NOT NULL,
          action TEXT NOT NULL,
          agent TEXT NOT NULL,
          validity TEXT NOT NULL,
          call_status TEXT NOT NULL DEFAULT '',
          issue_status TEXT NOT NULL DEFAULT 'Pending',
          remark TEXT NOT NULL DEFAULT '',
          month TEXT NOT NULL DEFAULT '',
          media TEXT NOT NULL DEFAULT '',
          last_updated_at TEXT NOT NULL,
          last_updated_by TEXT NOT NULL,
          last_updated_by_email TEXT NOT NULL,
          created_by TEXT NOT NULL,
          created_by_email TEXT NOT NULL,
          solved_by TEXT NOT NULL DEFAULT '',
          solved_at TEXT NOT NULL DEFAULT ''
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS activity_logs (
          id SERIAL PRIMARY KEY,
          ts TEXT NOT NULL,
          date TEXT NOT NULL,
          user_name TEXT NOT NULL,
          email TEXT NOT NULL,
          order_id TEXT NOT NULL,
          issue_id INTEGER,
          action TEXT NOT NULL,
          details TEXT NOT NULL DEFAULT ''
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS app_config (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `;

      const existingAgents = await sql`SELECT COUNT(*)::int AS cnt FROM agents`;
      const count = Number(existingAgents[0]?.cnt ?? 0);
      if (count === 0) {
        const now = dhakaNowLabel();
        for (const a of DEFAULT_AGENT_MAP) {
          await sql`
            INSERT INTO agents (email, name, role, active, pin_hash, created_at)
            VALUES (${a.email.toLowerCase()}, ${a.name}, ${a.role}, ${a.active}, ${null}, ${now})
            ON CONFLICT (email) DO NOTHING
          `;
        }
      }
    })().catch((err) => {
      globalThis.__trspSchemaReady = undefined;
      throw err;
    });
  }

  await globalThis.__trspSchemaReady;
}

function mapDbAgent(row: Record<string, unknown>): InternalAgent {
  return {
    id: Number(row.id),
    email: String(row.email || ''),
    name: String(row.name || ''),
    role: String(row.role) === 'Admin' ? 'Admin' : 'Agent',
    active: Boolean(row.active),
    hasPin: Boolean(row.pin_hash),
    pinHash: row.pin_hash ? String(row.pin_hash) : null,
    createdAt: String(row.created_at || ''),
  };
}

function mapDbIssue(row: Record<string, unknown>): IssueRecord {
  return {
    id: Number(row.id),
    date: String(row.date || ''),
    orderId: String(row.order_id || ''),
    contact: String(row.contact || ''),
    issueType: String(row.issue_type || ''),
    purchase: String(row.purchase || ''),
    bookName: String(row.book_name || ''),
    comments: String(row.comments || ''),
    source: String(row.source || ''),
    action: String(row.action || ''),
    agent: String(row.agent || ''),
    validity: String(row.validity || ''),
    callStatus: String(row.call_status || ''),
    issueStatus: String(row.issue_status || 'Pending'),
    remark: String(row.remark || ''),
    month: String(row.month || ''),
    media: String(row.media || ''),
    lastUpdatedAt: String(row.last_updated_at || ''),
    lastUpdatedBy: String(row.last_updated_by || ''),
    lastUpdatedByEmail: String(row.last_updated_by_email || ''),
    createdBy: String(row.created_by || ''),
    createdByEmail: String(row.created_by_email || ''),
    solvedBy: String(row.solved_by || ''),
    solvedAt: String(row.solved_at || ''),
  };
}

function mapDbActivity(row: Record<string, unknown>): ActivityEvent {
  return {
    id: Number(row.id),
    ts: String(row.ts || ''),
    date: String(row.date || ''),
    user: String(row.user_name || ''),
    email: String(row.email || ''),
    orderId: String(row.order_id || ''),
    issueId: row.issue_id != null ? Number(row.issue_id) : null,
    action: String(row.action || ''),
    details: String(row.details || ''),
  };
}

/* ==================== Config ==================== */

export async function getConfigValue(key: string): Promise<string | null> {
  await ensureSchema();
  if (isPreviewMode()) {
    return getDemoStore().config[key] ?? null;
  }
  const sql = getSql();
  const rows = await sql`SELECT value FROM app_config WHERE key = ${key} LIMIT 1`;
  return rows[0]?.value != null ? String(rows[0].value) : null;
}

export async function setConfigValue(key: string, value: string): Promise<void> {
  await ensureSchema();
  if (isPreviewMode()) {
    getDemoStore().config[key] = value;
    return;
  }
  const sql = getSql();
  await sql`
    INSERT INTO app_config (key, value)
    VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `;
}

export async function hasAnyAdminPasscodeConfigured(): Promise<boolean> {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim()) return true;
  const claimed = await getConfigValue('admin_passcode_hash');
  return Boolean(claimed);
}

/* ==================== Agents ==================== */

export async function findAgentByEmail(email: string): Promise<InternalAgent | null> {
  await ensureSchema();
  const clean = email.toLowerCase().trim();
  if (isPreviewMode()) {
    return getDemoStore().agents.find((a) => a.email === clean) ?? null;
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM agents WHERE email = ${clean} LIMIT 1`;
  return rows[0] ? mapDbAgent(rows[0]) : null;
}

export async function listAgents(): Promise<AgentRecord[]> {
  await ensureSchema();
  if (isPreviewMode()) {
    return getDemoStore().agents.map(({ pinHash: _p, ...rest }) => rest);
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM agents ORDER BY role ASC, name ASC`;
  return rows.map((r) => {
    const { pinHash: _p, ...rest } = mapDbAgent(r);
    return rest;
  });
}

export async function createAgent(input: {
  email: string;
  name: string;
  role: Role;
  active?: boolean;
  pinHash?: string | null;
}): Promise<AgentRecord> {
  await ensureSchema();
  const cleanEmail = input.email.toLowerCase().trim();
  const now = dhakaNowLabel();
  if (isPreviewMode()) {
    const store = getDemoStore();
    const existing = store.agents.find((a) => a.email === cleanEmail);
    if (existing) {
      throw new Error('Agent with this email already exists.');
    }
    const created: InternalAgent = {
      id: store.nextAgentId++,
      email: cleanEmail,
      name: input.name.trim(),
      role: input.role,
      active: input.active ?? true,
      hasPin: Boolean(input.pinHash),
      pinHash: input.pinHash ?? null,
      createdAt: now,
    };
    store.agents.push(created);
    const { pinHash: _p, ...rest } = created;
    return rest;
  }

  const sql = getSql();
  const rows = await sql`
    INSERT INTO agents (email, name, role, active, pin_hash, created_at)
    VALUES (${cleanEmail}, ${input.name.trim()}, ${input.role}, ${input.active ?? true}, ${input.pinHash ?? null}, ${now})
    RETURNING *
  `;
  const { pinHash: _p, ...rest } = mapDbAgent(rows[0]);
  return rest;
}

export async function upsertAdminAgent(email: string, providedName?: string): Promise<AgentRecord> {
  await ensureSchema();
  const cleanEmail = email.toLowerCase().trim();
  const cleanName = String(providedName || '').trim();
  const now = dhakaNowLabel();

  if (isPreviewMode()) {
    const store = getDemoStore();
    const existing = store.agents.find((a) => a.email === cleanEmail);
    if (existing) {
      existing.role = 'Admin';
      existing.active = true;
      if (cleanName) existing.name = cleanName;
      const { pinHash: _p, ...rest } = existing;
      return rest;
    }
    const created: InternalAgent = {
      id: store.nextAgentId++,
      email: cleanEmail,
      name: cleanName || deriveNameFromEmail(cleanEmail),
      role: 'Admin',
      active: true,
      hasPin: false,
      pinHash: null,
      createdAt: now,
    };
    store.agents.push(created);
    const { pinHash: _p, ...rest } = created;
    return rest;
  }

  const sql = getSql();
  const fallbackName = cleanName || deriveNameFromEmail(cleanEmail);
  const rows = await sql`
    INSERT INTO agents (email, name, role, active, pin_hash, created_at)
    VALUES (${cleanEmail}, ${fallbackName}, 'Admin', TRUE, ${null}, ${now})
    ON CONFLICT (email) DO UPDATE SET
      role = 'Admin',
      active = TRUE,
      name = COALESCE(NULLIF(${cleanName}, ''), agents.name)
    RETURNING *
  `;
  const { pinHash: _p, ...rest } = mapDbAgent(rows[0]);
  return rest;
}

export async function updateAgentById(
  id: number,
  patch: {
    name?: string;
    role?: Role;
    active?: boolean;
    pinHash?: string | null;
    clearPin?: boolean;
  }
): Promise<AgentRecord | null> {
  await ensureSchema();
  if (isPreviewMode()) {
    const store = getDemoStore();
    const target = store.agents.find((a) => a.id === id);
    if (!target) return null;
    if (patch.name !== undefined) target.name = patch.name.trim();
    if (patch.role !== undefined) target.role = patch.role;
    if (patch.active !== undefined) target.active = patch.active;
    if (patch.clearPin) {
      target.pinHash = null;
      target.hasPin = false;
    } else if (patch.pinHash) {
      target.pinHash = patch.pinHash;
      target.hasPin = true;
    }
    const { pinHash: _p, ...rest } = target;
    return rest;
  }

  const sql = getSql();
  const currentRows = await sql`SELECT * FROM agents WHERE id = ${id} LIMIT 1`;
  if (!currentRows[0]) return null;
  const current = mapDbAgent(currentRows[0]);
  const nextName = patch.name !== undefined ? patch.name.trim() : current.name;
  const nextRole = patch.role !== undefined ? patch.role : current.role;
  const nextActive = patch.active !== undefined ? patch.active : current.active;
  const nextPinHash = patch.clearPin
    ? null
    : patch.pinHash !== undefined
      ? patch.pinHash
      : current.pinHash;

  const updated = await sql`
    UPDATE agents
    SET name = ${nextName}, role = ${nextRole}, active = ${nextActive}, pin_hash = ${nextPinHash}
    WHERE id = ${id}
    RETURNING *
  `;
  const { pinHash: _p, ...rest } = mapDbAgent(updated[0]);
  return rest;
}

/* ==================== Issues ==================== */

export async function listIssues(): Promise<IssueRecord[]> {
  await ensureSchema();
  if (isPreviewMode()) {
    return [...getDemoStore().issues].sort((a, b) => b.id - a.id);
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM issues ORDER BY id DESC`;
  return rows.map(mapDbIssue);
}

export async function findIssueById(id: number): Promise<IssueRecord | null> {
  await ensureSchema();
  if (isPreviewMode()) {
    return getDemoStore().issues.find((i) => i.id === id) ?? null;
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM issues WHERE id = ${id} LIMIT 1`;
  return rows[0] ? mapDbIssue(rows[0]) : null;
}

export async function findDuplicateOrder(orderId: string, excludeId?: number): Promise<IssueRecord | null> {
  await ensureSchema();
  const norm = normalizeOrderId(orderId);
  if (!norm) return null;
  if (isPreviewMode()) {
    return (
      getDemoStore().issues.find(
        (i) => normalizeOrderId(i.orderId) === norm && (excludeId == null || i.id !== excludeId)
      ) ?? null
    );
  }
  const sql = getSql();
  const rows =
    excludeId != null
      ? await sql`SELECT * FROM issues WHERE order_id_norm = ${norm} AND id <> ${excludeId} LIMIT 1`
      : await sql`SELECT * FROM issues WHERE order_id_norm = ${norm} LIMIT 1`;
  return rows[0] ? mapDbIssue(rows[0]) : null;
}

export async function insertIssue(input: Omit<IssueRecord, 'id'>): Promise<IssueRecord> {
  await ensureSchema();
  const norm = normalizeOrderId(input.orderId);
  if (isPreviewMode()) {
    const store = getDemoStore();
    const record: IssueRecord = { ...input, id: store.nextIssueId++ };
    store.issues.push(record);
    return record;
  }
  const sql = getSql();
  const rows = await sql`
    INSERT INTO issues (
      date, order_id, order_id_norm, contact, issue_type, purchase, book_name,
      comments, source, action, agent, validity, call_status, issue_status,
      remark, month, media, last_updated_at, last_updated_by,
      last_updated_by_email, created_by, created_by_email, solved_by, solved_at
    ) VALUES (
      ${input.date}, ${input.orderId}, ${norm}, ${input.contact}, ${input.issueType},
      ${input.purchase}, ${input.bookName}, ${input.comments}, ${input.source},
      ${input.action}, ${input.agent}, ${input.validity}, ${input.callStatus},
      ${input.issueStatus}, ${input.remark}, ${input.month}, ${input.media},
      ${input.lastUpdatedAt}, ${input.lastUpdatedBy}, ${input.lastUpdatedByEmail},
      ${input.createdBy}, ${input.createdByEmail}, ${input.solvedBy}, ${input.solvedAt}
    )
    RETURNING *
  `;
  return mapDbIssue(rows[0]);
}

export async function updateIssueRecord(id: number, input: Omit<IssueRecord, 'id'>): Promise<IssueRecord | null> {
  await ensureSchema();
  const norm = normalizeOrderId(input.orderId);
  if (isPreviewMode()) {
    const store = getDemoStore();
    const idx = store.issues.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const updated: IssueRecord = { ...input, id };
    store.issues[idx] = updated;
    return updated;
  }
  const sql = getSql();
  const rows = await sql`
    UPDATE issues SET
      date = ${input.date},
      order_id = ${input.orderId},
      order_id_norm = ${norm},
      contact = ${input.contact},
      issue_type = ${input.issueType},
      purchase = ${input.purchase},
      book_name = ${input.bookName},
      comments = ${input.comments},
      source = ${input.source},
      action = ${input.action},
      agent = ${input.agent},
      validity = ${input.validity},
      call_status = ${input.callStatus},
      issue_status = ${input.issueStatus},
      remark = ${input.remark},
      month = ${input.month},
      media = ${input.media},
      last_updated_at = ${input.lastUpdatedAt},
      last_updated_by = ${input.lastUpdatedBy},
      last_updated_by_email = ${input.lastUpdatedByEmail},
      created_by = ${input.createdBy},
      created_by_email = ${input.createdByEmail},
      solved_by = ${input.solvedBy},
      solved_at = ${input.solvedAt}
    WHERE id = ${id}
    RETURNING *
  `;
  return rows[0] ? mapDbIssue(rows[0]) : null;
}

/* ==================== Activity Log ==================== */

export async function logActivity(input: Omit<ActivityEvent, 'id'>): Promise<void> {
  await ensureSchema();
  if (isPreviewMode()) {
    const store = getDemoStore();
    store.activity.push({ ...input, id: store.nextActivityId++ });
    return;
  }
  const sql = getSql();
  await sql`
    INSERT INTO activity_logs (ts, date, user_name, email, order_id, issue_id, action, details)
    VALUES (
      ${input.ts}, ${input.date}, ${input.user}, ${input.email},
      ${input.orderId}, ${input.issueId}, ${input.action}, ${input.details}
    )
  `;
}

export async function listActivity(days = 40): Promise<{ events: ActivityEvent[]; users: string[] }> {
  await ensureSchema();
  const clampedDays = Math.min(62, Math.max(7, Number(days) || 40));
  const today = dhakaToday();
  const base = new Date(`${today}T00:00:00`);
  const cutoffDate = new Date(base.getTime() - (clampedDays - 1) * 86400000);
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const cutoff = `${cutoffDate.getFullYear()}-${p(cutoffDate.getMonth() + 1)}-${p(cutoffDate.getDate())}`;

  let events: ActivityEvent[];
  if (isPreviewMode()) {
    events = getDemoStore().activity.filter((e) => e.date >= cutoff);
  } else {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM activity_logs
      WHERE date >= ${cutoff}
      ORDER BY id DESC
      LIMIT 1500
    `;
    events = rows.map(mapDbActivity);
  }

  const users = Array.from(new Set(events.map((e) => e.user).filter(Boolean))).sort();
  return { events, users };
}
