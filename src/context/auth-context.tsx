'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut, updateProfile, type User,
} from 'firebase/auth';
import { firebaseAuth } from '@/lib/firebase';
import { api } from '@/lib/api';

interface AuthValue {
  user: User | null;
  loading: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Email or password is wrong.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-not-found': 'No account with this email. Create one instead.',
  'auth/wrong-password': 'Email or password is wrong.',
  'auth/email-already-in-use': 'This email already has an account. Sign in instead.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'The sign-in window was blocked. Allow pop-ups and try again.',
};

/** Turns a Firebase error into a sentence a scorer understands. Returns null when the user just closed the popup. */
export function authMessage(e: unknown): string | null {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  return MESSAGES[code] ?? (e instanceof Error ? e.message : 'Could not sign in. Please try again.');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const synced = useRef<string | null>(null);

  const sync = useCallback(async (u: User) => {
    if (synced.current === u.uid) return;
    try {
      await api.syncUser();
      synced.current = u.uid;
    } catch { /* the next sign-in or app start tries again */ }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth(), (u) => {
      setUser(u);
      setLoading(false);
      if (u) void sync(u);
      else synced.current = null;
    });
  }, [sync]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      loading,
      signInGoogle: async () => {
        const cred = await signInWithPopup(firebaseAuth(), new GoogleAuthProvider());
        await sync(cred.user);
      },
      signInEmail: async (email, password) => {
        const cred = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
        await sync(cred.user);
      },
      signUpEmail: async (name, email, password) => {
        const cred = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
          await cred.user.getIdToken(true);
        }
        await sync(cred.user);
      },
      resetPassword: (email) => sendPasswordResetEmail(firebaseAuth(), email.trim()),
      signOut: () => fbSignOut(firebaseAuth()),
    }),
    [user, loading, sync],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
