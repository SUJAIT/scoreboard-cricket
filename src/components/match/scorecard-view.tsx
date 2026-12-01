'use client';
import { useState } from 'react';
import { OverStrip } from '@/components/ball-chip';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import type { InningsScorecard } from '@/lib/types';

const th = 'px-1 py-2 text-right text-xs font-semibold text-muted-foreground';
const td = 'num px-1 py-2.5 text-right text-base';

export function ScorecardView({ scorecards }: { scorecards: InningsScorecard[] }) {
  const [no, setNo] = useState<string>(String(scorecards[scorecards.length - 1]?.no ?? 1));
  if (scorecards.length === 0) {
    return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">The scorecard appears once play starts.</p>;
  }
  const sc = scorecards.find((s) => String(s.no) === no) ?? scorecards[0];

  return (
    <div className="space-y-5">
      {scorecards.length > 1 && (
        <Segmented value={no} onChange={setNo} options={scorecards.map((s) => ({ value: String(s.no), label: s.battingTeamName }))} />
      )}

      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold">{sc.battingTeamName}</h2>
          <p className="text-xs text-muted-foreground">{sc.status === 'in_progress' ? 'Batting now' : 'Innings complete'}{sc.target !== null ? `, target ${sc.target}` : ''}</p>
        </div>
        <div className="num text-4xl font-bold leading-none">{sc.runs}/{sc.wickets} <span className="text-base font-medium text-muted-foreground">({sc.overs})</span></div>
      </div>

      <Card className="overflow-hidden px-3">
        <table className="w-full">
          <thead>
            <tr><th className={`${th} !text-left`}>Batting</th><th className={th}>R</th><th className={th}>B</th><th className={th}>4s</th><th className={th}>6s</th><th className={th}>SR</th></tr>
          </thead>
          <tbody className="divide-y">
            {sc.batting.map((b) => (
              <tr key={b.playerId}>
                <td className="py-2.5 pr-2 align-top">
                  <div className="font-semibold">{b.name}{b.onStrike ? ' *' : ''}</div>
                  <div className="text-xs text-muted-foreground">{b.isOut ? b.howOut : b.atCrease ? 'not out' : 'did not bat'}</div>
                </td>
                <td className={`${td} font-bold`}>{b.runs}</td><td className={td}>{b.balls}</td><td className={td}>{b.fours}</td><td className={td}>{b.sixes}</td><td className={`${td} text-sm text-muted-foreground`}>{b.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-between border-t py-2.5 text-sm">
          <span className="text-muted-foreground">Extras ({sc.extras.wides} wd, {sc.extras.noBalls} nb, {sc.extras.byes} b, {sc.extras.legByes} lb)</span>
          <span className="num text-base font-semibold">{sc.extras.total}</span>
        </div>
        {sc.yetToBat.some((p) => !/^Player \d+$/.test(p.name)) && (
          <p className="border-t py-2.5 text-sm"><span className="text-muted-foreground">Yet to bat: </span>{sc.yetToBat.filter((p) => !/^Player \d+$/.test(p.name)).map((p) => p.name).join(', ')}</p>
        )}
      </Card>

      <Card className="overflow-hidden px-3">
        <table className="w-full">
          <thead>
            <tr><th className={`${th} !text-left`}>Bowling</th><th className={th}>O</th><th className={th}>M</th><th className={th}>R</th><th className={th}>W</th><th className={th}>Econ</th></tr>
          </thead>
          <tbody className="divide-y">
            {sc.bowling.map((b) => (
              <tr key={b.playerId}>
                <td className="py-2.5 pr-2 font-semibold">{b.name}</td>
                <td className={td}>{b.overs}</td><td className={td}>{b.maidens}</td><td className={td}>{b.runs}</td><td className={`${td} font-bold`}>{b.wickets}</td><td className={`${td} text-sm text-muted-foreground`}>{b.economy.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {sc.fallOfWickets.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-semibold">Fall of wickets</h3>
          <ul className="space-y-1 text-sm">
            {sc.fallOfWickets.map((f) => (
              <li key={f.wicket} className="flex justify-between gap-2"><span>{f.wicket}. {f.name}</span><span className="num text-muted-foreground">{f.runs}-{f.wicket} ({f.overs} ov)</span></li>
            ))}
          </ul>
        </Card>
      )}

      {sc.overByOver.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Over by over</h3>
          <div className="space-y-2">
            {[...sc.overByOver].reverse().map((o) => (
              <Card key={o.over} className="p-3">
                <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">Over {o.over} · {o.bowler}</span><span className="num text-base font-semibold">{o.runs} runs{o.wickets ? `, ${o.wickets} wkt` : ''}</span></div>
                <OverStrip balls={o.balls} size={40} />
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
