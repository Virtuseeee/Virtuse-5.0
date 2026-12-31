/**
 * Slovak country page sk/bitcoin-dane/slovensko/: the main Slovak tax page.
 * Facts + sources: data/sk-tax-guide.json; bands and health rate: data/tax-rules.json.
 * Every euro amount below is computed or read from those files, never typed into a sentence.
 */
const NB = '\u00a0';

export function skTaxGuide(G, rule) {
  // Bands must equal the law's multiples of the subsistence minimum valid on 1 January.
  const limits = rule.bands.map((b) => b[0]).filter((x) => x != null);
  G.bandMultiples.forEach((k, i) => {
    const want = Math.round(k * G.subsistenceMinimum * 100) / 100;
    if (Math.abs(want - limits[i]) > 0.005) throw new Error(`sk-tax-guide.json: band ${i + 1} is ${limits[i]} in tax-rules.json, the law gives ${want}`);
  });
  const eur = (n) => {
    const [a, d] = n.toFixed(2).split('.');
    const i = a.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
    return `${i}${d === '00' ? '' : `,${d}`}${NB}€`;
  };
  const pct = (n) => `${n}${NB}%`;
  const [y, m, d] = G.checked.split('-').map(Number);
  const checked = `${d}. ${m}. ${y}`;
  const due = `31. marca ${G.taxYear + 1}`;
  const S = G.sources;
  const src = (...keys) => `<br><small>Zdroj: ${keys.map((k) => `<a href="${S[k].url}" rel="noopener" target="_blank">${S[k].title}</a>`).join(', ')} (overené ${checked})</small>`;

  // Worked example: the gain sits on top of the other tax base, band by band.
  const { otherBase, gain } = G.example;
  const parts = [];
  let lo = 0;
  for (const [hi, rate] of rule.bands) {
    const top = hi == null ? Infinity : hi;
    const inBand = Math.max(0, Math.min(otherBase + gain, top) - Math.max(otherBase, lo));
    if (inBand > 0) parts.push({ rate, amount: Math.round(inBand * 100) / 100, tax: Math.round(inBand * rate) / 100 });
    lo = top;
  }
  const tax = Math.round(parts.reduce((s, p) => s + p.tax, 0) * 100) / 100;
  const levy = Math.round(gain * rule.levy) / 100;
  const total = Math.round((tax + levy) * 100) / 100;

  const bandRows = rule.bands.map(([hi, rate], i) => [
    hi == null ? `nad ${eur(limits[i - 1])}` : i === 0 ? `do ${eur(hi)}` : `nad ${eur(limits[i - 1])} do ${eur(hi)}`,
    pct(rate)
  ]);
  const lossRule = 'Straty a zisky z kryptomien v tom istom roku sa započítajú, celková strata však neznižuje iné príjmy ani sa neprenáša do ďalšieho roka.';

  return {
    checked: G.checked,
    checkedText: checked,
    title: `Daň z Bitcoinu na Slovensku ${G.taxYear}: priznanie v roku ${G.taxYear + 1}`,
    description: `Zdaňovanie kryptomien na Slovensku za rok ${G.taxYear}: sadzby 19 až 35 %, odvody ${rule.levy} %, príklad výpočtu a riadok v priznaní. Termín ${due}.`,
    answer: `Zdaňovanie kryptomien na Slovensku v roku ${G.taxYear}: zisk z predaja Bitcoinu podlieha dani z príjmov 19 až 35 % a zdravotným odvodom ${rule.levy} %. Oslobodenie podľa doby držby neexistuje a zdaňuje sa aj výmena za inú kryptomenu. Daňové priznanie typu B za rok ${G.taxYear} sa podáva do ${due}. Overené ${checked}. Nejde o daňové poradenstvo.`,
    disclaimer: `Pravidlá pre rok ${G.taxYear}, overené ${checked}. Nejde o daňové poradenstvo.`,
    faqs: [
      { q: 'Aká je daň z Bitcoinu na Slovensku?', a: `Za rok ${G.taxYear} je to 19 až 35 % daň z príjmov podľa výšky základu dane a k tomu ${rule.levy} % zdravotné odvody zo zisku. Ľudia so zdravotným postihnutím platia odvody 8 %.` },
      { q: 'Je Bitcoin po roku držby oslobodený od dane?', a: 'Nie. Zákon o dani z príjmov nemá pri kryptoaktívach oslobodenie podľa doby držby. Nezáleží na tom, či ste Bitcoin držali mesiac alebo päť rokov.' },
      { q: 'Musím podať daňové priznanie pri malom predaji?', a: `Priznanie za rok ${G.taxYear} podáva ten, koho celkové zdaniteľné príjmy presiahli ${eur(G.filingThreshold)}. Počítajú sa všetky zdaniteľné príjmy spolu, teda aj mzda, a pri Bitcoine celá suma predaja, nie iba zisk.` },
      { q: 'Dá sa odpočítať strata z kryptomien?', a: lossRule },
      { q: 'Podáva Virtuse moje daňové priznanie?', a: 'Nie. Virtuse nikdy nedrží vaše kľúče ani históriu obchodov. Priznanie podávate sami alebo s daňovým poradcom; KYC a registrácia prebiehajú u partnera.' }
    ],
    citation: Object.values(S).map((s) => ({ '@type': 'CreativeWork', name: s.title, url: s.url })),
    body: ({ tableHtml, dac8Box, calcHref, neighborsHtml, faqHtml }) => `
<p>Táto stránka platí pre fyzickú osobu, ktorá s Bitcoinom nepodniká. Údaje sme ${checked} overili v zákonoch a v dokumentoch finančnej správy, ktoré uvádzame ako zdroj.</p>
<h2>Sadzby a daňové priznanie</h2>
${tableHtml(['Údaj', `Pravidlo pre rok ${G.taxYear}`], [
    ['Daň zo ziskov', `19 až 35 % daň z príjmov${src('act595')}`],
    ['Zdravotné odvody', `${pct(rule.levy)} zo zisku (${pct(8)} pri zdravotnom postihnutí); sadzba platí aj v roku 2027${src('act580')}`],
    ['Oslobodenie', `Žiadne podľa doby držby${src('act595')}`],
    ['Kto podáva priznanie', `Každý, koho zdaniteľné príjmy za rok ${G.taxYear} presiahli ${eur(G.filingThreshold)}${src('filing')}`],
    ['Termín', `Priznanie typu B do ${due}; v rovnakej lehote je daň aj splatná${src('act595')}`]
  ])}
<h2>Daňové pásma za rok ${G.taxYear}</h2>
<p>Zisk z Bitcoinu sa pripočíta k základu dane zo mzdy. Vyššia sadzba sa použije len na časť nad hranicou, nie na celý zisk. Príjmy zo živnosti majú samostatný základ dane a zisk z Bitcoinu sa k nim nepripočítava.</p>
${tableHtml(['Základ dane', 'Sadzba'], bandRows)}
<h2>Príklad výpočtu</h2>
<p>Základ dane zo mzdy je ${eur(otherBase)}. Bitcoin kúpený za ${eur(20000)} predáte v roku ${G.taxYear} za ${eur(20000 + gain)}, zisk je teda ${eur(gain)}.</p>
${tableHtml(['Položka', 'Suma'], [
    ...parts.map((p) => [`${eur(p.amount)} zdanených sadzbou ${pct(p.rate)}`, eur(p.tax)]),
    ['Daň z príjmov spolu', eur(tax)],
    [`Zdravotné odvody ${pct(rule.levy)}`, eur(levy)],
    ['<strong>Spolu</strong>', `<strong>${eur(total)}</strong>`]
  ])}
<p>Príklad nezahŕňa neskoršie uplatnenie zaplatených odvodov medzi výdavkami. <a href="${calcHref}">Vypočítajte si daň z vlastného predaja</a>.</p>
<h2>Kedy vzniká daň</h2>
${tableHtml(['Čo urobíte', 'Zdaňuje sa?'], [
    ['Predaj za eurá alebo inú menu', 'Áno'],
    ['Výmena za inú kryptomenu', 'Áno, v hodnote ku dňu výmeny'],
    ['Platba Bitcoinom za tovar alebo službu', 'Áno, v hodnote ku dňu výmeny'],
    ['Nákup a držba', 'Nie'],
    ['Presun medzi vlastnými peňaženkami', 'Nie, nejde o predaj'],
    ['Ťažba', 'Áno, až v roku, keď vyťažené mince predáte']
  ])}
<h2>Čo si odpočítate</h2>
<ul>
<li><strong>Nákupná cena.</strong> Pri minciach získaných výmenou je to ich hodnota v deň výmeny.</li>
<li><strong>Preukázateľné výdavky na predaj,</strong> napríklad poplatky burzy. Výdavky spolu najviac do výšky príjmu.</li>
<li><strong>Zdravotné odvody z tohto zisku.</strong> Platíte ich až po ročnom zúčtovaní, preto si ich uplatníte v roku, keď ich zaplatíte a máte príjem rovnakého druhu, alebo cez dodatočné priznanie.</li>
</ul>
<p>${lossRule} Nezdaniteľná časť základu dane sa na zisk z Bitcoinu nepoužije, znižuje len príjmy zo mzdy, zo živnosti a z inej samostatnej činnosti.</p>
<h2>Ako vyplniť daňové priznanie</h2>
<ol>
<li>Stiahnite si históriu obchodov za rok ${G.taxYear} zo všetkých búrz a ku každému predaju priraďte nákupnú cenu a poplatky.</li>
<li>Sumy v cudzej mene prepočítajte na eurá, napríklad kurzom platným v deň prijatia alebo ročným priemerným kurzom.</li>
<li>Použite priznanie typu B, VIII. oddiel, tabuľku č. 3, riadok 16 „príjmy z predaja kryptoaktíva“. Do stĺpca 1 patria príjmy, do stĺpca 2 výdavky najviac do výšky príjmov.</li>
<li>Priznanie podajte a daň zaplaťte do ${due}. Ak do tohto dňa pošlete oznámenie, lehota sa predĺži najviac o tri mesiace, pri príjmoch zo zahraničia najviac o šesť.</li>
</ol>
<p><small>Zdroj: <a href="${S.instructions.url}" rel="noopener" target="_blank">${S.instructions.title}</a>, <a href="${S.changes2026.url}" rel="noopener" target="_blank">${S.changes2026.title}</a> (overené ${checked}). Zmeny pre rok ${G.taxYear} sa riadku 16 netýkajú.</small></p>
${dac8Box}<h2>Ako sa platia zdravotné odvody</h2>
<p>Odvody z Bitcoinu sami nepočítate. Zdravotná poisťovňa ich zahrnie do ročného zúčtovania podľa vášho daňového priznania, a to do 30. septembra ${G.taxYear + 1}, pri predĺženej lehote na priznanie do 31. októbra. Peniaze si preto odložte už pri predaji: v našom príklade je to ${eur(levy)}.</p>
<h2>Susedné krajiny</h2>
${neighborsHtml}
${faqHtml}
`
  };
}
