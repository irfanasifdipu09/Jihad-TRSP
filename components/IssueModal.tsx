'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Lock, Paperclip, PhoneOff, Plus, Trash2, Upload, X } from 'lucide-react';
import { NOTIFY_CALL_STATUSES, dhakaToday, mediaLinks } from '@/lib/constants';
import { compressImageToDataUrl } from '@/lib/media';
import type { IssueRecord, SessionUser, TrackerOptions } from '@/lib/types';

interface IssueModalProps {
  open: boolean;
  editing: IssueRecord | null;
  user: SessionUser;
  options: TrackerOptions;
  token: string;
  blobConfigured: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

export default function IssueModal({
  open,
  editing,
  user,
  options,
  token,
  blobConfigured,
  onClose,
  onSaved,
  onError,
}: IssueModalProps) {
  const [date, setDate] = useState(editing?.date || dhakaToday());
  const [orderId, setOrderId] = useState(editing?.orderId || '');
  const [contact, setContact] = useState(editing?.contact || '');
  const [issueType, setIssueType] = useState(editing?.issueType || options.issueType[0] || '');
  const [purchase, setPurchase] = useState(editing?.purchase || options.purchase[0] || '');
  const [source, setSource] = useState(editing?.source || options.source[0] || '');
  const [bookName, setBookName] = useState(editing?.bookName || '');
  const [comments, setComments] = useState(editing?.comments || '');
  const [action, setAction] = useState(editing?.action || options.action[0] || '');
  const [validity, setValidity] = useState(editing?.validity || options.validity[0] || '');
  const [callStatus, setCallStatus] = useState(editing ? editing.callStatus || '' : 'Answerd');
  const [issueStatus, setIssueStatus] = useState(editing?.issueStatus || 'Pending');
  const [remark, setRemark] = useState(editing?.remark || '');
  const [mediaList, setMediaList] = useState<string[]>(() =>
    editing ? mediaLinks(editing) : []
  );
  const [pasteUrl, setPasteUrl] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const canChangeStatus = user.isAdmin;
  const showCallNote = NOTIFY_CALL_STATUSES.includes(callStatus);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || !files.length) return;

    const remainingSlots = 5 - mediaList.length;
    if (remainingSlots <= 0) {
      onError('সর্বোচ্চ ৫টা মিডিয়া ফাইল যোগ করা যাবে।');
      e.target.value = '';
      return;
    }

    setUploadingMedia(true);
    const added: string[] = [];

    try {
      const slice = Array.from(files).slice(0, remainingSlots);
      for (const file of slice) {
        if (file.size > 15 * 1024 * 1024) {
          onError(`"${file.name}" is over 15 MB — skipped.`);
          continue;
        }

        if (blobConfigured) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('orderId', orderId || 'issue');
          const res = await fetch('/api/upload', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: fd,
          });
          const data = await res.json();
          if (data.ok && data.url) {
            added.push(data.url);
            continue;
          }
        }

