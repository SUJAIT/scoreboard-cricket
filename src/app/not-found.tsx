import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="num text-6xl font-bold text-gold">404</div>
      <p className="text-muted-foreground">This page does not exist. Check the link or go back to the app.</p>
      <Button asChild><Link href="/">Back to Score Board</Link></Button>
    </div>
  );
}
