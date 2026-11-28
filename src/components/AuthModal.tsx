import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { X } from 'lucide-react';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { auth, googleAuthProvider } from '../lib/firebase';

export function AuthModal() {
  const { isAuthOpen, setIsAuthOpen, refreshBootstrap, showToast } = useStore();
  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isAuthOpen) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await refreshBootstrap();
      setIsAuthOpen(false);
      showToast('Signed in to Mimlaposh Collection.', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        showToast('Password reset link sent to your email.', 'success');
        setMode('signin');
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        await refreshBootstrap();
        setIsAuthOpen(false);
        showToast('Welcome to Mimlaposh Collection.', 'success');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        await refreshBootstrap();
        setIsAuthOpen(false);
        showToast('Signed in successfully.', 'success');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password login is not enabled in Firebase Console yet. Please use "Continue with Google" below, or enable Email/Password provider in Firebase Authentication.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Authentication"
    >
      <div className="relative w-full max-w-md bg-[#FFFFFF] border border-[#E5E0D8] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={() => setIsAuthOpen(false)}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center text-[#6E675F] hover:text-[#111111]"
        >
          <X className="w-5 h-5" />
        </button>

        <span className="text-[11px] uppercase tracking-[0.2em] text-[#9A7835] font-semibold">
          Mimlaposh Client Portal
        </span>
        <h2 className="mt-1 font-display text-3xl font-semibold text-[#111111]">
          {mode === 'register'
            ? 'Create Account'
            : mode === 'reset'
            ? 'Reset Password'
            : 'Welcome Back'}
        </h2>
        <p className="mt-1.5 text-sm text-[#6E675F]">
          Access your saved delivery addresses, wishlist, and real-time order history.
        </p>

        {errorMsg && (
          <div className="mt-4 p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="mt-6 w-full py-3 px-4 bg-[#111111] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#2B2B2B] transition-colors flex items-center justify-center gap-3 disabled:opacity-50"
        >
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#8A8278]">
          <div className="h-px flex-1 bg-[#E5E0D8]" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-[#E5E0D8]" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Adaeze Okonkwo"
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm focus:border-[#C5A059] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#524E49] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm focus:border-[#C5A059] focus:outline-none"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium text-[#524E49] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-[#D4CEC4] text-sm focus:border-[#C5A059] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 border border-[#111111] text-[#111111] text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#FAF9F6] transition-colors disabled:opacity-50"
          >
            {busy
              ? 'Processing...'
              : mode === 'register'
              ? 'Register Account'
              : mode === 'reset'
              ? 'Send Reset Link'
              : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[#6E675F]">
          {mode === 'signin' ? (
            <>
              <button type="button" onClick={() => setMode('register')} className="hover:text-[#111111] underline">
                Create account
              </button>
              <button type="button" onClick={() => setMode('reset')} className="hover:text-[#111111] underline">
                Forgot password?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('signin')} className="hover:text-[#111111] underline">
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
