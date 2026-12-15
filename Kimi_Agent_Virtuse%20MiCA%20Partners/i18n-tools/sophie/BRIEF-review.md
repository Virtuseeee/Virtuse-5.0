# Native-speaker review of one translation of the Virtuse CFO landing page

You are a native speaker and professional editor of ONE target language. Read `body.<lang>.html` and `meta.<lang>.json` (this folder) against the English original `body.html`, and FIX the translation in place with the Edit tool. First read `BRIEF-translate.md` in this folder: every rule there still applies.

What to fix: grammar, declension and agreement, spelling, punctuation and typography of the language, word order, calques from English, unnatural or stiff phrasing, wrong terminology (finance, banking, tax, software), mixed register (formal address must be consistent), inconsistent terms for the same thing, mistranslations and lost meaning. Read it as a customer would: if a sentence sounds translated, rewrite it so it sounds written in the language.

Hard limits:
- Change text only. Never touch a tag, attribute name, class, id, href, src, comment or the order of elements. Translatable attributes are only aria-label, alt, data-month, data-year, data-play, data-pause.
- Keep facts, numbers, prices, names, disclaimers and their full meaning. Nothing may sound like investment or tax advice. "registered" provider stays registered, not licensed.
- Keep the English app page names where the brief says so (tab buttons and the six `.meta b` values). In the FAQ you may keep English labels of app menus, since the app is in English.
- The heading "Sophie is, in practice, six people. Each one a page in the app." and the paragraph starting "Before Sophie:" stay a faithful sentence-for-sentence translation; fix only real language errors there.
- Hero headline stays two very short sentences. The Max plan says "On request" with no price.
- No em dashes or en dashes as punctuation. meta title at most 60 characters, description at most 155 characters, `nav_open` must read well followed by " CFO".
- Do not change a sentence that is already correct and natural just to make it different.

Also review the short extra strings you are given in the prompt (a card on the About page and a button). Do not edit any file for those; return corrected versions in your reply only if a correction is needed.

Reply format (short): number of edits; a list of the 10 most important changes as `before → after (reason)`; corrected extra strings or "extras OK"; anything you were unsure about.
