'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Loader2, Lock, Eye, EyeOff } from 'lucide-react';

export default function AdminLogin({ settings, onSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const storeName = settings?.storeName || 'ZIVACART';
  const logoSrc = settings?.logoUrl || '/logo.png';

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Login failed. Please check your ID and password.'
        );
      }

      onSuccess?.();
    } catch (err) {
      setError(err.message || 'Unable to log in right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-md mx-auto bg-white border border-[#E0E0E0] rounded-lg p-6 shadow-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative w-16 h-16 rounded-full border border-[#E0E0E0] p-0.5 mb-3 overflow-hidden bg-white">
            <Image
              src={logoSrc}
              alt={storeName}
              fill
              sizes="64px"
              className="object-cover rounded-full"
            />
          </div>
          <h1 className="text-lg font-bold text-[#212121]">{storeName}</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Shop Owner Login · Stay signed in for 30 days
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-sm font-semibold text-[#212121] mb-1.5"
            >
              Admin ID
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your admin ID"
              className="w-full min-h-[48px] px-3.5 rounded border border-[#E0E0E0] text-base text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-sm font-semibold text-[#212121] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-[48px] pl-3.5 pr-12 rounded border border-[#E0E0E0] text-base text-[#212121] focus:outline-none focus:border-[#880E4F] focus:ring-1 focus:ring-[#880E4F]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-gray-500"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{ backgroundColor: 'var(--brand-primary, #880E4F)' }}
            className="w-full min-h-[50px] rounded hover:opacity-95 disabled:opacity-70 text-white text-base font-bold flex items-center justify-center gap-2 transition-opacity"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                Login to Shop Panel
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[#E0E0E0] text-center">
          <Link
            href="/"
            style={{ color: 'var(--brand-primary, #880E4F)' }}
            className="text-xs font-medium hover:underline"
          >
            ← Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
