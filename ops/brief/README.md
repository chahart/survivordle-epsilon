# Weekly brief

A Tuesday 7am Central email: verdict and to-dos, game totals, Survivor Rank, charts.

## Set up once
1. Read `weekly_brief.sql`, run it in the Supabase SQL Editor, then run `select key from brief_key;`.
2. Make a free account at resend.com **with the address the brief should go to**, and create an API key.
3. Add to the repo-root `.env` (gitignored): `BRIEF_KEY=`, `RESEND_API_KEY=`, `BRIEF_TO=`.
4. Add the same three as GitHub secrets (repo Settings, Secrets and variables, Actions).
5. Merge to `main`. The schedule only runs from there.

## Run
    node ops/brief/brief.mjs --dry-run           # writes ops/brief/out/preview.html, sends nothing
    node ops/brief/brief.mjs                     # sends now
    node ops/brief/brief.mjs --week 2026-12-14   # a past week (Monday's date)
    node ops/brief/brief.check.mjs               # self-check

Send now from GitHub: Actions, Weekly brief, Run workflow.

## The "look at this" rule
A number is flagged only if it is outside the highest and lowest of the previous 8 weeks
and more than 15% from their median (5 points for rates). Needs 4 earlier weeks.

## Fix
- **Partial report / "database call failed":** `BRIEF_KEY` doesn't match `brief_key`, or the SQL wasn't run.
- **Resend 403:** `BRIEF_TO` is not the Resend account's own address.
- **Season airing:** edit `AIRING` at the top of `brief.mjs`.

## Turn off
Actions, Weekly brief, "Disable workflow". To remove the database pieces, see the top of `weekly_brief.sql`.

## Limits
- Past weeks: game totals are right; rankings and top 5 are always as of now.
- The live Connections numbers run Wednesday through Monday, the puzzle's own week.
- Play dates are each player's local date. No completion rate: game starts aren't recorded.
- Logs never include numbers, because this repo is public.
