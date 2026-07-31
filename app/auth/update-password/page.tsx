'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { updatePassword } from '@/lib/auth';

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    setSaving(true); setError('');
    try { await updatePassword(password); router.replace('/dashboard'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Password update failed.'); }
    finally { setSaving(false); }
  };
  return (
    <main className="gradient-bg flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-950/70 p-8">
        <h1 className="text-2xl font-semibold text-white">Choose a new password</h1>
        <p className="mt-2 text-sm text-slate-400">Use at least eight characters.</p>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-6 w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white" required />
        {error && <p className="mt-3 text-sm text-rose-300">{error}</p>}
        <button disabled={saving} className="mt-6 w-full rounded-full bg-cyan-400 px-5 py-3 font-semibold text-slate-950 disabled:opacity-60">
          {saving ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </main>
  );
}
