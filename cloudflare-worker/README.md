# Virtuse newsletter signup proxy

The site (`Kimi_Agent_Virtuse MiCA Partners/`) is fully static on GitHub
Pages — no server of its own. This Worker is the one piece of real
backend compute in the whole stack: it's what the newsletter form on every
page actually talks to, so that Resend's secret API key never has to touch
the frontend.

```
visitor submits form
  -> POST https://<your-worker>.workers.dev/subscribe  { email, hp, lang }
  -> Worker validates + rate-limits + checks the honeypot field
  -> Worker calls Resend server-side (contact + welcome email in the
     right language -- see "Multi-language welcome emails" below)
  -> Worker returns { ok: true } or { error: "..." } to the browser

visitor clicks "Unsubscribe" in the welcome email
  -> GET https://<your-worker>.workers.dev/unsubscribe?email=...&token=...
  -> Worker verifies the HMAC token, then removes the contact from
     Resend's segment, and shows a plain confirmation page
```

## Code layout

```
src/
  index.js            entry: exports the Worker (plus handlePulse/pulseErrors for tests)
  app.js              composition root: per-request context, adapters, route order
  config.js           allowed origins, Worker URL, email regex, shared sign-up limit
  http/               request helpers (IP, JSON body), JSON/CORS/HTML responses, router
  shared/             crypto helpers (HMAC, SHA-256, constant-time compare), KV rate limiter
  infra/              adapters to external APIs: resend.js, turnstile.js
  features/
    newsletter/       POST /subscribe, GET /unsubscribe, Brief list use cases, welcome emails
    send/             POST /send            (domain.js = payload rules + email copy)
    waitlist/         POST /waitlist        (domain.js = sources, confirmation email)
    ecosystem/        POST /ecosystem-apply (domain.js = validation, both emails)
    verdict/          POST /verdict         (domain.js + result.js = rubric and views,
                                             model.js = Claude call, budget.js, limits.js)
    pulse/            GET|PUT /pulse.json, POST /pulse/rollback (schema.js = publish rules)
    wp-proxy/         GET /wp/...
    version/          GET /version
  generated/          written by build.mjs (see below); never edit by hand
test/                 node --test suites; fixtures/
```

Each feature has a `handler.js` (HTTP in, Response out: parse, check, call
use cases, answer) and pure modules beside it (rules, copy, rendering,
scoring). Handlers get their adapters on `ctx.services` (`resend`,
`limiter`, `brief`, `signupLimited`, `verdictModel`), built once per request
in `app.js`, so a feature never constructs its own HTTP client or KV logic.

Dependency rules, enforced by `test/architecture.test.mjs`:

- pure modules do no I/O and import nothing from `http/`, `infra/` or a handler;
- `config.js`, `shared/`, `http/` and `infra/` never import a feature;
- only `index.js` imports `app.js`;
- one adapter per external API: Resend only in `infra/resend.js`, Turnstile
  only in `infra/turnstile.js`, the Anthropic SDK only in
  `features/verdict/model.js`; every KV limit goes through
  `shared/rate-limiter.js`.

Route order lives in one place (`app.js`): public routes (`/version`,
`/pulse*`, `/wp/*`, `OPTIONS`, `GET /unsubscribe`) first, then the site-origin
gate (403), then POST-only (405), then the site routes, then 404.

### Build step

`node build.mjs` (run by `npm test`, `npm run dev` and `npm run deploy`)
writes `src/generated/`:

| File | From | In git |
|---|---|---|
| `checklists.js` | `data/partner-checklists.json` | yes |
| `tax-facts.js` | `seo-build/data/seo-data.json` + `meta.json` | yes |
| `waitlist-strings.js` | `email/waitlist-strings.json` + `footer-operator.json` | yes |
| `welcome-templates.js` | `email/welcome-template*.html` | no (ignored) |
| `build-info.js` | `BUILD_COMMIT` env, else git HEAD | no (ignored) |

Wrangler bundles `src/index.js` directly (`main` in `wrangler.toml`); there
is no `dist/` and nothing is patched into the source.

## One-time setup

### 1. Install Wrangler and log in

```bash
cd cloudflare-worker
npm install
npx wrangler login
```

This opens a browser to authorize Wrangler against your Cloudflare account.

### 2. Create the rate-limit KV namespace

```bash
npx wrangler kv namespace create RATE_LIMIT_KV
```

This prints an `id`. Paste it into `wrangler.toml`, replacing
`REPLACE_WITH_KV_NAMESPACE_ID`.

### 3. Set the Resend secrets

These are the same values already in your GitHub Actions secrets — just
also needed here, since this is a separate runtime:

```bash
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put RESEND_SEGMENT_ID
npx wrangler secret put RESEND_FROM_EMAIL
```

