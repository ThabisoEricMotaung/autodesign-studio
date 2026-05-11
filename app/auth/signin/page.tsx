'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Demo mode: accept any email/password
    if (email && password) {
      setIsLoggedIn(true);
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('userEmail', email);
      router.push('/dashboard');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden gradient-bg flex items-center justify-center px-4 py-12">
      <div className="pointer-events-none absolute left-8 top-10 h-56 w-56 rounded-full bg-cyan-400/15 blur-3xl" />
      <div className="pointer-events-none absolute right-8 bottom-10 h-72 w-72 rounded-full bg-violet-500/15 blur-3xl" />

      <div className="relative w-full max-w-md rounded-[2rem] border border-white/10 bg-slate-950/60 p-10 shadow-[0_40px_120px_rgba(15,23,42,0.35)] backdrop-blur-3xl">
        <div className="mb-8 text-center">
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-300/80">Welcome back</p>
          <h1 className="mt-4 text-3xl font-semibold text-white">Sign in to AutoDesign Studio</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">
            Demo login – use any credentials to continue.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-3xl border border-white/15 bg-white/10 px-4 py-3 text-white placeholder:text-slate-400 outline-none transition focus:border-cyan-300/50 focus:ring-2 focus:ring-cyan-300/20"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-5 py-3 text-base font-semibold text-white shadow-[0_22px_60px_rgba(56,189,248,0.22)] transition hover:scale-[1.01]"
          >
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}