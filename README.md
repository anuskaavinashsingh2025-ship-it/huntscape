# Huntscape

The web platform for Huntscape, a campus treasure hunt run by the WhiteHats Club at VIT Vellore. Teams walk to six places on campus, solve a puzzle at each one, and collect six fragments that join into the final link.

**[Open the live site](https://huntscape.vercel.app)**


## How a hunt works

1. Players register, then create a team or join one with its code (up to four people).
2. The map shows the team its next checkpoint. Each team gets the checkpoints in a random order.
3. A volunteer at the checkpoint confirms the team has arrived, which unlocks a random puzzle.
4. The team has five attempts. A puzzle loses one point every six seconds, down to a minimum of 40.
5. Solving it unlocks a fragment and the next checkpoint. Running out of attempts costs points, but the team still gets the fragment and moves on.

## Features

**Players**
- Campus map with the current target and visited checkpoints
- Puzzle page with attempts left and a running score
- Team, progress and leaderboard pages

**Organisers**
- Confirm arrivals and swap or fail a team's puzzle
- Manage teams, checkpoints and challenges
- Leaderboard and a log of admin actions

## Tech stack

| Part | Built with |
| --- | --- |
| App | Next.js 16 (App Router, server actions), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Map | Leaflet, OpenStreetMap |
| Accounts and data | Supabase (Auth, Postgres) |
| Hosting | Vercel |

Answers are checked and scored inside Postgres functions, so they are never sent to the browser. Row-level security limits each team to its own puzzles and the fragments it has unlocked.

## Run it locally

You need Node.js 20.9 or newer and a [Supabase](https://supabase.com) project.

```bash
git clone https://github.com/anuskaavinashsingh2025-ship-it/huntscape.git
cd huntscape
npm ci
```

Create `.env.local` with the values from your Supabase project settings:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

The service role key bypasses every database rule. Keep it on the server and never commit it.

Set up a new database by running these files from `supabase/` in the Supabase SQL editor, in this order:

1. `schema.sql`
2. `checkpoint_schema.sql`
3. `challenge_schema.sql`
4. `fragments_schema.sql`
5. `migrations/add_team_fragments_unique_constraint.sql`
6. `migrations/20260909_random_question_dispenser.sql`
7. `migrations/20260910_typed_checkpoints.sql`
8. `random_dispenser_functions.sql`
9. The remaining files in `migrations/`, in date order

You also need to add your own event, checkpoints, challenges, answers and fragments. Then start the app:

```bash
npm run dev
```

## Project layout

```text
app/          Pages for players and organisers
components/   Shared interface parts
lib/actions/  Server actions for login, teams, checkpoints and challenges
lib/supabase/ Supabase clients and session handling
scripts/      Tools for loading and checking questions
supabase/     Database tables, functions and security rules
```

## Contributors

[Anuska Singh](https://github.com/anuskaavinashsingh2025-ship-it) and [gaurav-k-prasad](https://github.com/gaurav-k-prasad)