        if (file.type.startsWith('image/')) {
          const compressed = await compressImageToDataUrl(file);
          added.push(compressed);
        } else {
          onError(
            `Video "${file.name}" requires BLOB_READ_WRITE_TOKEN or paste a video URL below.`
          );
        }
      }

      if (added.length) {
        setMediaList((prev) => [...prev, ...added].slice(0, 5));
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Media processing failed.');
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  }

  function handleAddPastedUrl() {
    const u = pasteUrl.trim();
    if (!u) return;
    if (!u.startsWith('https://') && !u.startsWith('http://')) {
      onError('Please enter a valid http:// or https:// media URL.');
      return;
    }
    if (mediaList.length >= 5) {
      onError('সর্বোচ্চ ৫টা মিডিয়া ফাইল যোগ করা যাবে।');
      return;
    }
    setMediaList((prev) => [...prev, u]);
    setPasteUrl('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        date,
        orderId,
        contact,
        issueType,
        purchase,
        bookName,
        comments,
        source,
        action,
        validity,
        callStatus,
        issueStatus,
        remark,
        media: mediaList.join('\n'),
      };

      const url = editing ? `/api/issues/${editing.id}` : '/api/issues';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onError(data.message || 'Save failed.');
        setSaving(false);
        return;
      }
      setSaving(false);
      onSaved(data.message);
    } catch {
      setSaving(false);
      onError('Network error while saving issue.');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#121c17]/50 backdrop-blur-sm overflow-y-auto flex items-start justify-center p-3 sm:p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-3xl bg-white/95 backdrop-blur-xl border border-white/80 rounded-2xl shadow-2xl p-5 sm:p-7 my-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-[#17211c]">
              {editing ? `Issue — ${editing.orderId}` : 'New Issue'}
            </h2>
            <p className="text-xs text-[#5f6f66] mt-1">
              {editing ? (
                <>
                  Created by {editing.createdBy || editing.agent || '—'} · Last Updated:{' '}
                  <b className="text-[#17211c]">{editing.lastUpdatedAt || '—'}</b> by{' '}
                  {editing.lastUpdatedBy || '—'}
                  {editing.solvedAt
                    ? ` · Solved by ${editing.solvedBy} at ${editing.solvedAt}`
                    : ''}
                </>
              ) : (
                `Agent নাম আপনার লগইন ইমেইল থেকে অটো বসবে: ${user.name} (${user.email})`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5f6f66] hover:bg-black/5 hover:text-[#17211c]"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Order ID / Name * (one ID = one issue only)
              </label>
              <input
                type="text"
                required
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="e.g. TRSP261204W8FZM"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75] font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Customer Contact *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75] font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Issue Type *
              </label>
              <select
                required
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                {options.issueType.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Purchase *</label>
              <select
                required
                value={purchase}
                onChange={(e) => setPurchase(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                {options.purchase.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Source *</label>
              <select
                required
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                {options.source.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Problem Book Name *
              </label>
              <input
                type="text"
                required
                value={bookName}
                onChange={(e) => setBookName(e.target.value)}
                placeholder="Book name in English or বাংলা"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Comments</label>
              <textarea
                rows={2}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="বিস্তারিত বিবরণ লিখুন (বাংলা / English)..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Action *</label>
              <select
                required
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                {options.action.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Agent (auto from your email)
              </label>
              <input
                type="text"
                disabled
                value={editing ? editing.agent : user.name}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/10 bg-[#172b22]/5 text-[#5f6f66]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Validity *</label>
              <select
                required
                value={validity}
                onChange={(e) => setValidity(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                {options.validity.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Call Status</label>
              <select
                value={callStatus}
                onChange={(e) => setCallStatus(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              >
                <option value="">—</option>
                {options.callStatus.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {showCallNote && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                  <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Not Pick / Switch Off হলে Customer Not Pick তালিকায় ফলো-আপ যাবে।</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Issue Status</label>
              <select
                value={issueStatus}
                disabled={!canChangeStatus}
                onChange={(e) => setIssueStatus(e.target.value)}
                className={`w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 ${
                  canChangeStatus
                    ? 'bg-white focus:outline-none focus:border-[#1d9e75]'
                    : 'bg-[#172b22]/5 text-[#5f6f66]'
                }`}
              >
                {options.issueStatus.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {!canChangeStatus && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>স্ট্যাটাস শুধুমাত্র অ্যাডমিন পরিবর্তন করতে পারবেন।</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">Remark</label>
              <input
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="অতিরিক্ত মন্তব্য..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5f6f66] mb-1">
                Media (max 5 · {blobConfigured ? 'Vercel Blob upload enabled' : 'Paste image/video URL or upload compressed photo'})
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#172b22]/15 bg-white hover:bg-emerald-50/50 text-xs font-semibold text-[#17211c] cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingMedia ? 'Processing…' : 'Upload Photo / Video'}</span>
                  <input
                    type="file"
                    accept={blobConfigured ? 'image/*,video/*' : 'image/*'}
                    multiple
                    disabled={uploadingMedia || mediaList.length >= 5}
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>

                <div className="flex flex-1 gap-2">
                  <input
                    type="url"
                    value={pasteUrl}
                    onChange={(e) => setPasteUrl(e.target.value)}
                    placeholder="Or paste image / video URL (https://...)"
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75]"
                  />
                  <button
                    type="button"
                    onClick={handleAddPastedUrl}
                    className="px-3 py-2 rounded-xl border border-[#172b22]/15 bg-white hover:bg-emerald-50/50 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add URL
                  </button>
                </div>
              </div>

              {mediaList.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {mediaList.map((url, idx) => (
                    <div
                      key={`${idx}-${url.slice(0, 24)}`}
                      className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#172b22]/10 bg-emerald-50/40 text-xs"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-[#177a52]" />
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#2563eb] hover:underline font-medium"
                      >
                        File {idx + 1}
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setMediaList((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#5f6f66] hover:text-red-600"
                        aria-label={`Remove media ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-[#172b22]/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#172b22]/15 bg-white text-sm font-medium text-[#17211c] hover:bg-black/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingMedia}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-sm font-semibold shadow-md hover:brightness-105 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Issue'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
