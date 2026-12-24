import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, LogOut, Mail, UserCheck } from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase';
import type { PushRegistrationStatus } from '../services/pushNotifications';
import { APP_IDENTITY, type AppUser } from '../types/app';

interface AuthScreenProps {
  user: AppUser | null;
  pushStatus: PushRegistrationStatus | null;
  onLocalPreviewSignIn: (email: string) => void;
  onLocalPreviewSignOut: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  user,
  pushStatus,
  onLocalPreviewSignIn,
  onLocalPreviewSignOut,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setErrorMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      onLocalPreviewSignIn(trimmedEmail);
      setEmail('');
      setPassword('');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      const message =
        err instanceof Error ? err.message.replace('Firebase: ', '') : 'Authentication failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);

    if (!isFirebaseConfigured || !auth || !googleProvider) {
      onLocalPreviewSignIn('bhaskar.player@gmail.com');
      return;
    }

    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        // Native Android/iOS WebView Google Sign-In via @capacitor-firebase/authentication
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;
        if (!idToken) {
          throw new Error('Google Sign-In did not return an ID token.');
        }
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } else {
        // Standard web browser fallback
        await signInWithPopup(auth, googleProvider);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message.replace('Firebase: ', '') : 'Google Sign-In failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    if (user?.isLocalPreview || !auth) {
      onLocalPreviewSignOut();
      return;
    }

    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signOut();
      }
      await signOut(auth);
    } catch (err) {
      const message =
        err instanceof Error ? err.message.replace('Firebase: ', '') : 'Could not sign out.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    const initials = (user.displayName || user.email || 'P').slice(0, 2).toUpperCase();
    const pushLabel =
      pushStatus === 'registered'
        ? 'FCM token synced'
        : pushStatus === 'permission-denied'
          ? 'Notification permission denied'
          : pushStatus === 'error'
            ? 'FCM registration error'
            : 'Native Android only';

    return (
      <div className="w-full max-w-xl mx-auto flex flex-col gap-5">
        <div className="rounded-2xl bg-[#131922] border border-slate-800 p-6 flex flex-col gap-5">
          <div className="flex items-center gap-4">
            {user.photoURL && !avatarFailed ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User avatar'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-12 h-12 rounded-2xl object-cover border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-display font-semibold text-sm shrink-0">
                {user.isLocalPreview ? <UserCheck className="w-6 h-6" /> : initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-semibold text-white truncate">
                {user.displayName || user.email || 'Signed In Player'}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {user.email || 'No email'} ·{' '}
                {user.isLocalPreview ? 'Local preview session' : 'Firebase authenticated'}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 flex flex-col gap-2 text-xs text-slate-400">
            <div className="flex items-center justify-between py-1">
              <span>User ID</span>
              <span className="font-mono text-slate-300 truncate max-w-[200px]">{user.uid}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span>Push Notifications</span>
              <span className="text-slate-300">{pushLabel}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span>Android Package</span>
              <span className="font-mono text-slate-300">{APP_IDENTITY.packageId}</span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loading}
            className="min-h-[48px] w-full rounded-xl bg-[#1C2533] hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            {loading ? 'Logging out...' : 'Log Out'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col gap-5">
      <div className="rounded-2xl bg-[#131922] border border-slate-800 p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            {mode === 'signin' ? 'Sign in to Viper' : 'Create an Account'}
          </h2>
          <p className="text-sm text-slate-400">
            {isFirebaseConfigured
              ? 'Email/Password and Google Sign-In powered by Firebase Auth.'
              : 'Preview mode active until VITE_FIREBASE_* keys are set in .env.'}
          </p>
        </div>

        {/* Mode Segmented Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0F14] border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'signin'
                ? 'bg-[#1C2533] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
            }}
            className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'signup'
                ? 'bg-[#1C2533] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-email" className="text-xs font-medium text-slate-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#0B0F14] border border-slate-800 focus:border-emerald-500 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="auth-password" className="text-xs font-medium text-slate-300">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[46px] pl-10 pr-12 rounded-xl bg-[#0B0F14] border border-slate-800 focus:border-emerald-500 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="min-h-[44px] min-w-[44px] absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-400 hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In with Email'
                : 'Create Account'}
          </button>
        </form>

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-800" />
          <span className="text-xs text-slate-500">or</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="min-h-[48px] w-full rounded-xl bg-[#1C2533] hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          Continue with Google
        </button>
      </div>

      {!isFirebaseConfigured && (
        <div className="rounded-2xl bg-[#131922] border border-slate-800 p-4 text-xs text-slate-400 leading-relaxed">
          <p className="font-medium text-slate-200 mb-1">Firebase Setup Checklist</p>
          <p>
            Register Android package{' '}
            <span className="font-mono text-emerald-400">{APP_IDENTITY.packageId}</span> in
            Firebase Console, enable Email/Password and Google providers, and add your{' '}
            <span className="font-mono text-slate-300">VITE_FIREBASE_*</span> values to{' '}
            <span className="font-mono text-slate-300">.env</span>.
          </p>
        </div>
      )}
    </div>
  );
};
