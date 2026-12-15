# Translating the Virtuse CFO landing page

You translate one file, `body.html` (in this folder), into ONE target language and write two files in this folder:

- `body.<lang>.html`: the same HTML with every visible English text translated.
- `meta.<lang>.json`: a JSON object with these keys translated (values below are the English originals):
  - "title": "Virtuse CFO: your wealth in one place | Virtuse"  (max 60 characters, keep "Virtuse CFO" and "| Virtuse")
  - "description": "Virtuse CFO puts your Bitcoin, stocks, property, cash and debts in one picture, calculated on your device. Free to start, no account. AI answers from €9/month."  (max 155 characters)
  - "nav_desc": "Your wealth in one place, calculated on your device"
  - "nav_open": "Open Sophie"  (a short button label; the page adds " CFO" after it, so the label must read well as "<label> CFO", for example Slovak "Otvoriť Sophie")
  - "badge_new": "New"
  - "app_lang_note": "The app itself is in English and Slovak."  (for Slovak write an empty string)

## Hard rules for the HTML

1. Keep the markup byte for byte: every tag, attribute name, class, id, href, src, style, data-cta, data-period, width/height, SVG, HTML comment (including `<!--APPLANG-->`) stays exactly as it is and in the same order. Do not add, remove or reorder elements.
2. Translate only: text between tags, and the values of these attributes: `aria-label`, `alt`, `data-month`, `data-year`, `data-play`, `data-pause`. Leave `data-consultation-lang="en"` as is.
3. Do not translate: "Virtuse CFO", "Sophie", "Virtuse", "Pro", "Max", "Radar", "Kraken", "Interactive Brokers", "Trading 212", "XTB", "Enable Banking", "Enable Banking Oy", "FIN-FSA", "Anthropic", "Stripe", "CSV", "AISP", file names such as `kraken-ledgers.csv`, the text in `.sf-app-bar` up to "·" (`virtuse.com/cfo`), "No. i" style numerals may be localised only if natural.
4. Inline tags inside a sentence (`<span>`, `<b>`, `<a>`, `<small>`, `<br>`) must stay, but you may move words between the parts so the sentence is natural. Two-tone headings look like `<h2>First part <span>second part.</span></h2>`: keep one part outside and one inside the span.
5. Names of app pages. The app exists only in English and Slovak.
   - Slovak: use the app's own Slovak names: Overview/Dashboard = Prehľad, Ask Sophie = Opýtajte sa Sophie, Analyses/Research = Analýzy, Radar = Radar, Portfolio = Portfólio, Vault = Trezor, Transactions = Transakcie, Goals = Ciele, Tax = Dane, Data and privacy = Údaje a súkromie.
   - Every other language: in the six `.meta b` values of the "six people" cards and in the five tab buttons (`role="tab"`), keep the English page name (Transactions, Dashboard, Radar, Goals, Vault, Portfolio, Ask Sophie), because that is what the reader will see in the app. Translate everything around them.
6. Money: write amounts the way the language does (for example Slovak "9 € mesačne", "90 € ročne", German "9 €/Monat", English stays "€9"). Keep the numbers themselves.
7. Sophie is a woman's name; the page calls the product "she". Keep feminine forms where the language marks gender.

## Wording rules

- Write natural, plain text a native speaker would write. Short sentences. No em dashes or en dashes as punctuation.
- Formal address: Slovak "vy" (vykanie, no Czech forms, no abbreviations), Czech "vy", German "Sie", French "vous" (with a no-break space `&nbsp;` before `: ; ? ! %` and before `€`), Spanish "usted" (write "partner", never "socio"), Polish neutral or "Państwo" in prose and nouns or first person on buttons, Hungarian neutral or "Ön", Ukrainian "ви", Russian "вы".
- Write "Bitcoin" with a capital B (Ukrainian "Біткоїн", Russian "Биткоин").
- Legal care: nothing may sound like investment or tax advice. Keep every disclaimer ("can contain errors", "does not recommend what to do", "not investment or tax advice", "rough estimate") with its full meaning. "registered account information service provider" must stay "registered" (not "licensed").
- Keep facts and numbers unchanged. Do not add claims.
- The heading "Sophie is, in practice, six people. Each one a page in the app." and the paragraph starting "Before Sophie:" must be translated faithfully, sentence for sentence.
- Hero headline "All your wealth. One picture." must stay two very short sentences.

## When done

Reply with one line: the two file paths and any phrase you were unsure about.