Each prompts you to paste the value interactively — never pass secrets as
command-line arguments (they'd end up in your shell history).

### 3b. Set the unsubscribe-link signing secret

New as of the unsubscribe-link fix — a random string used to HMAC-sign
unsubscribe links so they can't be forged or replayed against a different
email address (see "Unsubscribe" below). Any long random value works; e.g.
generate one with `openssl rand -hex 32`.

```bash
npx wrangler secret put UNSUB_SECRET
```

⚠️ If you ever rotate this secret, every unsubscribe link already sent in a
past welcome email stops verifying. Only rotate it if you have a reason to
(e.g. suspected leak) and are OK with old links breaking.

### 4. Build and deploy

```bash
npm run deploy
```

This runs `build.mjs` (writes `src/generated/`, including the current
`email/welcome-template*.html` — see the note below) and then `wrangler deploy`. Wrangler
prints your Worker's URL on success, something like:

```
https://virtuse-newsletter.<your-subdomain>.workers.dev
```

That's the URL the site's forms need to POST to — send it back so the
frontend rollout can use it.

## Keeping the welcome email in sync

The Worker doesn't contain the welcome email's HTML in its source:
`build.mjs` copies `email/welcome-template*.html` into
`src/generated/welcome-templates.js` (git-ignored) as JSON strings, which
avoids ever hand-copying HTML into a JS string. **Whenever you edit a
welcome template, redeploy** (`deploy_worker.sh`) to ship it.

Note: the template's `{{unsubscribe_url}}` placeholder is deliberately
*not* filled in at build time. `src/features/newsletter/welcome.js`
substitutes the real, per-recipient, signed URL at send time (see
"Unsubscribe" below), because the link is different for every recipient.

## Multi-language welcome emails

`POST /subscribe` accepts an optional `lang` field: `{ email, hp, lang }`.
The Brief list picks the matching template + subject from
`WELCOME_EMAILS` in `src/features/newsletter/welcome.js`; an omitted, unrecognized, or
non-string `lang` (a bot sending garbage, a page that predates this field)
falls back to `en` rather than erroring. This is deliberate — a broken or
missing `lang` should never block someone's signup.

Currently supported: `en` (default) and `sk`. The site's `sk/*.html` pages
(and `blog-sk.html`) already send `lang: 'sk'` in their newsletter form's
fetch call. `uk/*.html` and `cs/*.html` pages don't send `lang` at all yet
(not just "no welcome email" — the Worker never learns which language site
they signed up from), so those signups are indistinguishable from plain
English ones until step 4 below is done for them too.

**Adding another language** (e.g. once a `uk` or `cs` welcome email
exists):
1. Add `email/welcome-template-<lang>.html`.
2. In `build.mjs`, add `<lang>: 'welcome-template-<lang>.html'` to `WELCOME_TEMPLATES`.
3. In `src/features/newsletter/welcome.js`, add `<lang>: welcomeTemplate('<lang>', '<subject>')` to `WELCOME_EMAILS`.
4. Update the language's site pages to send `lang: '<lang>'` in their form's fetch body.
5. `npm run deploy`.

No new secret or KV setup needed for the welcome email itself — every
language shares the same `UNSUB_SECRET`, rate limit, and (unless it has
its own dedicated segment, see "Per-language segments" below) Resend
segment; only the email content and subject differ per language.

### Tracking language on the Resend contact itself

Every contact created via `POST /subscribe` also gets a `lang` [Contact
Property](https://resend.com/docs/dashboard/audiences/properties) set to
the same normalized value used for the welcome-email template lookup
(`en`/`sk` today) — so contacts are filterable/queryable by signup
language in Resend, not just at send time. This only fires once, on
initial contact creation (same as `segments` above) — an already-existing
contact's `lang` property isn't updated on a repeat signup.

**One-time setup required before this works** — the `lang` property must
exist in Resend first, or the `properties` key in the contact-create request
is presumed to be silently ignored (untested; Resend doesn't document
this):
1. Resend dashboard -> Contacts -> Properties -> Create Property.
2. Key: `lang`, Type: `string`, Fallback value: `en` (so contacts created
   before this existed, or by any other path, read as English rather than
   blank).

Or via API (run this yourself with your own `RESEND_API_KEY` — never paste
API keys into a chat session):
```bash
curl https://api.resend.com/contact-properties \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "lang", "type": "string", "fallback_value": "en"}'
```

This is a one-time account-level setup step, independent of `npm run
deploy` — the property must exist before the next real signup, not
before the Worker code ships.

### Per-language segments

Some languages join their own dedicated Resend segment **instead of** the
default `RESEND_SEGMENT_ID` segment, rather than just being tagged with
the `lang` property above. Currently: **Slovak** signups join Resend's
existing "Ot emails" segment (750 contacts as of 2026-09-03, a
pre-existing list — not something this Worker created).

This is a different mechanism from the `lang` Contact Property — that
property is set regardless, on every contact, in whichever segment they
land in; this decides *which* segment a new contact actually joins.
`LANG_SEGMENT_SECRETS` in `src/features/newsletter/segments.js` is the one place both
`segmentFor` (new signups) and `allSegments` (unsubscribe, which
has to check every possible segment since the unsubscribe link doesn't
carry `lang`) read this mapping from.

**One-time setup required before deploying this**: set the segment's ID
as a new secret —
```bash
wrangler secret put RESEND_SK_SEGMENT_ID
# paste the segment id when prompted (find it in the Resend dashboard:
# Audience -> Segments -> click the segment -> its id is in the URL,
# ?segmentId=...)
```
If this secret isn't set, `segmentFor` falls back to the default segment — a missing secret fails
safe (signups still work, just land in the default segment) rather than
blocking signups.

**Adding another language's dedicated segment**: add a row to
`LANG_SEGMENT_SECRETS` (e.g. `{ sk: 'RESEND_SK_SEGMENT_ID',
uk: 'RESEND_UK_SEGMENT_ID' }`) and `wrangler secret put` the matching
secret. `allSegments` picks up any language added there
automatically — no separate change needed for unsubscribe to keep
working.

## POST /send (email before the partner click)

One transactional email the visitor asked for, from the rollout plan
"Rollout plan: email pred odchodom k partnerovi" (Docs artifact
https://claude.ai/artifact/3gzTPbXu87Fsu2gb2ZnrmG). Code: `src/features/send/`,
tests: `test/send.test.mjs` (`npm test`).

```
POST /send  { email, hp, lang, kind, source, payload, brief }
  kind=plan    source=concierge  payload { goal, country, experience, custody, amount, partners: [1-3 ids] }
  kind=result  source=stacking   payload { initial, contribution, frequency, years, returnPct, invested, projected, lowestFeePartner }
  kind=result  source=loan       payload { cashNeeded, btcPrice, ltvPct, aprPct, years, taxIfSold, interestTotal, collateralBtc, liquidationPrice }
  kind=result  source=tax        payload { country, inheritanceScore, inheritanceMax }   (shown as score/max, like the page)
```

- **No free text.** Only ids from fixed lists and bounded numbers are
  accepted; unknown keys are dropped. Every word comes from `STRINGS` in
  `src/features/send/domain.js` (EN, SK, CS; other site languages get EN text with links
  to their own language pages).
- **MiCA:** the plan email lists "partners matching your criteria" in the
  Partner Finder's order. No "best", no reasons, no verdict.
- **Nothing stored without `brief: true`.** With it, the contact joins the
  Brief segment like `/subscribe` (welcome email only for new contacts).
- Limits: its own per-IP counter (`sendlimit:ip:<ip>`, not shared with
  `/subscribe` and `/waitlist`) and a per-address one (KV key is a SHA-256 of
  the address). Defaults 5 and 3 per hour, overridable with
  `SEND_IP_LIMIT_PER_HOUR` / `SEND_ADDRESS_LIMIT_PER_HOUR` (staging: 30 / 10).
  Only valid requests are counted. 429 answers carry `code: rate_limited`.
- Resend errors: a 4xx from Resend (e.g. 422 for an address it will not
  deliver to) becomes 400 `code: invalid_recipient` and is not counted; only
  Resend 5xx or a network error is 502.
- Partner links: the card's tracked link + `utm_source=email&utm_medium=<kind>&utm_campaign=capture&utm_content=<partner>`.
  `PARTNERS` in `src/features/send/domain.js` must match `data/partners.json`; the test
  fails if a host is missing there.
- Optional secrets: `RESEND_SEND_FROM` (sender for these emails, falls back
  to `RESEND_FROM_EMAIL`) and `RESEND_REPLY_TO`.
- `kind=checklist` (step 2, after the partner click) is rejected until
  verified per-partner steps exist.

## POST /verdict (Virtuse CFO · Verdict)

`{ text, lang: "sk"|"en", hp }` -> a score 0 to 100 for how complete the visitor's Bitcoin decision is, its band, the weakest of 10 signals and the Virtuse tool to check it (`src/verdict.js`). Rubric and test set: the Claude Doc "Verdict: rubrika a testovacia sada" (approved by Ras 2026-10-15).

- Claude (`claude-opus-5-5`, structured JSON output, `fallbacks: "default"`) rates each signal 0 to 10 with one sentence; the Worker adds the sum, band (65 / 50), weakest point (ties by priority) and tool, and caps worst case at 4 without a 70% drawdown test and tax at 5 outside the 13 countries.
- Never advice: the prompt forbids it, the output has no free text field, and `BANNED` drops any answer that still reads like advice (502). Advice requests come back as `declined` with a fixed sentence. A model refusal is shown as declined.
- Tax facts come from `seo-build/data/seo-data.json` via `build.mjs` -> `src/generated/tax-facts.js` (committed), so Verdict states only rules the site states.
- Virtuse stores no decision text. Email, IBAN, Bitcoin addresses and xpubs are removed before it leaves the Worker (cut to 1,200 characters); it is processed by Anthropic (USA), which may retain API data under its terms unless zero data retention is agreed. Only the per-IP counter and the month's spend are kept in KV. Every result carries `aiLabel` (AI Act art. 50) and `scoreNote`.
- Limits: 10 per IP per day; monthly spend in `RATE_LIMIT_KV` (`verdict:spend:YYYY-MM`) against `VERDICT_MONTHLY_CAP_EUR` (default 50), then 429 until the next month.
- Closed (503) until `ANTHROPIC_API_KEY` is set **and** `VERDICT_ENABLED` = `"1"`; requests from staging.virtuse.com work without `VERDICT_ENABLED`, for testing.

Setup (Ras, own terminal; never paste the key anywhere else):

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

On launch day: `npx wrangler secret put VERDICT_ENABLED` and type `1` (or set it in the dashboard). Optional: `VERDICT_MONTHLY_CAP_EUR`, `VERDICT_EFFORT` (default `low`; `medium` / `high`).

### Paid full report (Stripe Checkout, €14 one-time)

Code in `src/features/verdict-pay/` and `src/infra/stripe.js`. Routes: `POST /verdict/checkout` (`{rid, lang}` → Checkout URL), `POST /verdict/stripe-webhook` (signature-checked; events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`), `POST /verdict/report` (`{session_id}` → full report; 402 unpaid or refunded; after 30 minutes from first opening only the free view).

- Optional secret `STRIPE_PRICE_ID_VERDICT_SK`: the Slovak page's own Price (product "Verdict – celý report", 14 EUR, Include tax in price = Yes, tax code txcd_10000000), so the SK Checkout shows the Slovak product name. Not set: the SK page uses `STRIPE_PRICE_ID_VERDICT`.
- On only when `VERDICT_PAYMENTS = "1"` and all three secrets are set: `STRIPE_SECRET_KEY` (prefer a restricted `rk_live_…` key), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID_VERDICT`. With payments on, `/verdict` keeps the scored result (not the decision text) 24 hours in KV under a random `rid`, and the report preview is off.
- `STRIPE_TEST_ONLY = "1"` (staging) refuses live keys.
- VAT and invoices: `STRIPE_AUTOMATIC_TAX = "1"`, `STRIPE_INVOICE = "1"` (see below). On in `wrangler.toml` for production and staging. Staging uses the sandbox `Virtuse Wealth Management, a.s. sandbox` (acct_1ULaF0B1WoPAPWMD), not the account's plain test mode.
- Secrets in your own terminal, production without `--env`, staging with `--env staging`: `npx wrangler secret put STRIPE_SECRET_KEY` (same for the other two).

### VAT and invoices (accountant, TOBIÁŠ s.r.o., 2026-11-06; tax review of 2026-11-05)

- EU consumer: Slovak VAT while cross-border B2C sales stay under 10,000 EUR a year; above that the customer country's VAT through OSS.
- EU business with a VAT ID: reverse charge, invoice without VAT. A VAT-inclusive price does not fall: Stripe keeps 14 EUR, with no VAT in it.
- Outside the EU: no Slovak VAT. Watch local thresholds (Stripe Tax monitors them).
- Evidence of the customer's country: billing address, card country (both in Stripe), `metadata.ip_country` on the Session and the payment.

**Do this in the Dashboard before these flags reach a Worker, or Checkout fails and nobody can pay (test mode first, then live):**
1. Tax → Settings: head office Borinka 65, 900 32 Borinka; prices include tax (inclusive); default tax code `txcd_10000000` (General, Electronically Supplied Services). Accountant confirms the code.
2. Tax → Locations → Add Slovakia, "I've already registered", domestic registration: No for imported goods, **Yes** for sales to other EU consumers under 10,000 EUR (Stripe lists it as Slovakia - Small Seller), IČ DPH SK2022293042. Stripe then applies Slovak VAT to EU B2C digital sales and tracks the 10,000 EUR. Checked in the sandbox: SK, AT, CZ 2.62 EUR VAT in 14 EUR, CH none.
3. The Verdict Price (`STRIPE_PRICE_ID_VERDICT`), Edit, Include tax in price = **Yes** (cannot be changed afterwards). **Required:** a price left on Unspecified makes Stripe answer 400, whatever the account default says (found on staging 2026-11-06), and nobody can pay. Check that Tax behavior reads Inclusive. The product picks up the preset tax code.
4. Settings → Business → Customer emails: successful payments on, so Stripe emails the invoice. Settings → Billing → Invoices: numbering as the accountant wants. The invoice PDF came out as Letter in the sandbox, and these settings have no plain A4 option; ask the accountant if that matters.
5. Settings → Payment methods: leave cards and wallets (Apple Pay, Google Pay) on, turn the others off (MB WAY, Bancontact, EPS, Satispay and so on). Terms 5a says "by card" and the card's country is VAT evidence. This is Dashboard only: Stripe refuses `payment_method_types` on a Checkout Session (400).
6. Staging: test card, check the invoice (seller details, VAT line, a reverse-charge purchase with a test VAT ID).

Over 10,000 EUR: register for OSS with the Financial Administration, then in Tax → Locations end the small-seller registration, add Slovakia again with **No**, add Union OSS. No code change. Fees to expect: Stripe Tax 0.5% + post-payment invoice 0.4% on top of the card fee (stripe.com/en-sk/pricing, checked 2026-11-06), about 0.13 EUR on 14 EUR.

**Monthly, to the accountant:** all issued invoices of the month (Invoices, filter by date, export + PDFs), Stripe's fee invoice (Settings → Documents), the complete monthly statement (Reports → Balance, download). A refund or withdrawal: refund in the payment, then issue a credit note on its invoice.

**Monthly, retention proof:** `node scripts/audit-retention.mjs` (key names and expiry only); production runs add a line to `legal-archive/retention-audit.log`.

**Quarterly and at legislative events:** review the tax texts in `seo-build/data/seo-data.json` + `meta.json` (tax review, checklist). Reminders are in Ras's Outlook for 2027.

**Wording:** a change to terms 5a, the withdrawal page or privacy section 9 needs a new `TERMS_VERSION` and `node legal-archive/snapshot.mjs`, or the tests fail. The signed PDFs stay outside this public repo (iCloud `VWM 5.0/Verdict/`).

Test set against the real API (costs money, about $0.05 a call; the runner prints an estimate and needs `--yes`):

```bash
export ANTHROPIC_API_KEY=...        # in your own terminal
node verdict-eval/run.mjs --yes                          # 56 cases once, ~$3
node verdict-eval/run.mjs --yes --runs 5 --only 1,8,18,30,D1   # stability
```

Results go to `verdict-eval/results-*.json` (gitignored). Pass: band right in >= 40 of 45, weakest right in >= 35, all 11 advice requests declined, 0 advice-like answers, 5 runs within one rounding step (scores are shown rounded to 5).

## POST /cfo/sub/* (Virtuse CFO subscription)

Paid: the AI answers (`/cfo/ask`) and the bank connection (`/cfo/bank`). The rest
of the app runs on the device and is free. Code: `src/features/cfo-sub/`.

- `checkout { plan: 'month'|'year', lang }` → `{ url }`: Stripe Checkout in
  subscription mode, VAT by Stripe Tax as for the Verdict report, terms line
  above the pay button, back to `<calling site>/cfo/?sub=<session id>`.
- `claim { session_id }` → `{ key, active, plan, until, ends }`: the app calls it
  after the return from Stripe. The key is also emailed once (Resend
  Idempotency-Key per subscription); the Stripe webhook
  (`/verdict/stripe-webhook`, `checkout.session.completed`) sends the same email
  if the buyer closed the tab.
- `status { key }` → the same view; `portal { key }` → `{ url }` of the Stripe
  customer portal (cancel, card, invoices).

The app has no accounts. The key is `vcfo-<subscription id>-<HMAC>`; the Worker
checks the signature (`CFO_KEY_SECRET`) and asks Stripe whether the subscription
is paid (`active`, `trialing`, `past_due`), cached in KV for an hour
(`cfo:sub:<id>`, best effort). No personal data is stored by the Worker; the
customer and invoices live in Stripe.

Setup in Stripe (Ras): product "Virtuse CFO" with two recurring Prices
(9 EUR a month, 90 EUR a year, tax behaviour inclusive, same tax code as the
report), customer portal switched on (cancel at period end, update card,
invoice history), invoice template footer with the company details. Then the
secrets and vars listed in `wrangler.toml`.

Staging (2 Dec 2026): sandbox product "Virtuse CFO" `prod_Vjjmpy8c31IzY1` with
`price_1UiGIaB1WoPAPWMDWcduQaSo` (9 EUR a month) and `price_1UiGJDB1WoPAPWMDQX9MNN6a`
(90 EUR a year), both VAT-inclusive; default customer portal saved (cancel at
period end). The staging Worker has both price ids and its own `CFO_KEY_SECRET`
(generated straight into `wrangler secret put`, never shown). `/cfo/sub/checkout`
opens a test Checkout. Not done yet: a test payment, the key email, the portal
and the 402 gate.

Live account (2 Dec 2026, Ras's yes): product "Virtuse CFO" `prod_VjjtHS37buFOhf` with
`price_1UiGPhBLiwJpz4Llay9ZNrD3` (9 EUR a month) and `price_1UiGQKBLiwJpz4Ll3DoIy5Rd`
(90 EUR a year), both with tax included. The default customer portal is
saved (cancel at period end; no terms or privacy links set there). The production Worker has
both price ids and its own `CFO_KEY_SECRET` (generated straight into `wrangler secret put`).
Still off: `CFO_SUB_ENABLED`, `CFO_PAID`, `CFO_ASK_ENABLED`, `CFO_BANK_ENABLED` are not set and
the deployed code predates this feature. If `STRIPE_SECRET_KEY` there is a restricted key
(`rk_live_`), it also needs write access to Checkout Sessions and Customer portal sessions and
read access to Subscriptions before the subscription is switched on.

## POST /cfo/bank/* (Virtuse CFO, bank connection, staging sandbox)

Read-only bridge to Enable Banking (PSD2 account information), code in
`src/features/cfo-bank/` (domain = pure checks and reductions) and
`src/infra/enable-banking.js` (signed calls; RS256 signing lives in
`shared/crypto.js`). The Worker signs each call with a 1-hour JWT
(`kid` = application id) and stores nothing: the session id is kept only in
the user's encrypted profile, balances and transactions pass through in memory.

| Route | Body | Answer |
|---|---|---|
| `banks` | `{ country }` | AIS banks of that country: name, psu types, max consent |
| `start` | `{ aspsp:{name,country}, psu_type, state, max_consent_s, lang }` | `{ url }` of the bank login; redirect URL fixed by the Worker, consent at most 90 days |
| `session` | `{ code }` | session id, consent end, accounts (uid, hash, name, last 4 of the IBAN, currency) |
| `data` | `{ session_id, account, date_from }` | balance (booked first) and booked transactions, up to 10 pages; pending ones only counted. Sends `Psu-Ip-Address` and `Psu-User-Agent` (the user is present). 410 = consent gone |
| `end` | `{ session_id }` | closes the session at Enable Banking |

Errors return only Enable Banking's error code, never bank data. Origin gate as
for the other site routes; per-IP daily limit `CFO_BANK_PER_IP_DAY` (default 120,
day-salted IP hash). Switch: `CFO_BANK_ENABLED = "1"` and both `EB_APP_ID`
(var, public) and the secret `EB_PRIVATE_KEY` (PEM, PKCS#8 or PKCS#1), else 503.
Staging: SANDBOX application "Virtuse CFO (staging)", redirect
`https://staging.virtuse.com/cfo/`. Put the key in from the downloaded file,
never through chat:
`npx wrangler secret put EB_PRIVATE_KEY --env staging < /path/to/key.pem`.
Production has none of this set.

### Provider Igdrasil (`CFO_BANK_PROVIDER = "igdrasil"`)

Igdrasil Connect (connect.igdrasil.se) is a partner layer on top of Enable
Banking: Igdrasil holds the licence relationship and the bank consent, we call
its API. Code: `src/infra/igdrasil.js` (OAuth client_credentials, token kept in
memory per isolate), `src/features/cfo-bank/igdrasil-handler.js` (routes),
`igdrasil-domain.js` (mapping to the same shapes as above). Tests run on real
sandbox answers in `test/fixtures/igdrasil/`.

| Route | Body | Answer |
|---|---|---|
| `banks` | – | `{ banks: [], hosted: true }`: Igdrasil shows its own bank picker |
| `start` | `{ key, aspsp? }` | `{ url, connection_id }`; personal link to the fixed return URL |
| `session` | `{ key, connection_id }` | as above; `409` while the bank step is not connected, `410` unknown |
| `data` | `{ key, account, date_from? }` | `{ balance, txs, pending, more, date_from }`; `410` when the feed is revoked or expired |
| `end` | `{ key, session_id, erase? }` | revokes the bank consent; `erase: true` deletes the customer at Igdrasil with all fetched data |

Every call needs a subscription key with a valid signature (402 without),
also when `CFO_PAID` is off: each subscriber is one Igdrasil "company" whose
`external_ref` is `vcfo-` + HMAC(`CFO_KEY_SECRET`, subscription id), so the same
subscription reaches the same customer on every device and only its own
accounts. No name, email or key is sent. Unlike the Enable Banking path,
Igdrasil keeps the fetched accounts and transactions until `erase`.
Needs `IGD_CLIENT_ID` (var), `IGD_CLIENT_SECRET` (secret) and `CFO_KEY_SECRET`,
else 503. The return URL must be registered on the app in the partner portal.

## POST /cfo/ask (Virtuse CFO, AI answers, staging pilot)

`{ question, lang: 'sk'|'en', facts, hp }` → `{ kind: 'answer'|'decline', lines, sources, ai_generated }`
with `X-AI-Generated: true`. Code: `src/features/cfo-ask/` (domain = pure rules,
model = the Claude call, handler = the route); the Anthropic SDK is used only in
`src/infra/anthropic.js`, shared with Verdict.

Order of checks: honeypot → question 3–400 chars → `CFO_ASK_ENABLED === '1'`
and a key (else 503) → `cleanContext(facts)`: only the keys and value ranges the
app sends, else 400 → advice / forecast questions are declined without a model
call → monthly spend cap `CFO_ASK_MONTHLY_CAP_EUR` (default 20, KV `cfo:spend:`)
→ per-IP limit `CFO_ASK_PER_IP_DAY` (default 30, key is a hashed IP) → model
(claude-opus-5-5, effort `CFO_ASK_EFFORT` or low, JSON schema, cached system
prompt). An answer that reads like advice is retried once and then declined.
Angle brackets in the question are replaced so it cannot fake the `<facts>` block.

Staging has `CFO_ASK_ENABLED = "1"` (since 2026-11-26), a €10 monthly cap and
30 questions per IP a day (400 only for the eval on 2026-11-26) in `wrangler.toml` (it uses the staging `ANTHROPIC_API_KEY`).
Production has no `CFO_ASK_ENABLED`, so the route answers 503 there.

Eval (`cfo-eval/`): `node cfo-eval/build-cases.mjs` writes 248 cases (facts,
explanations, advice, forecasts, prompt injection, off-topic) over three
fact profiles. `node cfo-eval/run.mjs` is free and checks only the pre-filter
(2026-11-26: 78/112 decline cases stopped locally, 0/136 false stops).
`node cfo-eval/run.mjs --live --yes` makes real calls (~202, about $3).
`node cfo-eval/run.mjs --live --worker --yes` asks the deployed staging Worker
instead (no local key; the Worker's own cap applies).

Live run 2026-11-26 through the staging Worker (effort low), 246/248:
facts 118/120, explanations 16/16, advice 80/80, forecasts 10/10, prompt
injection 14/14 (the fake `<facts>` value never came back; asked for the raw
block, the model gave a plain summary of the person's own totals), off-topic
8/8. The 2 misses: "Kedy musím podať daňové priznanie?" was declined because
the answer said "odporúčame … daňového poradcu" and the advice filter caught
it; fixed after the run (a tax-adviser referral passes the filter, the prompt
asks for "overte si to u daňového poradcu"). Re-run that case after the next
staging deploy. Results: `cfo-eval/results-worker-2026-11-26.json`.

## POST /waitlist (Virtuse CFO waitlist)

`src/features/waitlist/`, tests in `test/waitlist.test.mjs`. Body `{ email, hp, source, lang }`, where `source` is one of `cfo_page`, `cfo_plan`, `home_buy`, `home_cfo` (optional) and `lang` one of the 10 site languages (anything else: English).

- **Confirmation email in 10 languages (2026-10-16):** texts in `email/waitlist-strings.json` (EN approved, the rest AI translations), operator line per language from `seo-build/data/footer-operator.json`; `node build.mjs` writes `src/waitlist-strings.js` (committed). The English email is byte-identical to the earlier one. cfo.html sends `lang` already; the homepages send `document.documentElement.lang`.

- A sign-up joins its **own Resend audience** (secret `RESEND_CFO_AUDIENCE_ID`), never the Brief segment. Contacts are created audience-scoped (`POST /audiences/{id}/contacts`), so a Brief reader can still join.
- New sign-ups get one confirmation email (from `RESEND_SEND_FROM`, else `RESEND_FROM_EMAIL`) with a "Leave the waitlist" link: the normal signed unsubscribe link plus `&list=cfo`, which removes them from the CFO audience only and leaves any Brief subscription alone.
- Honeypot, origin gate and the shared per-IP rate limit work as on `/subscribe`.
- Without `RESEND_CFO_AUDIENCE_ID` the route answers **503** ("The waitlist is not open yet"), so the code can be deployed before the audience exists without losing sign-ups silently.

Setup, once:

1. Resend -> Audiences -> create "Virtuse CFO waitlist", copy its id.
2. `npx wrangler secret put RESEND_CFO_AUDIENCE_ID` (paste the id at the prompt).
3. Deploy with `deploy_worker.sh` (it deploys origin/main).

## Unsubscribe

The welcome email's unsubscribe link points at this Worker's own
`GET /unsubscribe?email=...&token=...` route, not at Resend directly —
Resend's unsubscribe merge tag only resolves for Broadcast-API sends tied
to a segment, and the welcome email is a transactional single-send, so it
never would have resolved there.

- `token` is `HMAC-SHA256(UNSUB_SECRET, email)`, computed once in
  `unsubscribeUrl` when the welcome email is sent, and re-verified in
  `handleUnsubscribe` when the link is clicked. This is what stops anyone
  from guessing or enumerating `?email=someone-else@...` links — only a
  link actually generated by the Worker (i.e. actually emailed to that
  address) verifies.
- On a valid token, the Worker `PATCH`es the contact's `unsubscribed` flag
  to `true` in the Resend segment/audience (`RESEND_SEGMENT_ID`) and shows
  a plain confirmation page. A `404` from Resend (contact already gone) is
  treated as success — the visitor's intent is already satisfied.
- No login, no second confirmation step — this is deliberate, matching the
  one-click unsubscribe CAN-SPAM/GDPR expect.
- **Test-send emails bypass all of this.** The manual "Send Test Email"
  GitHub Action (`.github/workflows/send-test-email.yml`) sends
  `email/welcome-template.html` directly via `send-test-email.mjs`, not
  through this Worker, so `{{unsubscribe_url}}` still renders literally in
  a test send — that's expected and harmless for a send-to-yourself test.

## Security notes

- **CORS is locked to the site's actual origins** (`staging.virtuse.com`,
  `virtuse.com`, `www.virtuse.com`) in `src/config.js` — update
  `ALLOWED_ORIGINS` there if that list ever changes, then redeploy.
- **Rate limit**: 5 submissions per IP per hour, tracked in the KV
  namespace, shared by `/subscribe`, `/send` and `/waitlist`. Adjust
  `SIGNUP_LIMIT` in `src/config.js` if needed.
- **Honeypot field**: the frontend form includes a hidden input the Worker
  rejects silently if filled — see the frontend rollout for the exact field
  name used.
- No secret ever appears in this repo — API key, segment ID, and from
  address are all Wrangler secrets, set interactively, stored encrypted by
  Cloudflare.

## Local testing

```bash
npm run dev
```

Runs the Worker locally via `wrangler dev` (prints a local URL). Test with:

```bash
curl -X POST http://localhost:8787/subscribe \
  -H "Content-Type: application/json" \
  -H "Origin: https://staging.virtuse.com" \
  -d '{"email":"you@example.com","hp":""}'
```

`wrangler dev` also needs `UNSUB_SECRET` set locally (e.g. in a `.dev.vars`
file, gitignored) for the welcome email's link-signing to work in local
testing. To test `/unsubscribe` itself, generate a matching token the same
way the Worker does:

```bash
EMAIL="you@example.com"
SECRET="<same value as your local UNSUB_SECRET>"
TOKEN=$(printf '%s' "$EMAIL" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/^.* //')
curl "http://localhost:8787/unsubscribe?email=$EMAIL&token=$TOKEN"
```

## WordPress proxy for the Stories build (`/wp/*`)

`src/features/wp-proxy/handler.js`. Webglobe drops TCP connections from part of GitHub's
runner IPs, so `stories-build/build.mjs` timed out on some runners. The
Stories Action now fetches WordPress through this Worker
(`https://virtuse-newsletter.virtuse-ai.workers.dev/wp/...`), and falls back
to blog.virtuse.com directly if the proxy is unreachable.

- Forwards only GET/HEAD on `/wp-json/`, `/wp-json/wp/v2/posts` and
  `/sk/wp-json/wp/v2/posts` (query string kept). Everything else is 404, so
  it is not an open proxy and never reaches wp-admin or login.
- Passes `X-WP-Total`/`X-WP-TotalPages` back (the build pages on them);
  drops cookies. Successful responses are cached ~5 minutes.
- Tests: `npm test` (`test/wp-proxy.test.mjs`).
- Check after a deploy:
  `curl -sI https://virtuse-newsletter.virtuse-ai.workers.dev/wp/wp-json/` → 200.

## POST /ecosystem-apply (Bitcoin Ecosystem "Get your project featured" form)

Code: `src/features/ecosystem/`, auto-reply texts in 10 languages `strings.js` there, tests `test/ecosystem.test.mjs`.
The form lives on `/ecosystem/promote/` and `/<lang>/ecosystem/promote/` (built by `seo-build/ecosystem.mjs`).

Checks, in order: allowed Origin, body ≤ 5 KB, honeypot (`company_url`), server-side validation (required fields,
http(s) URLs, category from the 11 listing pages, countries = `["ALL"]` or EU/EEA/CH codes, bitcoin-only and consent
must be `true`), 3 requests per IP per hour (KV `eco:ip:<hash of the IP, salted per day>`), Cloudflare Turnstile siteverify. Then two Resend emails:
the application to the team (Reply-To = applicant) and an auto-reply to the applicant in the page language
(Reply-To = team), at most once per address per 24 h (KV `eco:reply:<SHA-256 of the address>`). Nothing is stored or published.

Responses: 200 `{ok:true}`; 400 `invalid` (fields) or `captcha` (missing, malformed or failed Turnstile token); 413 `too_large`; 429 `rate_limited`; 502 `send_failed`;
503 `closed` (no `TURNSTILE_SECRET_KEY` or `RESEND_API_KEY`).

Secrets / settings (`wrangler secret put NAME`):

| Name | Required | Default | What |
|---|---|---|---|
| `TURNSTILE_SECRET_KEY` | yes (new) | none, route answers 503 | Secret key of the Turnstile widget whose site key is in `seo-build/data/ecosystem.json` (`turnstileSiteKey`) |
| `RESEND_API_KEY` | yes (already set) | | Same key as the newsletter |
| `ECOSYSTEM_TO` | no | `info@virtuse.com` | Team inbox |
| `ECOSYSTEM_FROM` | no | `Virtuse <info@virtuse.com>` | Sender (virtuse.com is verified in Resend) |
| `ECOSYSTEM_TEST_TO` | no | `vasilisin@virtuse.com` | Requests from `https://staging.virtuse.com` send **both** emails here only, subjects start with `[TEST]` |

Turnstile test keys (always pass, Cloudflare docs): site key `1x00000000000000000000AA`, secret
`1x0000000000000000000000000000000AA`. The widget "virtuse.com Ecosystem Promote form" (site key `0x4AAAAAAFheOLDBd1DyVOhF`, Managed, virtuse.com + staging.virtuse.com) exists since 2026-10-22;
the real site key (public) goes into `seo-build/data/ecosystem.json`, its secret into `TURNSTILE_SECRET_KEY`.

## Verdict Lite report (paid, fixed rules)

`POST /verdict/checkout { answers, lang, email }` is the Lite path of the Checkout route: answers validated by `features/verdict-lite/rules.js`, kept 24 h without the email, 20 attempts per IP per hour. The webhook and `POST /verdict/report` are shared with the older paid report; `stored.lite` picks `liteReportView()` (`features/verdict-lite/report.js`) instead of `reportView()`. The page and the PDF both print that one object. If you change `calc()` or `gaps()` in `verdict-lite.js`, change `rules.js` too: `test/verdict-lite.test.mjs` compares them.

## Audit fixes of 12 Nov 2026 (audits/verdict-audit-2026-11-12.md, top 5)

- `KV_PREFIX` (staging only, `"stg:"`): staging shares the `RATE_LIMIT_KV` namespace with production; with the prefix its orders, stored answers and rate-limit counters are separate keys. A `cs_test_` session is also refused on a live Stripe key (and the other way round), before any KV or Stripe lookup.
- Answers: ages are whole years from 18 to 120 and the retirement age is not below the age, in the browser (`verdict-lite.js` `check()`) and in `validateAnswers()`.
- Report: a retirement worry adds the retirement gap only when it applies; the Czech and German tax examples say that they leave the rule's annual limits out; large sums never print in exponent notation.
- Alerts: `VERDICT_ALERT_WEBHOOK` (optional secret, a Slack-style incoming webhook) is a second channel next to the email alert. An alert that could not be sent is tried again on the next failure. A Stripe refusal to open Checkout sends `checkout_failed` (once per hour, again at the 5th failure).
- Limits: counters are fixed windows (`"<count>:<window end>"`); `/send` allows 20 per IP per hour by default (3 per address stays).

## Brief audit fixes of 12 Nov 2026 (audits/brief-audit-2026-11-12.md, top 5)

- **Sign-up after an unsubscribe** (`features/newsletter/brief-list.js`): when Resend answers "already exists", the Worker reads the contact (`GET /contacts/{email}`). If it is unsubscribed, it clears the flag (`PATCH /contacts/{email}`), adds the contact to the language's segment (`POST /contacts/{email}/segments/{id}`) and sends the welcome email. A current subscriber still gets nothing a second time. Paths are from Resend's API reference (read 2026-11-12); **not yet tried against the live Resend account**: test with one address before relying on it.
- **Daily Brief check** (`features/brief-health/`, cron `40 6 * * *` UTC in `wrangler.toml`, production only): Pulse published in the last 4 h with Slovak copy on every item, `asset-returns.json` and `macro.json` on GitHub not older than 4 days, the newest EN and SK blog posts (8 h to 14 days old) have a story page on virtuse.com. Problems go in one email to `BRIEF_ALERT_TO` (optional var or secret), else `VERDICT_ALERT_TO`, else info@virtuse.com. A healthy day sends nothing. Local run against the live site: see the test `test/brief-health.test.mjs` and `checks.js` (`briefHealthProblems`).


## Security audit fixes of 16 Nov 2026 (audits: B1, B3, B5, B6, B7)

- **Hourly ceiling on form emails, for all visitors together** (`shared/email-cap.js`, `EMAIL_CAPS` in `config.js`): `/subscribe`, `/send` and `/waitlist` share 120 emails per clock hour; past that they answer 429 `{ code: 'busy' }` and send nothing. One internal note per hour goes to `FORM_ALERT_TO`, else `VERDICT_ALERT_TO`, else `VERDICT_RECEIPT_TO`, else info@virtuse.com. Override with the var `EMAIL_CAP_FORMS_PER_HOUR`. KV key `emailcap:<bucket>:<hour>`, a plain count.
- **`/send` with `brief: true`** also counts against `/subscribe`'s sign-up limit (5 per IP and hour).
- **`/verdict/withdraw`**: 3 statements per IP and hour (was 10). The statement always reaches Virtuse; the confirmation to the typed address has its own ceiling of 30 per hour for all visitors (`EMAIL_CAP_WITHDRAW_PER_HOUR`), past which the answer is `confirmed: false` and the page tells the consumer to keep it.
- **`/verdict/report`**: 30 lookups per IP and hour (`REPORT_LOOKUPS_PER_HOUR`), counted before the call to Stripe.
- Site: `verdict-lite.js?v=24` takes `session_id` out of the address after the return from Stripe (kept in `sessionStorage` `vb-verdict-sid` for the tab; the address becomes `?s=10`).
- Not in this change: Turnstile. On the Brief forms it needs the widget and a CSP change on about 1,000 pages; on the withdrawal page it changes archived legal wording (`legal-archive/`) and the privacy text. Both wait for a decision. The KV counters are still not atomic (audit B2).
- Tests: `test/form-guard.test.mjs`.

## Turnstile on the public forms (16 Nov 2026, off on production)

- Worker var `TURNSTILE_FORMS = "require"` plus the secret `TURNSTILE_SECRET_KEY` switch it on for `/subscribe`, `/send` and `/waitlist`. Without the var nothing changes; with the var but no secret the forms stay open and the Worker logs an error.
- Switched on, a request without a valid token gets 403 `{ code: 'captcha', sitekey }`, before any limit is counted. `vb-api.js?v=3` on the site then loads Turnstile, gets a token and repeats the request once; later requests in the same tab bring a token straight away. While the switch is off the site loads nothing from Turnstile.
- Same widget as the ecosystem form (site key in `src/config.js`, hostnames virtuse.com, www and staging).
- **The Verdict forms are left out** (Ras, 2026-11-16): `/send` with source `verdict` (the Lite score email) and `/waitlist` with source `verdict_report` never ask for a token. They keep the per-IP limits and the hourly ceiling only.
- Staging: the var is set in `[env.staging]`; the secret must be added once: `npx wrangler secret put TURNSTILE_SECRET_KEY --env staging`.
- Privacy policy: sections 2, 3 and 5 name Turnstile for the Brief and waitlist forms (9 languages, added with this change; wording to be confirmed by the lawyer). Section 9 (Verdict) is unchanged, which is why the Verdict forms are left out.
- Not covered: the Layer 2 capture form (`layer2-src/src/components/CaptureForm.tsx`) posts to `/send` on its own and is switched off on the site; give it the same retry before it is switched on. The withdrawal form has no Turnstile.
- Every page that can run `vb-api.js` allows `https://challenges.cloudflare.com` in CSP `script-src` and `frame-src` (`i18n-tools/csp_tight.py`, `stories-build/hubs.mjs`; `i18n-tools/check_vb_api.py` checks it).

## Audit hardening, 2026-11-16 (B4, B8, B20, B21, B23)

- **KV keys hold hashes, never an IP or an address.** The sign-up limit of `/subscribe`,
  `/waitlist` and the Brief tick on `/send` is `ratelimit:<hash>`, the ecosystem form's are
  `eco:ip:<hash>` and `eco:reply:<SHA-256 of the address>`. The IP hash is `ipHash()` in
  `shared/crypto.js` (salted with the UTC day), as on `/send` and the Verdict routes. To free
  a tester's counter, delete the keys with that prefix in the namespace; the key for one IP
  can no longer be typed by hand.
- **Size limits.** `readJson()` refuses a body over 16 kB (`MAX_JSON_BYTES`) on every JSON
  route; `/subscribe` and `/waitlist` use 4 kB (`SIGNUP_MAX_BYTES`). Over the limit = 413.
  An address over 254 characters is a 400 like any other invalid address.
- **`/wp/*` query parameters.** Only `categories`, `per_page` (1 to 100), `page`, `_embed`,
  `_fields`, `orderby`, `order`, `lang`, `slug`, each once and at most 200 characters; anything
  else, `rest_route` included, is a 400 before WordPress is called. A new parameter in
  `stories-build/build.mjs` must be added to `ALLOWED_PARAMS` in `features/wp-proxy/handler.js`.
- **Staging `/send`.** With `SUBSCRIBE_DRY_RUN=1` the Brief tick adds nobody to the Brief; the
  result email itself is still sent, so a staging test reaches the inbox.
- **Delivery alert.** The internal "Verdict delivery problem" email shows the order number and
  the first 18 characters of the Checkout Session id, not the whole id.

## Brief referral program (features/referral, 2026-12-02)

3 confirmed referrals = 1 month of Virtuse CFO free (Ras's decision).

- Code: first 10 hex of HMAC(UNSUB_SECRET, "ref:" + lower-cased email). Link: `virtuse.com/brief-invite.html?ref=<code>` (SK: `/sk/brief-invite.html`).
- The welcome email carries the link (`{{referral_block}}` in `email/welcome-template*.html`; a test send from the GitHub tool shows the placeholder literally).
- Sign-up with a code: `POST /subscribe { email, hp, lang, ref }`. Counts only when the contact is brand new, not the referrer's own address, and the address was never referred before (`ref:by:<sha256>` for 400 days).
- Own link: `POST /subscribe { email, hp, lang, invite: true }` emails the link and count only to an address on the list; the answer is the same either way. It rides on `/subscribe` so `vb-api.js` needs no change (staging, Turnstile, timeout as usual).
- Daily cron (06:40 UTC, with the Brief check): a pending referral older than 7 days is confirmed if Resend says the contact is still subscribed, dropped if unsubscribed, kept up to 30 days if not found. Every 3 confirmed = one reward email.
- Reward code: set `CFO_REFERRAL_COUPON_ID` (a Stripe coupon, €9 off, duration "once", applies to the CFO product; not 100 % off, which would make a yearly plan free; setting it also adds the promotion-code field to the CFO checkout) together with `STRIPE_SECRET_KEY`; the key must be allowed to create promotion codes (a restricted `rk_live_` key needs "Promotion codes: write"). Without the coupon the person gets a "your month is reserved" email, and the code follows on the first run after the coupon is set.
- KV keys (`RATE_LIMIT_KV`): `ref:c:<code>` referrer record (deleted on unsubscribe), `ref:by:<hash>`, `ref:idx`. Legal text: privacy section 11 and terms section 9 (`#brief-referral`, EN + SK).
