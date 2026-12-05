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
pnpm typecheck
```

## Layout

```
web/src/
  theme/       the design tokens (FanDuel's light look, via Courtview)
  domain/      types, odds maths, card rules, search, formatting (no UI)
  fixtures/    SAMPLE board (one Sunday, 5 sports) and made-up pools and people
  components/  chrome, bet pieces, market pieces (+ Components stories)
  screens/     every screen as plain props-in components (+ Screens stories)
  prototype/   the in-browser store and app shell
  docs/        Storybook Overview pages (Welcome, Plan) and Foundations
```

## Rules of the road

- No keys, `.env` files or real user data in this repo (it is public). Keys stay server-side.
- Every price on screen is FanDuel's (sample for now). The card's combined price is labelled "Prices multiplied", never as FanDuel's price.
- No money: the app logs picks; it never places, holds or tracks bets.
- No promise of a prefilled FanDuel betslip: TheRundown gives FanDuel game links and market ids, not selection ids.

See `web/src/docs/Plan.mdx` for the phases and open questions.
