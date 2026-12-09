'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/context/auth-context';
import { SwRegister } from './sw-register';
 

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="top-center" theme={resolvedTheme === 'light' ? 'light' : 'dark'} richColors closeButton toastOptions={{ duration: 3500 }} />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <AuthProvider>
        {children}
        <ThemedToaster />
        <SwRegister />
      </AuthProvider>
    </ThemeProvider>
  );
}
