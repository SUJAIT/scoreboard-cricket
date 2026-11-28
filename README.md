# Fajr United Score Board: web app

Mobile-first cricket scoring app (Next.js 14, TypeScript, Tailwind, shadcn/ui style components, Firebase sign-in).
It talks to the **Fajr-Scoreboard-Server** backend and follows `score-board.excalidraw`. Dark mode is the default; the sun/moon button switches.

## Run

```bash
npm install
cp .env.example .env.local      # fill the Firebase web config and the API address
npm run dev                     # http://localhost:3000
```

Server side (backend repo): set `PUBLIC_APP_URL=http://localhost:3000` and `CORS_ORIGINS=http://localhost:3000`
so share links point to this app and the browser is allowed to call the API.
In the Firebase console, enable **Google** and **Email/Password** sign-in and add your domain to *Authorized domains*.

## Screens

| Route | What it does |
|---|---|
| `/login` | Google popup, or email + password (create account, forgot password) |
| `/` | Start match button, matches in progress, latest results |
| `/new` | Wizard: team names (optional) > add players? > equal teams? > how many > names (empty = Player N) > overs |
| `/match/[id]` | Toss (app coin or pick winner) > Bat/Bowl > openers > live scoring > result |
| `/match/[id]/scorecard` | Full batting, bowling, fall of wickets, over by over |
| `/history` | Every match grouped by game day, with date and time, filter, delete |
| `/live/[shareId]` | Public live scoreboard for viewers (no login), updates by itself |

## Scoring screen

* Ball type: **Ball** green, **Wide** orange, **No ball** red, Bye and Leg bye blue. Pick the runs (0 to 7), tap **Submit ball**.
* **Wicket** opens "Who is out?": pick the batsman, how out, optional fielder, Done. The next batsman is picked from a dropdown on the next screen.
* New bowler dropdown at the end of every over (the last bowler is excluded, as the server enforces).
* Wrong decision: **Undo last** or **Correct last**. **Swap strike** fixes the wrong batsman on strike.
* Menu: share live link, players (rename or add), change bowler mid-over, end innings, abandon, delete.

## Auto save

* The server saves every ball, so each match keeps its created day, date and time and shows in History.
* The header shows Saved / Saving / Not saved. On a dropped connection the chosen ball is kept; tapping Submit again is safe (idempotent id, never counted twice).
* The Start Match form keeps your typing if you refresh.
* Coming back to the app reloads the match from the server.

## Notes

* Without player names each team gets 11 placeholder players (the server default), so an innings ends at 10 wickets.
* Live viewers use Server-Sent Events, so host the API on a long-running server (not serverless functions), as the backend README says.
