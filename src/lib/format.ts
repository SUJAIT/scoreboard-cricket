const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const dayLongFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const monthFmt = new Intl.DateTimeFormat('en-GB', { month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });

/** Game day, date and time of a match (saved automatically by the server when the match is created). */
export function when(iso?: string | null) {
  const d = iso ? new Date(iso) : new Date();
  return {
    day: dayFmt.format(d),
    dayLong: dayLongFmt.format(d),
    date: dateFmt.format(d),
    dayNumber: String(d.getDate()),
    month: monthFmt.format(d),
    time: timeFmt.format(d).replace(' am', ' AM').replace(' pm', ' PM'),
    key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
  };
}

export function relativeDayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return 'Today';
  if (same(d, y)) return 'Yesterday';
  return `${dayLongFmt.format(d)}, ${dateFmt.format(d)}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
