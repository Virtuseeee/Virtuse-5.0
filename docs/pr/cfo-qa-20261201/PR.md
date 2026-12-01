## CFO app: QA handover of 1 December 2026

**Staging only.** Live at https://staging.virtuse.com/cfo/ (build `index-Bo4cEcWb.js`). This PR waits for Ras's "áno" before merge and Ship. No production deploy.

### Fixed (handover part 1)
1. Escape closes Customize (shared hook for dialogs).
2. Setup percentage is computed without the language; test added.
3. Change percentages say what they are a share of (net worth / assets).
4. Periods rebuilt on dated points: 1 day, 7 days, 30 days, 90 days, 6 months, this year, 1 year, all. A period with no point in the data shows a dash, not an invented number.
5. One Bitcoin price for the whole app, labelled live / last close / entered by hand.
6. Fees: the Data page explains the rounding and shows the exact sums.
7. Mortgage goal: "96 000 € zostáva z 120 000 €".
8. Tax base and tax to the cent everywhere.
9. Tax card shows the tax on 2026 sales and the estimate if sold today.
10. Shares with one decimal everywhere.
11. News: loading text, 8-second limit, English headline tagged.
12. Transactions: account in its own column.
13. English: demo data translated, "Liabilities", sentence case.
14. Slovak plural of months ("21,3 mesiaca").

### Silvia alignment (part 2)
- Ask CFO: attach a file from the device or the unlocked vault, Artifacts tab, low-data warning with a button.
- Dashboard: separate "Add asset" and "Add liability" buttons.
- Radar: topics (Portfolio, Tax, Market, Spending, Cash).
- Vault: passphrase flow checked, one stuck-button case fixed.

### Not in this PR
- **Community module: not built.** Open question for Ras.
- Analyses mode inside the chat (optional in the handover).
- Slovak dates keep the dot after the day ("1. decembra 2026"); Slovak spelling requires it.
- Tax texts are not reviewed by the tax adviser.

### Checks
- 125 vitest tests pass, tsc clean, no GTM string in the build.
- Screenshots below are from staging; on all 40 the page is exactly as wide as the screen (1440 and 375 px) and there were no page errors.

### Screenshots (staging, 1 December 2026)

**dashboard**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/dashboard-mobile-en.jpg) |

**ask**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/ask-mobile-en.jpg) |

**research**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/research-mobile-en.jpg) |

**radar**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/radar-mobile-en.jpg) |

**portfolio**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/portfolio-mobile-en.jpg) |

**vault**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/vault-mobile-en.jpg) |

**transactions**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/transactions-mobile-en.jpg) |

**goals**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/goals-mobile-en.jpg) |

**tax**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/tax-mobile-en.jpg) |

**data**

| Desktop SK | Desktop EN | Mobile SK | Mobile EN |
|---|---|---|---|
| [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-desktop-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-desktop-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-desktop-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-desktop-en.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-mobile-sk.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-mobile-sk.jpg) | [![](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-mobile-en.jpg)](https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/fix/cfo-qa-20261201/docs/pr/cfo-qa-20261201/data-mobile-en.jpg) |

🤖 Generated with [Claude Code](https://claude.com/claude-code)
