# CLAUDE.md

Guidance for any agent working in this repository (Virtuseeee/Virtuse-5.0, public on GitHub).
Owner: Rastislav Vasilišin ("Ras"), Virtuse Wealth Management, a.s.

Virtuse is a Bitcoin-only hub: it compares vetted partners and offers tools. It does not run
an exchange and never holds client coins, keys or money.

The session log that used to fill this file (8,831 lines, August to 16 November 2026) is in git:
`git show 8e0e397fb:CLAUDE.md`. Read the relevant entry there before touching an area you do
not know; it records why things are the way they are. Do not paste session logs back here.

## Stack

- **Site**: static HTML, no framework, no site-wide build. Folder
  `Kimi_Agent_Virtuse%20MiCA%20Partners/` (the `%20` is literal on disk). 10 languages:
  English in the root, `sk cs de fr es pl hu uk ru` in subfolders.
- **Hosting**: production virtuse.com on Webglobe (Apache, SFTP `ftp.virtuse.com:222`,
  `public_html/`). Staging staging.virtuse.com = branch `gh-pages` on GitHub Pages
  (`robots.txt` there is `Disallow: /`). No PHP on virtuse.com; the only PHP in the repo is
  `seo-ops/wp-mu-plugin/` for the WordPress blog at blog.virtuse.com.
