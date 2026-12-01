'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { NameWarning } from './name-warning';
 

interface Props {
  title: string;
  label: string;
  hint?: string;
  placeholder?: string;
  /** tap to fill: players already named in this match */
  suggestions?: string[];
  busy: boolean;
  submitLabel?: string;
  /** small inline version (add a partner while play continues) */
  compact?: boolean;
  onSubmit: (name: string) => Promise<unknown> | void;
  /** when given, an empty name shows the warning popup and Skip calls this (auto Player N) */
  onSkip?: () => Promise<unknown> | void;
}

/** The umpire types the name of the next batsman or bowler. Nothing is entered before it is needed. */
export function NameStep({ title, label, hint, placeholder = 'Type a name', suggestions = [], busy, submitLabel = 'Done', compact = false, onSubmit, onSkip }: Props) {
  const [name, setName] = useState('');
  const [warn, setWarn] = useState(false);
  const ok = name.trim().length > 0;
  const canGo = ok || !!onSkip;
  const go = async () => {
    if (ok) { await onSubmit(name); setName(''); }
    else if (onSkip) setWarn(true);
  };
  const warning = onSkip ? (
    <NameWarning open={warn} onOpenChange={setWarn} missing={[label]} onSkip={async () => { setWarn(false); await onSkip(); }} />
  ) : null;

  const chips = suggestions.length > 0 && (
    <div className="mt-2 flex flex-wrap gap-2">
      {suggestions.slice(0, 8).map((s) => (
        <button key={s} type="button" onClick={() => setName(s)} className={cn('rounded-full border px-3 py-1.5 text-sm font-medium', name === s ? 'border-primary bg-primary/15 text-primary' : 'bg-background text-muted-foreground hover:bg-accent')}>
          {s}
        </button>
      ))}
    </div>
  );

  if (compact) {
    return (
      <Card className="p-3">
        <Label htmlFor="partner" className="!mb-1">{title}</Label>
        <div className="flex gap-2">
          <Input id="partner" value={name} maxLength={60} placeholder={placeholder} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void go(); }} />
          <Button disabled={!canGo} loading={busy} onClick={() => void go()}>{submitLabel}</Button>
        </div>
        {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
        {warning}
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-4">
        <Label htmlFor="name-step">{label}</Label>
        <Input id="name-step" autoComplete="off" value={name} maxLength={60} placeholder={placeholder} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void go(); }} />
        {chips}
      </div>
      <Button size="lg" className="mt-4 w-full" disabled={!canGo} loading={busy} onClick={() => void go()}>{submitLabel}</Button>
      {warning}
    </Card>
  );
}
