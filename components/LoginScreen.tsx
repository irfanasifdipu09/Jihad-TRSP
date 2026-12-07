'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen, KeyRound, Mail, ShieldCheck, User, ArrowRight, Info } from 'lucide-react';
import type { SessionUser } from '@/lib/types';

interface LoginScreenProps {
  previewMode: boolean;
  adminClaimAvailable: boolean;
  onAuthenticated: (token: string, user: SessionUser, previewMode: boolean) => void;
}

export default function LoginScreen({
  previewMode,
  adminClaimAvailable,
  onAuthenticated,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'claim-admin'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsPasscode, setNeedsPasscode] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'claim-admin' ? '/api/auth/claim-admin' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, passcode }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.requiresPasscode) setNeedsPasscode(true);
        setError(data.message || 'Sign in failed.');
        setLoading(false);
        return;
      }
      onAuthenticated(data.token, data.user, Boolean(data.previewMode));
    } catch {
      setError('Network error while signing in.');
      setLoading(false);
    }
  }

  function fillDemoAgent() {
    setMode('login');
    setName('Irfanasifdipu');
    setEmail('irfanasifdipu0@gmail.com');
    setPasscode('');
    setError('');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md bg-white/85 backdrop-blur-xl border border-white/80 rounded-2xl shadow-xl p-6 sm:p-8"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#14532d] to-[#1d9e75] text-white flex items-center justify-center shadow-md ring-4 ring-emerald-50 mb-3">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#14532d]">
            TRSP <span className="text-[#17211c] font-bold">Issue Tracker</span>
          </h1>
          <p className="text-sm text-[#5f6f66] mt-1">
            Packaging &amp; Book Issue Management Portal
          </p>
        </div>

        {previewMode && (
          <div className="mb-4 rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <span className="font-semibold">Preview Mode (No DB connected yet):</span> Using seeded demo records. Any email auto-registers as an Agent.
            </div>
          </div>
        )}

        {adminClaimAvailable && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-emerald-950/5 rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-[#14532d] shadow-sm'
                  : 'text-[#5f6f66] hover:text-[#17211c]'
              }`}
            >
              Agent Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('claim-admin');
                setError('');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'claim-admin'
                  ? 'bg-white text-[#14532d] shadow-sm'
                  : 'text-[#5f6f66] hover:text-[#17211c]'
              }`}
            >
              First-Run Admin Setup
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1.5">
              {mode === 'claim-admin' ? 'Admin Name' : 'Your Name (Optional for existing agents)'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#5f6f66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'claim-admin' ? 'e.g. Jihad' : 'e.g. Irfanasifdipu'}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75] focus:ring-2 focus:ring-[#1d9e75]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1.5">
              Email Address *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5f6f66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75] focus:ring-2 focus:ring-[#1d9e75]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5f6f66] mb-1.5">
              {mode === 'claim-admin'
                ? 'Set Admin Passcode (min 4 chars) *'
                : needsPasscode
                  ? 'Admin Passcode / PIN *'
                  : 'Admin Passcode / PIN (leave blank for Agent sign-in)'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#5f6f66] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required={mode === 'claim-admin' || needsPasscode}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={
                  mode === 'claim-admin'
                    ? 'Choose a secure Admin passcode'
                    : 'Enter Admin Passcode for Admin access'
                }
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-[#172b22]/15 bg-white focus:outline-none focus:border-[#1d9e75] focus:ring-2 focus:ring-[#1d9e75]/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#14532d] to-[#1d9e75] text-white text-sm font-semibold shadow-md hover:brightness-105 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {mode === 'claim-admin' ? (
              <>
                <ShieldCheck className="w-4 h-4" />
                {loading ? 'Setting up Admin…' : 'Claim Admin & Enter'}
              </>
            ) : (
              <>
                <span>{loading ? 'Signing in…' : 'Sign In to Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#172b22]/10 text-xs text-[#5f6f66] space-y-2">
          <p className="leading-relaxed">
            নতুন ইমেইল দিয়ে সাইন-ইন করলে স্বয়ংক্রিয়ভাবে <b>Agent</b> হিসেবে যোগ হবেন। Issue Status পরিবর্তন ও Excel Import করার জন্য Admin রোল প্রয়োজন।
          </p>
          {previewMode && (
            <button
              type="button"
              onClick={fillDemoAgent}
              className="text-xs font-semibold text-[#177a52] hover:underline"
            >
              Quick-fill Demo Agent (irfanasifdipu0@gmail.com)
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
