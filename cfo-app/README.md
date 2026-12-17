# Virtuse CFO – prototype (phase 1)

Local-first wealth overview for investor and partner demos. Not deployed anywhere yet.

```bash
cd cfo-app
npm ci
npm test        # 129 tests: CSV, imports, prices/FX, portfolio math, upload summary, vault
npm run prices  # refresh src/data/prices.json (ECB rates + last closes)
npm run dev     # http://localhost:5181
npm run build   # dist/
```

## Design

Same language as the Services and Ecosystem pages on virtuse.com (`site-v2.css`): site tokens (#08090a, #141414 cards, Inter + JetBrains Mono), one accent per screen (Overview orange, Ask purple, Research blue, Radar pink, Portfolio green, Transactions teal, Goals yellow, Data indigo) via `--c`, cards with an accent corner glow and a metallic top edge, accent border and glow on hover, cursor spotlight (`.spot`, set in `App.tsx`), mono uppercase labels, pill buttons, Treasury-style tables, eyebrow + headline page heads.

## Screens (pilot layout)

Sidebar app with nine screens plus Support and Roadmap under a separator, laid out like CFO Silvia (dashboard, chat, analyses, radar, portfolios), our own copy and design:

- **Prehľad / Overview** (`src/ui/dashboard.tsx`) – greeting bar with period (1 day / 1 month / 1 year / all), Customize (show/hide and reorder cards, kept in `localStorage` `vcfo-dash`) and + Add; four tiles (net worth, assets, cash, debts) with the change for the period and a line (Bitcoin at month-end prices, everything else at today's value; own data switches to the daily snapshots); then Setup, Radar, Ask, Assets breakdown, Liabilities breakdown, Tax impact (SK estimate on unrealised Bitcoin gains, only where the cost is known), Top and bottom movers, Market summary (price file), Latest news (Virtuse Brief issues), Recent transactions, Coming up (tax deadline, bank consent end, loan end dates, next Brief), Cash runway, Spending groups (outgoing / incoming), Watchlist (price-file instruments, saved in the profile), Bitcoin history and Bitcoin facts.
- **Layout** – every screen has the CFO Silvia frame: short title, one-line lead and the action on the right; the overview is two equal columns of equal-height cards (a card left alone takes the full row); Latest news comes from Virtuse Brief Pulse (`/pulse.json` on the production Worker, read-only public feed; Brief issues are the fallback) and Market summary shows BTC/EUR over 1, 30 and 90 days with Pulse's "what moved" line.
- **Trezor / Vault** (`src/ui/vault.tsx`, `src/core/docs.ts`) – document store in CFO Silvia's layout (drop zone, "What is Vault?", example documents, list with categories). Unlike Silvia nothing is uploaded and no model reads the files: each file and its name are encrypted with a passphrase (PBKDF2-SHA256 310k → AES-GCM) and kept in this browser's IndexedDB (`vcfo-docs`), up to 25 MB per file; documents only, no executables or HTML. The passphrase cannot be recovered.
- **Radar** – three cards with the hub's CSS cubes ("What we promise", scaled down, `src/ui/cubes.tsx`), then tabs: Suggested (two columns), Your rules, Automatic findings, What Radar watches.
- **Portfolios** (`src/core/portfolios.ts`, `src/ui/portfolios.tsx`) – group accounts and assets by person or entity (company), as in CFO Silvia: "New portfolio" dialog, "Add to portfolio" in every add form, a selector in the sidebar that scopes all pages. Imported Bitcoin trades stay in the main portfolio.
- **Add asset / liability** (`src/ui/add-asset.tsx`, `src/core/manual.ts`) – the CFO Silvia picker without any import: Banks and brokerages (connect, upload or type in), Real estate, Vehicles, Bitcoin (wallets and exchanges, valued at the live price), Public holdings (valued from the price file when the ticker or ISIN matches), Private investments, Precious metals, Collectibles, Business, Other (incl. pension); Credit cards, Mortgages and loans, Other liabilities. Each type has its own short form (ownership share, purchase price and date, linked mortgage, rate, monthly payment…). Click any hand-entered item to edit or remove it. Older items without a type are read by their asset class.
- **Opýtaj sa CFO / Ask your CFO** – one composer with Chat / Radar modes, history on the right (kept in memory only), disclaimer under the composer. In Radar mode a sentence becomes a Radar rule (`src/core/rules.ts`). Prototype answers are worked out on the device from the user's data (`src/core/ask.ts`) and cite their sources; questions about what to buy, sell or hold, or where prices go, get a fixed refusal. An AI model comes in phase 3 behind the same rules.
- **Analýzy / Analyses** (was Výskum / Research) – centred composer, Suggested / Reports tabs (topics queued for phase 3), instruments the user holds with data from the price file, Virtuse guides, and the hub's Virtuse Brief panel (latest issue from `/news/issues(-sk).json`, BTC/EUR 90 days from CoinGecko, a button to the Brief sign-up on virtuse.com: the staging Worker's `/subscribe` needs Turnstile, so the app does not post the form itself).
- **Radar** – facts worth a look from the user's data (`src/core/radar.ts`): big daily moves, fees, concentration, debt share, cash share, own-wallet custody, stale or missing data. Thresholds are set by the user (stored in `localStorage`, no amounts). Own rules from sentences or templates, shown as true now / not yet.
- **Portfólio** (`src/ui/portfolio.tsx`) – CFO Silvia's Portfolios: Overview (totals, asset and liability breakdowns, the add picker inline), Accounts (banks, brokers, exchanges and wallets, accounts typed in), Assets (priced holdings table, then hand-entered items by group) and Liabilities (by type, with rate and monthly payment).
- **Podpora / Support** (`src/ui/support.tsx`) – Support and Feedback tabs as in CFO Silvia; the prototype has no support backend, so it opens the user's email app (info@virtuse.com) with the text filled in; plus a link to book a 15-minute call. **Plán vývoja / Roadmap** lists the phases.
- Own-data overview shows a setup checklist with a percentage until all six steps are done.
- **Transakcie** – tabs Bitcoin (Kraken export) and Bank (statement lines with category filter).
- Bank statements: generic CSV import (`src/core/bank.ts`, `src/core/importers/bank.ts`) for EUR accounts: Slovak/Czech/English column names, `;` or `,`, decimal commas, separate debit/credit columns, info lines above the header. Keyword categories; monthly cash flow with investing and own transfers kept apart from spending; the closing balance counts as cash. Overview card, Ask answers, Radar (subscriptions, month with spending above income) and an expense rule use it. The PSD2 sandbox will fill the same shape later.
- Chats are part of the profile, so own-data chats are saved with the encrypted vault.
- **Dane / Tax** – Slovak overview of Bitcoin sales per year (`src/core/tax-sk.ts`): FIFO cost, gain, § 8 base, 2026 band estimate and 16 % health contributions, filing deadline, official sources (same facts as `seo-build/data/tax-sources.json`). Assumptions shown on screen; stocks/ETFs left out until rules are checked.
- Overview chart: Bitcoin value vs money put in, month by month, rebuilt from transactions and the month-end BTC/EUR closes in the price file; own data also records one net-worth snapshot a day in the (encrypted) profile.
- **Ciele / Goals** – net worth, BTC, cash or debt payoff targets with progress from the user's numbers (`src/core/goals.ts`).
- **Údaje a súkromie / Data and privacy** – BTC price, imports, manual assets and debts, encrypted vault, what would leave the device.

## What it does

- **Demo: Nick** – synthetic person (SK, €2,000/month into Bitcoin, savings, ETFs, flat, pension, mortgage). Illustrative prices.
- **My data** – exports read in the browser (several files at once), manual assets and debts, BTC not covered by the import.
- Supported exports (all EUR accounts only for now):
  - Kraken: Ledgers CSV → Bitcoin buys, sells, fees, withdrawals.
  - XTB: Account history (Excel) → "Open positions" and "Cash operations" sheets saved as CSV; the two files merge into one account. Market value from Purchase value + Gross P/L.
  - Interactive Brokers: Activity Statement CSV, base currency EUR. Values from Net Asset Value, deposits/dividends/fees from Change in NAV (statement period), positions from Open Positions.
  - Trading 212: History export CSV. No current prices in the export, so positions are at average purchase price (flagged in the UI).
- The broker formats follow each broker's documented export; they have not yet been checked against real anonymised files. Samples in `src/data/samples/` are synthetic.
- Overview: net worth, assets, debts, Bitcoin share, BTC held, money put in, average buy price, fees paid, allocation.
- **Save encrypted** – PBKDF2-SHA256 (310k) → AES-GCM in this browser (`localStorage`), passphrase never leaves the device.
- **What leaves your device** – the rounded totals an AI CFO would get later (`src/core/upload.ts`). The prototype sends nothing; a test fails if ids, dates, names or exact amounts appear there.

## Prices and exchange rates

`src/data/prices.json` holds ECB euro reference rates and the last close for the instruments in `scripts/universe.json` (popular UCITS ETFs, a few stocks, BTC-EUR). `npm run prices` rebuilds it: ECB `eurofxref-daily.xml` and the Yahoo Finance chart API (unofficial, the same source as the site's asset-returns build; the final provider is a phase 0 decision). Failed quotes keep the last known price, marked `stale`.

Every user gets the same file, and holdings are matched to it on the device (ISIN first, then ticker aliases such as CSPX.UK → the same fund listed in EUR). Each holding shows where its value comes from: Virtuse price, the broker's own value converted at the ECB rate, or purchase price.

The prototype bundles a snapshot. In production the file would be rebuilt daily by a GitHub Action and served from Virtuse.

The only other network call is an optional live BTC/EUR request to CoinGecko.

## AI CFO (phase 4, staging only)

Ask your CFO first answers on the device (`src/core/ask.ts`). Questions about
buying, selling, holding, timing or forecasts are refused there and never sent.
Only a question the device marks `unknown` goes to the Worker's
`POST /cfo/ask`, together with `buildAiContext()` (`src/core/ai-context.ts`):
rounded totals, class shares, the last month's income and spending by
category, tax-year totals and goal progress. No holding names or symbols,
single transactions or their dates, account numbers or exact amounts.
The Data page shows that exact object under "When you ask the AI CFO".

- `src/core/ai-client.ts`: calls the Worker; only `staging.virtuse.com` and
  localhost get an endpoint, production has none. 503 (switched off), 429
  (limit) and network errors fall back to the local answer with a note.
- AI answers carry the "AI answer" tag (AI Act art. 50); declines show as
  "Out of scope".
- `test/ai-contract.test.ts` checks that the categories, classes, goal and
  debt kinds equal the Worker's lists, which reject anything else.
- Eval: `cloudflare-worker/cfo-eval/` (see the Worker README).

## Bank connection (staging sandbox)

Data page → "Pripojiť banku / Connect a bank" (`src/core/bank-link.ts`, `BankConnectBox` in `src/ui/parts.tsx`).
The app asks the Worker (`/cfo/bank/*`, see the Worker README) for the bank list,
sends the user to the bank's login through Enable Banking, and on the way back
(`?code=…&state=…` on `/cfo/`, handled in `App.tsx`) reads the EUR accounts:
balance and booked transactions of the last 90 days, in the same `BankAccount`
shape as a CSV statement (`link` holds the session id for refresh). Before
leaving, only a random state and the bank's name sit in `sessionStorage`
(30 minutes). Accounts are kept in the in-memory profile and merged into the
vault when it is opened; the user saves the vault to keep them. Refresh keeps
older transactions; Disconnect closes the session and removes its accounts.
Only `staging.virtuse.com` gets an endpoint (localhost shows a note). Data passes
through Enable Banking and, in memory, the Virtuse Worker: the privacy text
must say so before real accounts are connected (lawyer).

## Layout

- `src/core/` – trust layer, no network: model, CSV parser, importers, portfolio math, upload summary, vault. Planned to be published under AGPL.
- `src/data/demo.ts` – Nick's synthetic Kraken file and profile.
- `src/ui/` – React screens, SK/EN strings.

## Rules

Facts about the user's own numbers only. No buy/sell/hold or timing advice, no orders, no custody. New importers (XTB, IBKR, Trading 212) go in `src/core/importers/` with a fixture and tests.

## Production deploy: what must go out together

The Virtuse CFO app (`cfo/`) links back to the landing page: in English the logo and
"Back to virtuse.com" go to `/sophie-cfo.html`, in Slovak to `/sk/cfo.html`. On
9 December 2026 `/sophie-cfo.html` was on staging only (production: 404), and the
redirect from `/cfo.html` to `/sophie-cfo.html` is on `feat/sophie-cfo-source` and
`gh-pages` only. So one deploy must carry, together:

- `cfo/` (the app: `index.html`, `assets/`, `flags.json`; not `prices.json`, which the Action keeps),
- `sophie-cfo.html` and the redirect in `cfo.html`,
- `cookie-consent.js` (it reads `window.VB_CONSENT_EXTRA`, the app's one sentence about
  Google Fonts and CoinGecko; every other page ignores it).

Check before and after: `curl -sI https://virtuse.com/sophie-cfo.html` must return 200.

Fallback, only if Ras decides to ship the app without the landing page: set the English
`backUrl` in `src/ui/strings-start.ts` to `/cfo.html` (200 on production; on staging it
redirects to `/sophie-cfo.html`) and set it back once the landing page is live. Not used.
