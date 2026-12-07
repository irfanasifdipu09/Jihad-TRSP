'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Save, Users, X } from 'lucide-react';
import type { AgentRecord, Role } from '@/lib/types';

interface AgentMapModalProps {
  open: boolean;
  token: string;
  onClose: () => void;
  onUpdated: (message: string) => void;
  onError: (message: string) => void;
}

export default function AgentMapModal({
  open,
  token,
  onClose,
  onUpdated,
  onError,
}: AgentMapModalProps) {
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [edits, setEdits] = useState<
    Record<number, { name: string; role: Role; active: boolean; pin: string }>
  >({});

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<Role>('Agent');
  const [newPin, setNewPin] = useState('');
  const [adding, setAdding] = useState(false);

  async function refreshAgents() {
    try {
      const res = await fetch('/api/agents', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.message || 'Failed to load AgentMap.');
        setLoading(false);
        return;
      }
      const list = (data.agents || []) as AgentRecord[];
      setAgents(list);
      const map: Record<number, { name: string; role: Role; active: boolean; pin: string }> = {};
      for (const a of list) {
        map[a.id] = { name: a.name, role: a.role, active: a.active, pin: '' };
      }
      setEdits(map);
    } catch {
      onError('Network error loading AgentMap.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/agents', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data.ok) {
          onError(data.message || 'Failed to load AgentMap.');
          setLoading(false);
          return;
        }
        const list = (data.agents || []) as AgentRecord[];
        setAgents(list);
        const map: Record<number, { name: string; role: Role; active: boolean; pin: string }> = {};
        for (const a of list) {
          map[a.id] = { name: a.name, role: a.role, active: a.active, pin: '' };
        }
        setEdits(map);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        onError('Network error loading AgentMap.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token]);

  if (!open) return null;

  async function handleSaveAgent(id: number) {
    const e = edits[id];
    if (!e) return;
    setSavingId(id);
    try {
      const res = await fetch(`/api/agents/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: e.name,
          role: e.role,
          active: e.active,
          pin: e.pin || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.message || 'Failed to update agent.');
        setSavingId(null);
        return;
      }
      setSavingId(null);
      onUpdated(`Updated ${e.name} in AgentMap.`);
      await refreshAgents();
    } catch {
      setSavingId(null);
      onError('Network error saving agent.');
    }
  }

  async function handleAddAgent(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: newEmail,
          name: newName,
          role: newRole,
          active: true,
          pin: newPin || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.message || 'Failed to add agent.');
        setAdding(false);
        return;
      }
      setAdding(false);
      setNewEmail('');
      setNewName('');
      setNewRole('Agent');
      setNewPin('');
      onUpdated('New agent added to AgentMap.');
      await refreshAgents();
    } catch {
      setAdding(false);
      onError('Network error adding agent.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#121c17]/50 backdrop-blur-sm overflow-y-auto flex items-start justify-center p-3 sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-4xl bg-white/95 backdrop-blur-xl border border-white/80 rounded-2xl shadow-2xl p-5 sm:p-7 my-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#17211c] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#177a52]" />
              <span>AgentMap Settings</span>
            </h2>
            <p className="text-xs text-[#5f6f66] mt-1">
              Edit agent display names, promote/demote Admin roles, toggle Active status, or set an optional login PIN.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5f6f66] hover:bg-black/5"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleAddAgent}
          className="mt-4 p-4 rounded-xl bg-emerald-50/50 border border-emerald-900/10 grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Email *</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="agent@gmail.com"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#172b22]/15 bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Agent Name *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Display name"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#172b22]/15 bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Role / PIN</label>
            <div className="flex gap-1.5">
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as Role)}
                className="w-1/2 px-2 py-2 text-xs rounded-lg border border-[#172b22]/15 bg-white"
              >
                <option value="Agent">Agent</option>
                <option value="Admin">Admin</option>
              </select>
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="PIN"
                className="w-1/2 px-2 py-2 text-xs rounded-lg border border-[#172b22]/15 bg-white"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={adding}
            className="py-2 px-3 rounded-lg bg-[#14532d] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {adding ? 'Adding…' : 'Add Agent'}
          </button>
        </form>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[#172b22]/10">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#5f6f66]">Loading AgentMap…</div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-emerald-950/5 text-[#5f6f66]">
                <tr>
                  <th className="p-2.5 text-left">Email</th>
                  <th className="p-2.5 text-left">Agent Name</th>
                  <th className="p-2.5 text-left">Role</th>
                  <th className="p-2.5 text-left">Active</th>
                  <th className="p-2.5 text-left">New PIN (Optional)</th>
                  <th className="p-2.5 text-right">Save</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => {
                  const ed = edits[a.id] || {
                    name: a.name,
                    role: a.role,
                    active: a.active,
                    pin: '',
                  };
                  return (
                    <tr key={a.id} className="border-t border-[#172b22]/5">
                      <td className="p-2.5 font-mono-tabular text-[#5f6f66]">{a.email}</td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={ed.name}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [a.id]: { ...ed, name: e.target.value },
                            }))
                          }
                          className="w-full min-w-[120px] px-2.5 py-1.5 rounded-lg border border-[#172b22]/15 bg-white text-xs font-medium"
                        />
                      </td>
                      <td className="p-2.5">
                        <select
                          value={ed.role}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [a.id]: { ...ed, role: e.target.value as Role },
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#172b22]/15 bg-white text-xs"
                        >
                          <option value="Agent">Agent</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td className="p-2.5">
                        <select
                          value={ed.active ? 'yes' : 'no'}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [a.id]: { ...ed, active: e.target.value === 'yes' },
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-[#172b22]/15 bg-white text-xs"
                        >
                          <option value="yes">Yes</option>
                          <option value="no">No</option>
                        </select>
                      </td>
                      <td className="p-2.5">
                        <input
                          type="password"
                          value={ed.pin}
                          onChange={(e) =>
                            setEdits((prev) => ({
                              ...prev,
                              [a.id]: { ...ed, pin: e.target.value },
                            }))
                          }
                          placeholder={a.hasPin ? '•••• (keep/replace)' : 'Set PIN'}
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-[#172b22]/15 bg-white text-xs"
                        />
                      </td>
                      <td className="p-2.5 text-right">
                        <button
                          type="button"
                          disabled={savingId === a.id}
                          onClick={() => handleSaveAgent(a.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingId === a.id ? 'Saving' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </motion.div>
    </div>
  );
}