- **Worker**: `cloudflare-worker/` (Cloudflare Worker `virtuse-newsletter`, staging
  `virtuse-newsletter-staging`). Routes: `/subscribe`, `/unsubscribe`, `/send`, `/waitlist`,
  `/ecosystem-apply`, `/pulse.json`, `/wp/*`, `/verdict/*` (checkout, stripe-webhook, report,
  withdraw, status), `/resend/webhook`, `/cfo/ask`, `/cfo/sub/*`, `/cfo/bank/*` (bank: staging only), `/version`. Uses Resend (email), Stripe Checkout
  (the €14 Verdict report), KV (`RATE_LIMIT_KV`, `PULSE_KV`), Turnstile. Secrets live only in
  Wrangler (`wrangler secret put`), never in git, chat or files.
  Forms (`/subscribe`, `/send`, `/waitlist`) share an hourly email cap; Turnstile on them is
  required only where `TURNSTILE_FORMS=require` (staging; production waits for the lawyer).
  KV refuses a second write to the same key within one second (429). A refused counter write
  must never fail a request (PR #243, 2026-12-02): `shared/rate-limiter.js` retries once after
  1.1 s, then denies (`onWriteError: 'deny'`) or lets through (`'allow'`, used by the email
  cap); `refund` and `claimOnce` never throw. `/cfo/ask` books the real cost after the response
  (`defer` = `waitUntil`, up to 5 spaced tries). The counters stay soft limits under parallel
  requests.
- **Virtuse CFO app**: `cfo-app/` (React + Vite + TypeScript, `npm ci && npm test && npm run
  build`), built to staging.virtuse.com/cfo. Local-first: the profile is encrypted on the device
  (`src/core/vault.ts`), only rounded totals may leave it (`src/core/upload.ts`,
  `buildAiContext`). See `cfo-app/README.md`.
  - Screens follow the layout of CFO Silvia (cfosilvia.com; Ras has a free account, open it in
    his Chrome to compare) in our own design: short title, one-line lead, action on the right.
    PR #227 (2026-11-30): assets and liabilities typed in by hand (`src/core/manual.ts`,
    `src/ui/add-asset.tsx`), overview (`dashboard.tsx`), portfolios (`portfolio.tsx`),
    Research renamed Analyses with the hub's Brief panel (`brief.tsx`), Support and Roadmap
    (`support.tsx`). PR #228 (2026-12-01): overview in two equal columns of equal-height cards,
    news from Brief Pulse (`/pulse.json` on the production Worker; the dev server proxies it,
    because the Worker allows only virtuse.com origins), document vault (`vault.tsx`,
    `src/core/docs.ts`), Radar with the hub's "What we promise" cubes (`cubes.tsx`).
  - Portfolios (2026-12-01, `src/core/portfolios.ts`, `src/ui/portfolios.tsx`): a person or an
    entity (company); every hand-entered item, bank and broker has an optional `portfolioId`,
    missing = the main portfolio. Imported Kraken trades and `extraBtc` always belong to the main
    one. The sidebar selector scopes every page (`scopeProfile`); daily snapshots stay for all
    portfolios together. "Add account" (bank type) shows the sources + Manual; the empty
    dashboard blurs sample tiles and the Assets / Liabilities cards (made-up figures, `aria-hidden`).
    Ask page opens on the greeting; the setup list has 8 steps with their own actions.
  - Analyses and Radar (PR #231 + Radar round, 2026-12-01): Analyses still only queues topics
    (the "How to use" block says so). Radar tab "Podľa vašich čísel" proposes rules from the
    user's own numbers (`src/core/radar-ideas.ts`); a test checks every proposed text against
    `parseRule`. `numberIn` ignores digits inside a ticker (SXR8).
  - Transactions (2026-12-01, `src/ui/transactions.tsx`, `src/core/activity.ts`): one list of
    bank and Bitcoin movements with filters, totals, months and categories. Totals count bank
    rows only, without transfers, investing and Bitcoin trades (same rule as `cashFlow`). The
    empty state reads CSV files itself (`importTexts` in parts.tsx); no PDF statements.
  - Goals (2026-12-01, `src/ui/goals.tsx`): empty card + dialog (name, note, kind, target,
    optional date) and suggestions from the user's numbers (`goalIdeas`). The "per month" line
    is the gap divided by the months, no returns assumed (`perMonth`); keep it that way (MiCA).
    A goal's `note` and `due` are not sent to the model.
  - Taxes (2026-12-01, `src/ui/tax.tsx`, `src/core/unrealized.ts`): first tab = gain if sold
    today per asset (Silvia's Tax Impact breakdown), second tab = Bitcoin sales by year. A tax
    figure is worked out for Bitcoin only; stocks, funds and other assets show the gain and "–".
    The dashboard Tax card uses the same function. Still waits for the tax adviser.
  - QA handover 1 Dec 2026 (`claude-handover-cfo-20261201.md`, branch `fix/cfo-qa-20261201`):
    - One Bitcoin price for every page: `price` + `priceSrc` in App (live from CoinGecko, else the
      last close of the price file, or typed); `priceLabel()` says which. Never hardcode a price.
    - Dashboard periods (`src/core/periods.ts`): 1 day = day moves; longer = today against the
      nearest dated point within half the period, else "–". No invented daily points.
    - Slovak dates name the month (`F.date`), months decline (`F.months`); EN uses "Liabilities"
      and sentence case; the demo persona's labels are translated by `src/data/demo-en.ts`.
    - Ask: attachments keep only name and size (CSV is read on the device, other files are a
      reference), kept answers and attachments are "Artefakty"; the unlocked vault handle lives
      in App. Radar suggestions have topic chips. Setup predicates: `src/core/setup.ts`.
    - Every modal closes on Escape (`useEscape` in `src/ui/hooks.ts`).
  - No judging, no advice (PR #242, 2026-12-02; reason: the MiFID II / MiCA memo, see Rules 9).
    The app shows numbers and never says whether a share, a debt or a split is adequate.
    Judgement questions ("is my Bitcoin share too high?") are declined on the device (`EVALUATE`
    in `src/core/ask.ts`) and again in the Worker (`EVALUATE_Q`, `DECLINE_JUDGE`, the `JUDGING`
    word list on the model's answer in `cfo-ask/domain.js`). Radar thresholds for fees,
    concentration and cash are off (0) until the user sets them (`DEFAULT_RADAR`); the texts
    call them the user's own rules, the label is "Upozornenie" / "Notice". There is no "More
    Bitcoin" goal idea. `cfo.html` (10 languages) says "Fees you paid in the last 12 months",
    not "You overpaid", and the loan line names "the threshold you set". The app handles ETFs
    and stocks (IBKR, XTB, Trading 212), so MiFID II applies to it directly, not only MiCA.
    Open: `cfo.html` still promises things the app lacks (10 signals, 13 countries, decision
    history, inheritance kit, Bybit EU and 21bitcoin exports); the 8 other languages of
    `cfo.html` need a native read; `i18n-tools/cfo/build_cfo.py` stops on untranslated strings,
    so the pages were edited by hand and the JSON sources updated.
  - Document vault: files and their names are encrypted with a passphrase (PBKDF2 310k →
    AES-GCM) and stay in the browser's IndexedDB `vcfo-docs`. Nothing is uploaded and no model
    reads them; the passphrase cannot be recovered. Keep it that way unless Ras decides otherwise.
  - No support backend and no Brief sign-up form inside the app (staging `/subscribe` needs
    Turnstile): Support opens the user's email app, the Brief button links to virtuse.com.
  - Staging: copy `cfo-app/dist/index.html` + `assets/` into `cfo/` on gh-pages, built on a
    fresh fetch of gh-pages (other sessions push there often). Never overwrite
    `cfo/prices.json` (an Action updates it). Ras pushes over SSH (`~/.ssh/virtuse_mac`).
  - **Live on virtuse.com/cfo/ since 2 Dec 2026** (PRs #244, #246, #248; `deploy_site.sh d5bf76408 5fedc9c6a`,
    470/470 md5; production Worker `2b263f7`). On production: subscription, paid gate and AI answers
    are on, the bank connection is closed (no Enable Banking production application yet).
    - Switches: `cfo/flags.json` next to the app (`ai`, `bank`, `bankTest`, `tax`, `research`,
      `ideas`, `watchlist`, `paid`), read at start; uploading that one file switches a part off.
      Unreadable file = AI and bank off.
    - Paid: AI answers and the bank connection. No accounts: Stripe Checkout (subscription mode)
      → the Worker gives a subscription key (`vcfo-<sub id>-<HMAC>`), shown in the app and emailed;
      the app keeps it in `localStorage` `vcfo-sub` and sends it with the two paid calls. Worker:
      `src/features/cfo-sub/` (`/cfo/sub/{checkout,claim,status,portal}`), vars `CFO_SUB_ENABLED`,
      `CFO_PAID` (402 on `/cfo/ask` and `/cfo/bank` without a paid key), secrets `CFO_KEY_SECRET`,
      `STRIPE_PRICE_ID_CFO_MONTH`, `STRIPE_PRICE_ID_CFO_YEAR`. Setup steps in
      `cloudflare-worker/README.md` (Stripe product, price ids, portal, sandbox and live).
      Tested on staging with a Stripe test payment: one key email, VAT, key status, 402 gate,
      portal, cancel at period end. Not proven on 2 Dec: a live purchase, a real AI answer with a
      key (the per-IP daily limit was used up by the eval), company details on the Stripe invoice.
    - Production: `cd cfo-app && npm run site` builds and copies the app into the site folder as
      `cfo/`; commit it, then `deploy_site.sh` uploads it to virtuse.com/cfo/. On virtuse.com the
      app reads the daily price file from raw.githubusercontent.com first.
    - `cfo.html` + `sk/cfo.html` are built by `i18n-tools/cfo/launch_page.py` (texts inside) and
      promise only what the app does. The other eight `cfo.html` are redirect stubs to the English
      page; `build_cfo.py` would bring the old waitlist page with the fee audit back, do not run it.
      Terms 5b, privacy section 9 and the withdrawal page: `i18n-tools/cfo/legal_cfo.py` (EN + SK,
      page and legacy src), `TERMS_VERSION` 2026-12-02.
    - Open: the lawyer has not confirmed the MiFID/MiCA memo or the new texts (Ras launched on
      his own decision); real banks need an Enable Banking production application (Ras), then
      `EB_APP_ID`, `EB_PRIVATE_KEY`, `CFO_BANK_ENABLED = "1"` on production and `bankTest: false`
      in `cfo/flags.json`; a new name instead of "CFO".
    - Gotchas from the launch day: a PR merged while more commits are still being pushed to its
      branch leaves them out (#244 → #246), check `git merge-base --is-ancestor` before deploying.
      `deploy_site.sh` in `~/virtuse-deploy-main` pushes over SSH now
      (`git remote set-url --push origin git@github.com:…`, run with
      `GIT_SSH_COMMAND="ssh -i ~/.ssh/virtuse_mac -o IdentitiesOnly=yes"`); the HTTPS push asks
      for a GitHub login that is not stored on this Mac. Secrets can be set without anyone seeing
      them: `openssl rand -hex 32 | tr -d '\n' | npx wrangler secret put NAME`.
- **Tool modules**: `layer2-src/` (React + Vite) builds Partner Finder, Stacking, Loan and
  Tax Agent into `concierge-assets/` plus 40 page shells.
- **Generators**: `seo-build/` (tax, fee index, DCA, DAC8, ecosystem pages), `stories-build/`
  (story pages from WordPress), `i18n-tools/` (per-page Python builders and translations),
  `*-build/` data jobs (asset returns, monthly returns, commodities, macro).
- **Analytics**: GTM `GTM-KXX4Q6WH` with GA4 `G-2VPZD595FF`, Consent Mode v2 through
  `cookie-consent.js`; Cloudflare Web Analytics without cookies. GTM never loads on staging.
- **DNS**: Microsoft 365 admin center. The wildcard `A *` record was deleted on 19 Nov 2026
  (stray hosts served a copy of the site), so every new subdomain needs its own record.

## Commands

```bash
# Preview (run inside the site folder)
cd "Kimi_Agent_Virtuse%20MiCA%20Partners" && python3 -m http.server 8891

# Worker: tests, staging deploy
cd cloudflare-worker && npm ci && npm test
npm run deploy:staging                 # staging Worker only

# Generated pages
node seo-build/generate.mjs && node seo-build/verify.mjs
node seo-build/ecosystem.mjs
node stories-build/build.mjs           # needs WordPress; hubs only: node stories-build/hubs.mjs
python3 "Kimi_Agent_Virtuse%20MiCA%20Partners/i18n-tools/<page>/build_<page>.py"

# Tool modules (then the shells that depend on them)
cd layer2-src && npm ci && npm run build
python3 "../Kimi_Agent_Virtuse%20MiCA%20Partners/i18n-tools/layer2/deploy.py"

# After editing shared files (run inside the site folder)
python3 i18n-tools/minify_css.py       # site-v2.css -> site-v2.min.css
python3 i18n-tools/site_v2_version.py  # after bumping SITE_CSS_V / SITE_JS_V in speed.py
python3 i18n-tools/cf_analytics.py --check
python3 i18n-tools/add_consent.py      # after generating pages from an old template

# Checks (from the repo root)
python3 seo-ops/site_check.py          # links, sitemap, canonical, hreflang
python3 seo-ops/audit_canonical.py

# Production (Ras runs these himself, in Terminal.app, and types the password)
bash deploy_site.sh <from-commit> <to-commit>   # DRY_RUN=1 shows the file list
bash deploy_worker.sh                           # deploys origin/main, then checks /version
```

`DEPLOY.md` describes both deploy scripts. The server `.htaccess`
(`seo-ops/virtuse.com.htaccess`) and the blog's must-use plugins are uploaded by hand:
download the live file first, compare, then upload.

## Structure

| Path | What |
|---|---|
| `Kimi_Agent_Virtuse%20MiCA%20Partners/` | the deployed site; `<lang>/` mirrors the root file names |
| `…/verdict.html`, `verdict-lite.js`, `withdrawal.html` | Verdict funnel (EN, SK sell; RU, UK waitlist only) |
| | Verdict hero quick check (two inputs `#h_btc`, `#h_savings`, live card `#mlDemo.live`, `heroUpdate()` in `verdict-lite.js`) and the Problem section; the four Verdict pages are `index, follow` and in `sitemap.xml` (`VERDICT:START/END`). Funnel events pushed to `dataLayer`: `verdict_hero_check` (once, only when the visitor types the figures, never from restored answers), `verdict_buy_intent`, `verdict_step` 1–5, `verdict_lite_unlock`, `verdict_lite_email_sent` / `_failed`, `verdict_result` (once per grade + weakest areas in a tab, key `vb-verdict-result` in `sessionStorage`), `verdict_checkout_start` / `_failed`, `verdict_checkout_cancel` (once per opened Checkout on the `?canceled=1` return, with `verdict_cta`; key `vb-verdict-pay`; GTM's `checkout_.*` trigger already matches it), `verdict_report_view`, `verdict_report_pdf`. GTM version 10 forwards them to GA4; GA4 has event dimensions Verdict step, grade, weakest, CTA, mode, error, lang (registered 19 Nov 2026). `verdict_checkout_waitlist` (`verdict_lang`, `verdict_cta` = the box) fires on a successful report-waitlist sign-up, next to `waitlist_signup`. The analytics fix shipped as `verdict-lite.js?v=30`; read the current `?v=` from the page before bumping. Test the funnel on staging by reading `dataLayer` (no GTM there); a test payment needs Ras, the test email address is `delivered@resend.dev` |
| | Verdict wording (PR #241, 2026-12-02, `verdict-lite.js?v=33`): the Lite result, the Lite email (`send/domain.js`), the paid report (`verdict-lite/report.js`) and the sample report "Anna" state the person's numbers and name areas as nouns or questions; no "first", "before you buy", imperatives or "your plan is large". The partner box is "Virtuse partner list": one public link with no answers in the URL. Custody steps in the report do not link to `secure.html` (it has partner buttons). `VERDICT_REPORT_PARTNERS` stays off. RU and UK strings are AI translations; `i18n-tools/verdict-landing/build_lite_lang.py` stops on untranslated strings, so `ru/` and `uk/verdict.html` were edited by hand and `lite.ru.json` / `lite.uk.json` updated. Left for the lawyer: the custody table row "Fits when…", "should never come out of your reserve", the heading "3 areas to improve first". Not tested: a real Lite email, a paid report after a test payment, the PDF |
| `…/news.html`, `news/` | Virtuse Brief (issues in `news/issues.json`, `issues-sk.json`) |
| | New issue (as done for W48, 23 Nov 2026, "Bitcoin Just Bottomed" / "Bitcoin práve našiel dno"): publish the EN post (WordPress category 13) and the SK post (category 26, WPML language SK, "Connect with translations" to the EN post with "Make SK the original" unticked; REST: create with `url: …/sk/wp-json/wp/v2/posts?lang=sk`, then save once in the classic editor); clear the "Signature: …" captions that AI images carry. Then: top entry in `news/issues.json` (with `slug_sk`, `alt_url`, `facts`, `og_image`) and `issues-sk.json` (indent 2, `alt_url`, `en_slug`); cover `news/covers/brief-YYYYMMDD{,-768}.jpg` (1280×720) and `news/og/brief-YYYYMMDD{.jpg,-800.webp}`; static hero lead + first Newsletter card in `news.html`; `i18n-tools/set_news_og.py` (then put the generic og:title/twitter:title back), `seo-ops/news_jsonld.py`, `i18n-tools/build_brief_sk.py` (only once the SK entry exists, otherwise it mixes EN links with an SK title); bump `issues.json?v=` in `news/news.js` and `news.js?v=` on both pages. WordPress posts 15615 (EN) and 15618 (SK); story pages on virtuse.com answered 200 right after publishing. W48 live on production (PR #217 `aac68405d`, PR #218 `d330bb96b`, both md5-checked on production and staging 2026-11-22). Open: the EN and SK story pages do not carry the hreflang pair yet (expected from `slug_sk` on the next stories build, not checked); the midterm chart circles 2012, a presidential year (left as supplied) |
| | Brief line "Everything that moves Bitcoin, in one place. Free." (title, cards): `news.html`, `i18n-tools/build_brief_sk.py`, `related_hubs.py`, `about/*.json`, `stories-build/hubs.mjs`; SK cards link `sk/news.html` |
| | Logo animation (V-mark intro, `brand/virtuse-logo-loader-{dark,light}.{mp4,webm}`): plays once beside the Brief subscribe confirmation (`playMark` in `news/news.js`, PR #200) and while Verdict waits: once on the checking screen (step 6), looped above "Preparing your report" (`vMark` in `verdict-lite.js`, PR #202; now `verdict-lite.js?v=30`, which also carries the other session's analytics fix, and `.css?v=31`), and once above the code on the 10 `404.html` pages (inline script, PR #204). The videos are rendered on black and blended with `screen`; if a dark circle or halo shows, the blend sees no page behind it: on the 404 the blend and mask sit on the wrapper, in Verdict (whose screens have a transform) the wrapper gets the page colour as its own background (PR #206, live 2026-11-19: 5/5 files md5 = main on production, checked live in EN and SK on both waiting screens). Loaded only when needed, skipped with reduced motion. The page-blocking loader `brand/logo-loader.js` was removed (PR #198) and is unused; do not put it back as a full-screen intro. Emails: `news/brief-logo-anim-v1.gif` (426×52, plays once 1.3 s, ends on the normal logo) is the header of the EN + SK welcome emails (PR #209, Worker `2338621` deployed 2026-11-19, test emails to vasilisin@ OK); Outlook for Windows gets the static PNG via `<!--[if mso]>`. The Monday Brief is sent by the desk, whose template is not in the repo: the header snippet is in `email/README.md`, not applied yet. A changed GIF gets a new name (`-v2`), Gmail caches by URL |
| `…/stories/`, `sk/stories/`, `ru/stories/` | story pages built from WordPress |
| | `<title>` (PR #250/#252, live 2026-12-02, Ahrefs "Title too long"): story = `{WordPress title} | Virtuse`, or the entry in `stories-build/title-overrides.json` (≤ 60, `<title>` only; H1, og/twitter, JSON-LD keep the WP title); `seo-head.json` wins over both. Hubs: `STRINGS[lang].docTitle` for `<title>`, `title` stays for og/JSON-LD. Product titles live in `i18n-tools/<tool>/<lang>.json` `title`; those builders no longer reproduce `main` byte for byte, so patch the built `<title>` line too. New long posts need an override (none for "15 hours ago Bitcoin Skeptic…", waits for Ras). Author box (PR #247): `patchAuthorBox` in `hubs.mjs`; EN/SK rows without credential, other languages keep "10x HackerNoon Top Writer"; `applyStoryExtras` inserts the old links row only when a page has no `author-links` row (otherwise SK got two) |
| `…/bitcoin-whitepaper.pdf` | our copy of the Bitcoin whitepaper (same bytes as bitcoin.org/bitcoin.pdf, md5 `d56d71ec…`), linked from the first card of `/ecosystem/what-is-bitcoin/` in 10 languages (`url` in `seo-build/data/ecosystem.json`, absolute because the card prints the host). The server `.htaccess` sends `X-Robots-Tag: noindex` for this one path so the copy does not compete with the original; live since 2026-11-19. `node seo-build/ecosystem.mjs` resets the sitemap `lastmod` of every ecosystem page: restore `sitemap.xml` and set the date only on the pages that changed |
| `…/bitcoin-dca-calculator/` + 9 language folders, `dca-calc.js` | DCA calculator (seo-build pages, tool layout: `dcaTool()` in `generate.mjs` + `tool` branch in `lib/html.mjs`): hero, input panel with sliders and result panel laid out like Stacking Strategist (its measured styles are copied into `DCA_CSS`; shared hero, how-it-works, FAQ accordion and related cards come from site-v2.css; how/related texts are read from `i18n-tools/stacking/<lang>.json`), partners with an automatic purchase, table by starting year, summary box (first sentence rewritten from live data), then the older fee section. `dca-calc.js` is one renderer for both sides: `dcaBlock()` in `seo-build/generate.mjs` runs it in Node, the browser runs it again on `data/btc-monthly-returns.json` (raw GitHub first). Static numbers come from the frozen `seo-build/data/dca-snapshot.json` so the generator stays deterministic for CI: after a month closes run `node seo-build/update-dca-snapshot.mjs`, then generate. Texts in `seo-build/data/dca-history.json` (10 languages); its `auto.rows` lists only partners whose own pages describe a recurring purchase (checked 2026-11-20: 21bitcoin, Bybit EU, Invity, Kraken; Crypto.com left out, EEA not confirmed) and computes fees per year only where a fee is published (21bitcoin). Tool card on the 10 `bitcoin-data.html` pages was inserted by hand (the hub builder no longer reproduces en, sk, uk); the builder and `c_dca*` keys carry it. Merged as PR #211 (main `1ab5fcb16`) and live on production since 2026-11-20 (Ras ran `deploy_site.sh 6224701ee 1ab5fcb16`, DEPLOY OK 22 files; checked live on the SK page: live data, sliders, currency switch, partner links). Open: lawyer's view on a historical result next to partner links, native review of the 9 translations |
| `…/creators.html`, `sk/creators.html`, `creators/kit/` | Creators program, phase 1 (PR #216, main `9338d6a63`, live 2026-11-23: Ras ran `deploy_site.sh 9338d6a63^ 9338d6a63`, 52/52 md5 on production). Page for creators: embed kit (Fee Index, Bitcoin vs Gold, Asset Returns embeds with copy code), 16 share graphics, guest-column offer, Ecosystem listing, "Verdict share (coming)". Built by `i18n-tools/creators/build_creators.py` (texts `en.json`, `sk.json`); graphics by `render_kit.py` from the data files at render time (Bitcoin vs gold = 10 years total and per year, Ras 23 Nov; monthly = current month since 2010). Linked from About (EN, SK) and the Ecosystem hub + Promote page (10 languages). Apply button is a `mailto:` until a Worker form exists. Baseline numbers in `seo-ops/creators-baseline.csv`. Next: phase 2 (Brief referrals: double opt-in, Turnstile, `?ref=` in the Worker first), phase 3 (Verdict revenue share after lawyer and accountant). Separate task handed to Mykyta: builders no longer reproduce ~154 pages (legacy 93, loan/stacking/partner-finder/tax-agent 10 each, bots/buy/lending/mining/secure/treasury/tax 3 each), audit script + sync |
| `…/site-v2.css`, `site-v2.js` | shared design; pages load them with `?v=` |
| `…/data-freshness.js` | stale-data note (`VBFresh.show(anchor, asOf, {days, lang, compact, kind})`): one visible line above data older than 3 days (5 on the ETF and equities-correlation charts, 14 on the funds page with `kind: 'funds'`) or without a date; Slovak dates in words; today in Europe/Bratislava; EN + SK text only, other languages show nothing. Loaded by asset-returns and btc-monthly-returns (EN/SK; `build_legacy.py` keeps this one external tag from `legacy/src`), bitcoin-vs-gold (10 languages), bitcoin-data, the chart pages of `btc-charts.js` and realized-price, funds-vs-bitcoin (EN/SK), both embeds (compact inline note) and the Brief (By the numbers). Test hook on staging/localhost: `?fresh_shift=5`. The Brief dateline `<time id="todayDate">` is empty and `hidden` in the static HTML; `news.js` fills it and `build_brief_sk.py` empties a dated one. `i18n-tools/build_brief_static.py` refreshes the static hero and "Latest issue" card from `stories/` and `news/issues.json` (EN, then SK). Reports: `audits/data-freshness-2026-11-26.md`, `audits/data-freshness-2026-12-29.md`. Option C (Ras, 2026-11-26): Dataset `contentUrl`, `llms.txt` and glossary sources point to GitHub main, not `virtuse.com/data/`; keep it that way in builders and new pages. |
| `…/btc-weekly.js`, `i18n-tools/ma-200w/build.mjs` | 200 WMA and Rainbow Chart (10 languages) since 2026-12-30: weekly Sunday closes and the 200-week average from `data/realized-price.json` (CoinMetrics, daily since July 2010), not from Binance, whose robots.txt blocks Googlebot (Google rendered the average as a dash). Texts in `i18n-tools/data/wma200.json`. The builder writes the dated static figures, the table of periods below the average and the script into the built page and its `legacy/src` copy; run it before a deploy to refresh the figures (`--check` ignores them). Never call an API that blocks Googlebot for a figure a page is about: check the live test in Search Console, "Page resources" |
| `…/i18n-tools/cfo_link.py` | one line with a link to Virtuse CFO under seven charts (after the Brief form, runs in `finalize()`), on the tax hubs and `/sk/bitcoin-dane/slovensko/` (`seo-build/data/cfo-link.json`, `--export`). `data-cta="sophie_…"` is counted by the GTM CTA trigger |
| `…/i18n-tools/chart-texts/` | Texts, history tables and FAQ below the charts on 15 German and Polish chart pages (since 2026-12-31): `de.mjs`, `pl.mjs`; `facts.mjs` computes every figure from `data/*.json` and stops when a sentence stops being true; Fear & Greed history is a dated snapshot. `node i18n-tools/chart-texts/build.mjs [page] [--check]` edits the built page and its `legacy/src` copy. Nothing runs it automatically: run it after a month closes (`btc-monthly-returns`) and before a deploy to refresh the dated 200 WMA and rainbow sentences. `de/btc-dominance.html` has its own hand-written text |
| Slovak Bitcoin tax page `sk/bitcoin-dane/slovensko/` | Own body since 2026-12-31: `seo-build/lib/sk-tax-guide.mjs` + facts, sources and its own `checked` date in `seo-build/data/sk-tax-guide.json`; bands from `tax-rules.json`. The other nine languages still use `tax-sources.json`. Do not re-run `i18n-tools/tax-calculator/build_tax_calculator.py` as is: it drops its sitemap block and is behind the live calculator pages |
| Page about the closed exchange (EN + SK) | `i18n-tools/exchange/` → `virtuse-exchange.html`, `sk/virtuse-exchange.html`; head, nav and footer come from `operator.html`, re-run after a change there. The same fact is in the homepage Organization JSON-LD (`home/build_lang.py` `LD_DESC`) and `llms.txt` |
| `…/cookie-consent.js` (first block) | takes `utm_*` off links to our own host on click and pushes `internal_click` (`link_source`, `link_medium`, `link_campaign`, `link_content`, `link_path`), so a menu click no longer starts a new GA4 session source. GTM needs a tag for `internal_click` to see it in GA4. The Partner Finder bubble opens with `?embed=launcher`. Partner links then carry `utm_medium=page` instead of the place the visitor came from |
| `…/i18n-tools/` | builders; `<page>/<lang>.json` hold the translations |
| `cloudflare-worker/src/features/<name>/` | one folder per route; `test/` has the tests |
| `cloudflare-worker/src/features/data-freshness/` | daily data check, run by the existing cron next to `brief-health` (unchanged) and by `.github/workflows/data-freshness.yml` (read-only, daily 07:30 UTC + manual, red run on a problem, sends nothing). All daily files on GitHub against the limits in `DAILY_FILES` (`checks.js`, the one place for them: 2 days, 5 for the ETF and equities files, 92 for the monthly US M2, commodities by `generated`), `funds-vs-bitcoin.json` ≤ 14 days, Pulse, production copy as a note. A new `data/*.json` in `asset-returns.yml` or `commodities.yml` needs a limit there, a test checks it. `asset-returns.yml` also refreshes the saved Pulse `news/news-pulse.json` (`scripts/pulse-fallback.mjs`) and ends red when any build failed, after publishing the good files (Ras chose option C on 2026-11-26: `virtuse.com/data/` is "last deployed", nothing should read it; `CHECK_PROD_COPY` "1" would make its lag a problem). Email only to `DATA_ALERT_TO` = vasilisin@virtuse.com, no fallback. The production Worker runs the November version since 16 December 2026; the limits above need the next Worker deploy. Report: `audits/data-freshness-2026-12-29.md` |
| `cloudflare-worker/src/features/cfo-ask/` | `POST /cfo/ask`, AI answers for the CFO app (PR #221, merged 2026-11-26). Questions are answered on the device first (`cfo-app/src/core/ask.ts`); advice questions are refused there and again in the Worker before any model call; only unknown questions go to the model with rounded totals (`cleanContext` whitelist). The answer is marked as AI (`X-AI-Generated`). On staging only: `CFO_ASK_ENABLED` "1", `CFO_ASK_MONTHLY_CAP_EUR` "10", `CFO_ASK_PER_IP_DAY` "30" (400 only for the eval on 2026-11-26; back to 30 in `4b32912`, staging Worker `d613a1bd` deployed by Ras the same day, `/version` = `4b32912`). Production has it off. Eval `cloudflare-worker/cfo-eval/` (248 cases, `--live --worker --yes` asks the staging Worker, which holds the key): 246/248, the two tax-adviser referral answers fixed and rechecked 5/5. The chat `!` input cannot read hidden input, so a key typed there arrives empty: run key-based commands through the staging Worker or in Terminal.app. Eval of 2026-12-02 after PR #242: 273 cases (new groups `edge` = judgement questions that must be declined, `edge_ok` = neutral twins that must be answered), 273/273 on staging, results in `cfo-eval/results-worker-2026-12-02.json`; nobody has read the 145 model answers by hand. For an eval raise the limit without touching the config: `npx wrangler deploy --env staging --var CFO_ASK_PER_IP_DAY:400`, then a plain `npm run deploy:staging` puts 30 back. Until `feat/cfo-bank-link` is merged, a staging deploy from main must keep its fix: `git checkout 9f177722f -- cloudflare-worker/src/features/cfo-bank/domain.js` before the deploy, restore after. Open: anonymised XTB/IBKR/T212 exports, the tax adviser on FIFO and on the model's statement that the SK filing deadline can be extended |
| `cloudflare-worker/src/features/cfo-bank/` | `POST /cfo/bank/{banks,start,session,data,end}`: read-only bank connection for the CFO app through Enable Banking (PSD2 account information), PR #224 (merged 2026-11-30, `e161d97`). The Worker signs each call with an RS256 JWT (`infra/enable-banking.js`, signing in `shared/crypto.js`) and stores nothing; the session id lives only in the encrypted profile, balance and booked transactions of the last 90 days pass through in memory (`cfo-app/src/core/bank-link.ts`, `BankConnectBox` on the Data page, return handled in `App.tsx`). Enable Banking SANDBOX application "Virtuse CFO (staging)", id `f0c1080a-f860-4337-950f-c94fe06f5ed9` (var `EB_APP_ID`), redirect `https://staging.virtuse.com/cfo/`, account and login vasilisin@ (Ras). Private key: secret `EB_PRIVATE_KEY` (--env staging), put in from `~/Documents/keys/f0c1080a-….pem` by Ras; never read it. `CFO_BANK_ENABLED` "1" on staging only, production off. Tested 2026-11-30 in Chrome with Mock ASPSP (needs Ras signed in to enablebanking.com; accounts are set in its Control Panel → Mock ASPSP): an EUR, date-shifted copy of Enable Banking's synthetic `DK-Danske_Bank-synthetic-1.json` gave balance 13 066,20 € and 145 transactions, shown in Transactions → Bank and as cash on the overview (staging Worker `9f17772`). Clicking "Continue authentication" accepts Enable Banking's terms: ask Ras first. Do not reload the bank's page mid-login (Enable Banking then fails with "Error while updating authentication status"). Non-EUR accounts are skipped. Open before real accounts: privacy text (lawyer), a production application (contract, company check), switch off Payment Initiation in the app settings |
| `cloudflare-worker/src/generated/` | built from `seo-build/data`, `email/`, `data/`; committed |
| `seo-build/data/` | tax, fee and partner facts (one source for pages, tools and the Worker) |
| `seo-ops/` | redirects, `.htaccess`, sitemap and Search Console scripts, WordPress plugins |
| `email/` | welcome and waitlist email templates |
| `legal-archive/<date>/` | frozen copies of terms, privacy and withdrawal per `TERMS_VERSION` |
| `audits/` | audit reports |
| `.github/workflows/` | data jobs, Stories build, CI checks (no workflow deploys production) |

## Branches & deploy

- `main` is the source of truth and equals production once Ras has deployed.
- `gh-pages` is staging. It can carry unmerged work from other sessions, so compare it with
  `main` before copying files onto it, and patch files in place when they differ.
- Work on a branch (`feat/…`, `fix/…`, `seo/…`), put it on staging, open a PR into `main`.
  This Mac has no `gh`; PRs are opened through the GitHub REST API with the keychain token.
  When the keychain has no token (2026-12-02): push over SSH
  (`GIT_SSH_COMMAND="ssh -i ~/.ssh/virtuse_mac -o IdentitiesOnly=yes" git push
  git@github.com:Virtuseeee/Virtuse-5.0.git <branch>`) and open the PR in Ras's Chrome from
  `compare/main...<branch>?expand=1&title=…&body=…`.
- The OneDrive checkout is hundreds of commits behind `main`. Work in a fresh worktree of
  `origin/main` (`git worktree add --detach <dir> origin/main`); never `git stash` there.
- `~/virtuse-deploy-main` is a worktree of the OneDrive repo, so git reads its objects from
  OneDrive. When those files are not downloaded, `git log`/`git show` fail with "mmap failed:
  Operation timed out"; read the working files instead and retry later.
- `i18n-tools/legacy/build_legacy.py` and `i18n-tools/btc-returns/build_returns.py` no longer
  reproduce the committed pages (homepage chrome drift: a `brief-d-cta` aside, the nav badge
  class, the Brief image). Copy only the regions you changed into the built page, or settle
  the drift first. The data Action runs `build_returns.py --monthly` on the 1st of the month
  and will bring that drift into the returns pages; `i18n-tools/home/build_lang.py` stops on
  untranslated strings, so the 10 homepages are edited by hand.
- Order when both change: Worker first, then site. When a `?v=` file changes, bump `v` on
  every page that loads it (those files are cached for a year).
- After a deploy, compare md5 of the changed files on staging and production with the repo.
- Blog posts: Ras signs in to blog.virtuse.com in the Chrome tab inside the Claude tab group;
  upload media and create a draft with `wp.apiFetch` from `wp-admin/post-new.php?lang=<sk|en>`
  (wait ~2 s after load), clear image captions, save once in the classic editor, publish only
  after his yes. Then `node stories-build/build.mjs` in a worktree of `origin/main`, push, and
  Ras runs `SFTP_USER=admin.virtuse.com bash deploy_site.sh <from> <to>` in Terminal.app
  (`admin.virtuse.com` is the SFTP login on MACBOOK-PRO-6). `-mkdir … Failure` lines are
  harmless when the folder exists. Example: SK post 15673, 2026-11-30.
- Some pages and data are also changed outside this repo's sessions (the Brief desk, the
  daily data Actions, the Stories Action): `git fetch` and check production before editing
  `news.html`, `news/` or story output.

## Rules

1. **Staging PR only.** Never merge to `main`, never deploy. Production goes only through
   Ship after Ras's explicit "áno" in his own words. An old or general go-ahead does not count.
2. **Never publish, post or send anything** (X, WordPress, newsletter, email) without Ras's
   explicit yes.
3. **Test emails only to vasilisin@virtuse.com.**
4. **Never fabricate numbers, quotes or sources.** A figure on a page must match its source;
   mark what you do not know as unknown.
5. **Footer**: "© 2018–2026 Virtuse Wealth Management, a.s."
6. **Keep the GTM/GA4 consent setup, hreflang, canonicals and SEO titles** unless the task is
   about them.
7. **Do not change Verdict scoring, prices or legal disclaimers** without explicit
   instruction. The scoring rules exist twice (`verdict-lite.js` and
   `cloudflare-worker/src/features/verdict-lite/rules.js`); a test keeps them equal.
8. **Secrets**: never print, commit or paste a key, token or password. Ras types passwords
   into his own terminal and rotates keys himself; if you find one, report file, line and
   commit and say "rotate".
9. **No advice wording.** Virtuse does not recommend buying, selling, borrowing or a partner
   (MiCA). Partner links carry `rel="sponsored noopener"` and the referral note.
   Since 2026-12-02 this also covers judging a person's situation and anything built from
   their answers: no "too much", "adequate", "you should", no order of steps, no partner
   link prefilled from answers, no threshold presented as recommended. Show the number and
   let the person decide. Background: a working memo for the lawyer on MiFID II and MiCA
   (ESMA_QA_2882 of 18 June 2026 reads MiCA advice wider than MiFID advice). It is not legal
   advice, the lawyer has not confirmed it, and it is not in this public repo (Ras has
   `handovers-out/fable-mifid-zuzene-20261202/`). Never write that something is safe or needs
   no licence. PRs #241 to #243 are on main and staging; production waits for Ras
   (`deploy_worker.sh`, then `deploy_site.sh`).
10. **Tax and fee facts** come from `seo-build/data/` and the partners' own pages. A change
    there means regenerating the pages, the tool modules and the Worker data together.
11. **Edit the source, not only the output.** Most pages are built; after a hand edit update
    the builder's JSON or run its back-sync, or the next rebuild reverts it.
12. **Report honestly.** Say what was checked and how, what was not checked, and what failed.

## Language

- **Slovak**: human and concrete, vy-form, no consulting or AI tone. No abbreviations
  (write "miliarda", "milión", "napríklad", never "mld.", "mil.", "napr."). No dotted ordinal
  numbers ("16. novembra" is a date and fine; "1. krok" is not, write "prvý krok"). No Czech
  word forms ("zadarmo", not "zdarma"; "odliv", not "odlev"). No em dashes in prose. The
  product is "Verdict"; self-custody is "vlastná úschova"; a Bitcoin-backed loan is "pôžička
  so zábezpekou v Bitcoine".
- **English**: plain and natural. Short sentences, no hype, no superlatives without a source.
- **Other languages**: follow each language's `i18n-tools/<page>/<lang>.json` and the notes
  in `i18n-tools/README.md` and `TRANSLATION-SYSTEM.md`; legal pages sell only in EN and SK.
- Reports for Ras are in Slovak; code, comments, commit messages and this file are in English.
