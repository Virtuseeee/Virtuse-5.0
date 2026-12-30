# Data freshness, 29 December 2026

Follow-up to `audits/data-freshness-2026-11-26.md`. Starting point: `main` at `75278e715`. Nothing in this
report has been deployed to production.

## 1. What was stale and why

| File or block | Before | Now (branch) | Cause |
|---|---|---|---|
| `data/btc-etf.json` | 14 December | 28 December | Yahoo returns only a few recent days for ARKB; one short fund stopped the whole file, and the step continues on error, so the run was green |
| `data/funds-vs-bitcoin.json`, pension funds | 6 November | 18 December | updated by hand; nobody was told |
| same file, mutual funds and ETFs | 30 September to 31 October | 30 November (one fund 30 September) | same |
| `news/news-pulse.json` (saved Pulse) | 10 November, no Slovak | 29 December, with Slovak | no process refreshed it |
| Brief, static hero and "Latest issue" | 23 November | 29 and 14 December | filled by hand |
| All other daily files | 28 or 29 December | unchanged | healthy |

`partners.json` and `partner-checklists.json` have no date and are not checked, as before.

## 2. ETF data

No Yahoo query variant (`range`, `period1/period2`, both hosts) returned the older ARKB days. The builder now
starts from the saved file and lays new bars over it by date and fund.

- `0` means "no usable bar that day". A zero never replaces a saved value and is never filled with an estimate.
- A short history is accepted only when it starts no later than the first trading day after the saved end.
- The build stops and keeps the last good file when a fund has no saved history, there is a gap, dates move
  backwards, a fund has no bar in the last four trading days, or prices of the overlapping days do not match.
- Result: 743 days. Every day before 14 December is identical. For 14 December five values changed by 0.8 to
  2.3 % (Yahoo's final volume). ARKB has no volume at Yahoo for 18 December, so that day is `0`.
- M2 and MVRV are still built independently.

## 3. Limits

The one place for the alert limits is `DAILY_FILES` in `cloudflare-worker/src/features/data-freshness/checks.js`.

| File or series | Alert above | Page notice above |
|---|---|---|
| asset-returns, btc-monthly-returns, btc-treasuries, macro | 2 days | 3 days |
| realized-price, btc-mvrv | 2 days | 3 days |
| btc-m2-equities (`asOf`) | 5 days | 5 days on the correlation chart, 3 on the M2 chart (it shows the Bitcoin date) |
| btc-m2-equities (`m2.asOf`) | 92 days | none (unchanged) |
| btc-etf | 5 days | 5 days |
| bitcoin-vs-commodities | `generated` 2 days, `asOf` 5 days; 3 to 5 days is a note | 3 days |
| funds-vs-bitcoin | 14 days | 14 days, or no date |
| Virtuse CFO `cfo-app/public/prices.json` (added 30 December) | ECB rates or any single price 5 days | none; the app's Radar warns on ECB rates above 3 days |

**M2: 92 days instead of the proposed 75.** The Federal Reserve publishes a month on the fourth Tuesday of the
following month ([February](https://www.federalreserve.gov/newsevents/2027-february.htm) 23,
[June](https://www.federalreserve.gov/newsevents/2027-june.htm) 22,
[September](https://www.federalreserve.gov/newsevents/2027-september.htm) 28, 2027). Just before a release the
newest value is up to 89 days old. The file's own history agrees: on 22 December the newest month was still
October, 82 days old. A limit of 75 would raise a false alarm nearly every month.

**CFO prices.** When Yahoo fails, `build-prices.mjs` keeps the last known price, writes a new `builtAt` and the run
stays green. The check therefore reads the date of each price and of the ECB rates, never `builtAt`.

A test fails when `asset-returns.yml`, `commodities.yml` or `cfo-prices.yml` publishes a data file without a limit. Alerts still go
only to `vasilisin@virtuse.com`; production-copy lag stays a note (`CHECK_PROD_COPY="0"`).

Run against live `main` on 29 December: 2 problems (ETF 15 days, funds 53 days), 1 note. Both disappear once
this branch is merged.

## 4. Workflows

`asset-returns.yml`: every build step may fail without stopping the others. After the good files are on `main` and
staging, a last step writes a summary and turns the run red when any build failed. It was run locally on
throwaway repositories with no failure, with two failing sources and with the first source failing.

The same workflow now refreshes the saved Pulse (`cloudflare-worker/scripts/pulse-fallback.mjs`): only a valid
document, by the rules a publish must pass, that is not older than the saved one. Its `updated` stamp is untouched.

`news.js` shows the newer of the GitHub copy and the server copy when the Worker does not answer. The server copy
changes only with a deploy, so without this production could show a Pulse weeks old. A saved copy older than
26 hours shows the notice at any hour; the live Pulse keeps its weekday hours.

## 5. Funds

- Pension funds: ADSS report of 18 December 2026, the newest listed that day.
- Mutual funds and ETFs: 26 of 27 entries from the managers' reports of 30 November 2026.
- IAD Prvý realitný fond publishes quarterly; its newest report is 30 September 2026 and keeps that date.
- New key information documents: three IAD funds, Fidelity European Growth, Allianz and four iShares funds. Two
  ongoing-cost totals changed: Fidelity European Growth 2.2 to 2.3 %, Allianz 2.03 to 2.00 %.
- ETFs whose reports give returns only in US dollars stay "not published", as before.
- The statutes were not rechecked; their date stays 18 November 2026.

## 6. Monthly rebuild at the turn of the year

Simulated in a throwaway copy with test prices: 1 January (December closed) and 3 January (first 2027 closes).

- Changed: 28 month and year pages, the EN, SK and DE heatmap pages and their sources, `sitemap.xml`, `state.json`,
  and the new page `bitcoin-returns/2027/`. All are covered by `PAGES`.
- No content was deleted. Links, sections, scripts, GTM and the back link stay the same.
- Drift, harmless: the Brief picture in the right column becomes the newest cover, one CSS comment is added to
  the Slovak heatmap, and the order of keys in its FAQ data changes.
- No simulated data was committed.

## 7. Remaining gaps

- Funds are still updated and deployed by hand. The alert after 14 days is the reminder.
- `asset-returns.html` and `btc-monthly-returns.html` show "Data temporarily unavailable" when both sources fail,
  without the dated notice. Same as production today.
- Slovak chart pages and the Brief still write some dates with an ordinal dot ("28. decembra 2026"). Only the
  notices, the funds page and the static Brief blocks were changed here.
- `sk/bitcoin-vs-gold.html` is 3 px wider than the window at 1366 px, on production too.
- Sources in `seo-build/data/` outside this check: `fee-index.json` and `tax-sources.json` (12 October 2026),
  `fee-schedule-live.json` and `dac8.json` (`2026-Q4`), `dca-snapshot.json` (31 October 2026).
- The Tweet CRM still reads `virtuse.com/data/`; that is a separate task.
