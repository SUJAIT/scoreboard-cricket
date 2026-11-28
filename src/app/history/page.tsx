'use client';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { MatchCard } from '@/components/match/match-card';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { relativeDayLabel, when } from '@/lib/format';
import type { ListMeta, MatchSummary } from '@/lib/types';

type Filter = 'all' | 'active' | 'completed';

export default function HistoryPage() {
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<MatchSummary[] | null>(null);
  const [meta, setMeta] = useState<ListMeta | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<MatchSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async (f: Filter, page: number) => {
    try {
      const r = await api.listMatches({ status: f === 'all' ? undefined : f, page, limit: 20 });
      setMeta(r.meta);
      setItems((prev) => (page === 1 || !prev ? r.items : [...prev, ...r.items]));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load history.');
      setItems((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    setItems(null);
    void load(filter, 1);
  }, [filter, load]);

  const more = async () => {
    if (!meta) return;
    setLoadingMore(true);
    await load(filter, meta.page + 1);
    setLoadingMore(false);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteMatch(toDelete.id);
      setItems((prev) => prev?.filter((m) => m.id !== toDelete.id) ?? prev);
      toast.success('Match deleted');
      setToDelete(null);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not delete the match.');
    } finally { setDeleting(false); }
  };

  // group by game day
  const groups: { key: string; label: string; list: MatchSummary[] }[] = [];
  for (const m of items ?? []) {
    const key = when(m.createdAt).key;
    const g = groups.find((x) => x.key === key);
    if (g) g.list.push(m);
    else groups.push({ key, label: relativeDayLabel(m.createdAt), list: [m] });
  }

  return (
    <AppShell>
      <h1 className="num text-4xl font-bold uppercase">Match history</h1>
      <p className="mt-1 text-sm text-muted-foreground">Every match is saved automatically with its day, date and time.</p>

      <Segmented<Filter>
        className="mt-4"
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'In progress' }, { value: 'completed', label: 'Completed' }]}
      />

      {error && <p className="mt-4 rounded-lg border border-noball/40 bg-noball/10 p-3 text-sm">{error}</p>}

      <div className="mt-5 space-y-6">
        {items === null && (<><Skeleton className="h-28" /><Skeleton className="h-28" /></>)}
        {items?.length === 0 && !error && (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No matches here yet. Finished and ongoing matches show up in this list.
          </p>
        )}
        {groups.map((g) => (
          <section key={g.key}>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{g.label}</h2>
            <div className="space-y-3">
              {g.list.map((m) => <MatchCard key={m.id} match={m} onDelete={setToDelete} />)}
            </div>
          </section>
        ))}
      </div>

      {meta && meta.page < meta.totalPages && (
        <Button variant="outline" className="mt-6 w-full" loading={loadingMore} onClick={() => void more()}>Show more matches</Button>
      )}

      <Sheet open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)} title="Delete this match?" description={toDelete ? `${toDelete.title} and every ball of its scoring will be removed. This cannot be undone.` : undefined}>
        <div className="flex gap-3 pb-2">
          <Button variant="outline" className="flex-1" onClick={() => setToDelete(null)}>Keep match</Button>
          <Button variant="destructive" className="flex-1" loading={deleting} onClick={() => void confirmDelete()}>Delete match</Button>
        </div>
      </Sheet>
    </AppShell>
  );
}
