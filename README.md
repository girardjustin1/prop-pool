# Prop Pool

A shared pick card for friends: each friend adds a pick from FanDuel's board to the group's daily card, an organizer locks it, and every pick is logged and graded into a per-group track record (who hits, who shows up). No money goes through the app.

**Status:** design phase. Storybook + a local prototype on **sample data**. TheRundown, Clerk, Supabase and Vercel are not connected yet.

Looks like FanDuel by way of the owner's Courtview app (navy header, FanDuel blue, system font), on MUI v9: `web/src/theme/theme.ts`. Group-order patterns from Uber Eats, Resy and Instacart.

## Run it

```bash
cd web
pnpm install
pnpm storybook    # http://localhost:6045 — Foundations, Components, every screen state, the full prototype
pnpm prototype    # http://localhost:5345 — the clickable app with a control panel
pnpm exec vite --port 5345 --host   # same, reachable from a phone on the same Wi-Fi;
                                    # every open device shares one live card (web/live-server.ts)
pnpm test         # odds maths, card rules, search
node scripts/fetch-college-teams.mjs  # Division I schools (names, colours, logo addresses) via Firecrawl (~1 credit)
node scripts/fetch-logos.mjs      # NFL + NHL + NBA + college team logos into public/teams/ (not in git)
node scripts/fetch-rosters.mjs    # NFL + NHL + NBA rosters + headshots via Firecrawl (~94 credits once; needs FIRECRAWL_API_KEY in ../.env)
node scripts/upload-assets.mjs    # logos, headshots (shrunk to 260 px) + player index → Supabase Storage `assets` for the live site (--dry-run first; needs SUPABASE_SECRET_KEY in ../.env)
pnpm typecheck
```

## The real app

`http://localhost:5345/?live` locally, and the only thing **prop-pool.com** serves (a production build is always
the real app). Same screens, wired to:

- **Clerk** for sign-in: phone number + texted code, nothing else (`web/src/live/`).
- **Supabase** for groups, cards and picks (`supabase/migrations/`). Row level security keeps each group's data to
  its members; every change goes through a database function that checks the organizer's rules, so a pick that
  arrives after the lock is refused. Realtime pushes picks and locks to every open phone.
- The board is still the sample Sunday until TheRundown is wired in (server-side, the key never reaches the app).

Keys: browser-safe ones (`VITE_…`) in `web/.env.local`, the rest in `.env`; both git-ignored, see `.env.example`.
Database changes: `node scripts/sb.mjs db push` (the Supabase CLI with the project's token from `.env`).

## Layout

```
web/src/
  theme/       the design tokens (FanDuel's light look, via Courtview)
  domain/      types, odds maths, card rules, search, formatting (no UI)
  fixtures/    SAMPLE board (one Sunday, 5 sports) and made-up pools and people
  components/  chrome, bet pieces, market pieces (+ Components stories)
  screens/     every screen as plain props-in components (+ Screens stories)
  prototype/   the sample store and the app shell (every screen wired to a store)
  live/        the real app's store: Clerk + Supabase, same shape as the sample one
  docs/        Storybook Overview pages (Welcome, Plan) and Foundations
```

## Rules of the road

- No keys, `.env` files or real user data in this repo (it is public). Keys stay server-side.
- Every price on screen is FanDuel's (sample for now). The card's combined price is labelled "Prices multiplied", never as FanDuel's price.
- No money: the app logs picks; it never places, holds or tracks bets.
- No promise of a prefilled FanDuel betslip: TheRundown gives FanDuel game links and market ids, not selection ids.

See `web/src/docs/Plan.mdx` for the phases and open questions.
