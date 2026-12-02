'use client';
import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { buzz } from '@/lib/haptics';
import { shareResult, type SharePayload } from '@/lib/share';

interface Props extends Omit<ButtonProps, 'onClick' | 'children'> {
  match: SharePayload;
  label?: string;
}

/** One tap: share the public result link of a match (no sign in needed to open it). */
export function ShareButton({ match, label = 'Share result', ...rest }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      {...rest}
      loading={busy}
      onClick={async () => {
        setBusy(true);
        buzz('tap');
        await shareResult(match);
        setBusy(false);
      }}
    >
      <Share2 /> {label}
    </Button>
  );
}
