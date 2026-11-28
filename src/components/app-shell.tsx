'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { History, LogOut, Play } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { Brand } from './brand';
import { Skeleton } from './ui/skeleton';
import { ThemeToggle } from './theme-toggle';
import { Button } from './ui/button';

export function Splash() {
  return (
    <div className="mx-auto max-w-lg space-y-4 p-4 pt-10">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

/** Sends signed-out visitors to the login page and keeps the page empty until Firebase answers. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);
  if (loading || !user) return <Splash />;
  return <>{children}</>;
}

const NAV = [
  { href: '/', label: 'Play', icon: Play },
  { href: '/history', label: 'History', icon: History },
];

/** Signed-in page frame: top bar, centred phone-width column, bottom tabs. */
export function AppShell({ children, wide = false, hideNav = false }: { children: React.ReactNode; wide?: boolean; hideNav?: boolean }) {
  const pathname = usePathname();
  const { signOut, user } = useAuth();
  return (
    <RequireAuth>
      <div className="min-h-dvh">
        <header className="sticky top-0 z-30 border-b bg-background/85 pt-safe backdrop-blur">
          <div className={cn('mx-auto flex h-14 items-center justify-between px-4', wide ? 'max-w-2xl' : 'max-w-lg')}>
            <Link href="/" aria-label="Score Board home"><Brand compact /></Link>
            <div className="flex items-center">
              <ThemeToggle />
              <Button variant="ghost" size="icon" aria-label={`Sign out ${user?.email ?? ''}`} onClick={() => void signOut()}>
                <LogOut className="!size-5" />
              </Button>
            </div>
          </div>
        </header>
        <main className={cn('mx-auto w-full px-4 pt-5', hideNav ? 'pb-6' : 'pb-28', wide ? 'max-w-2xl' : 'max-w-lg')}>{children}</main>
        {!hideNav && (<nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur" aria-label="Main">
          <div className="mx-auto flex max-w-lg pb-safe pt-1.5">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn('flex flex-1 flex-col items-center gap-0.5 py-1.5 text-xs font-semibold', active ? 'text-primary' : 'text-muted-foreground')}
                >
                  <Icon className="size-5" />
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>)}
      </div>
    </RequireAuth>
  );
}
