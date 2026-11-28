'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth, authMessage } from '@/context/auth-context';
import { Brand } from '@/components/brand';
import { CricketBall } from '@/components/cricket-ball';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="!size-5" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9a6.1 6.1 0 1 1 0-12.2c1.9 0 3.2.8 3.9 1.5l2.7-2.6A9.8 9.8 0 0 0 12 2a10 10 0 1 0 0 20c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-2H12z" />
    </svg>
  );
}

function LoginForm() {
  const { user, loading, signInGoogle, signInEmail, signUpEmail, resetPassword } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || '/';
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace(next.startsWith('/') ? next : '/');
  }, [loading, user, router, next]);

  const run = async (kind: 'google' | 'email', fn: () => Promise<void>) => {
    setBusy(kind);
    try { await fn(); } catch (e) {
      const m = authMessage(e);
      if (m) toast.error(m);
    } finally { setBusy(null); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run('email', () => (mode === 'in' ? signInEmail(email, password) : signUpEmail(name, email, password)));
  };

  const forgot = async () => {
    if (!email.trim()) return toast.error('Enter your email first, then tap Forgot password.');
    try {
      await resetPassword(email);
      toast.success('Password reset email sent. Check your inbox.');
    } catch (e) {
      const m = authMessage(e);
      if (m) toast.error(m);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-safe pt-safe">
      <div className="flex items-center justify-between py-3">
        <Brand />
        <ThemeToggle />
      </div>

      <section className="relative mt-4 overflow-hidden rounded-2xl bg-plate p-6 text-plate-foreground ring-1 ring-gold/25">
        <CricketBall size={150} color="hsl(var(--noball))" className="absolute -right-10 -top-8 opacity-90" />
        <h1 className="num relative max-w-[10ch] text-5xl font-bold uppercase leading-[0.95]">Score every ball.</h1>
        <p className="relative mt-3 max-w-[24ch] text-sm text-white/75">
          Umpire scoring on your phone. Anyone with the link watches live.
        </p>
      </section>

      <div className="mt-6 space-y-5">
        <Button variant="outline" size="lg" className="w-full" loading={busy === 'google'} disabled={busy !== null} onClick={() => void run('google', signInGoogle)}>
          <GoogleMark /> Continue with Google
        </Button>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or use email <span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'up' && (
            <div>
              <Label htmlFor="name">Your name</Label>
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rafi Ahmed" />
            </div>
          )}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" size="lg" className="w-full" loading={busy === 'email'} disabled={busy !== null}>
            {mode === 'in' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <div className="flex items-center justify-between text-sm">
          <button type="button" className="font-semibold text-primary" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'Create an account' : 'I already have an account'}
          </button>
          {mode === 'in' && (
            <button type="button" className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => void forgot()}>
              Forgot password
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
