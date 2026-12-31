/* Polish texts for the chart pages. Figures come from facts.mjs; no advice, no forecasts. */
import * as F from './facts.mjs';
const NB = '\u00a0';
const num = (x, d = 0) => { const [a, b] = x.toFixed(d).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, NB) + (b ? ',' + b : ''); };
const pct = (x, d = 1) => num(x * 100, d) + '%';
const sg = (v, d) => { d = d ?? (Math.abs(v) >= 1 ? 0 : 1); return (v < 0 ? '−' : '+') + num(Math.abs(v) * 100, d) + '%'; };
const usd = n => num(n) + NB + 'USD';
const day = t => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const x = (m, d = 2) => num(m, d) + '×';
const MON = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' i ' + a[a.length - 1]);
const BANDS = ['Praktycznie wyprzedaż', 'KUPUJ!', 'Akumuluj', 'Wciąż tanio', 'HODL!', 'Czy to bańka?', 'FOMO narasta', 'Sprzedawaj. Serio, SPRZEDAWAJ!', 'Strefa maksymalnej bańki'];

export const faqTitle = 'Pytania <span>i odpowiedzi</span>';

export const pages = {
  'ma-200w'() {
    const f = F.wma();
    return {
      title: 'Bitcoin 200 WMA: średnia 200-tygodniowa dziś | Virtuse',
      h1: 'Bitcoin 200 WMA: <span>200-tygodniowa średnia krocząca</span>',
      sections: [{
        id: 'co-to-jest-200-wma', h: 'Co to jest <span>200 WMA Bitcoina?</span>', p: [
          `200 WMA to skrót od „200-week moving average”, czyli 200-tygodniowej średniej kroczącej. Dodaje się 200 ostatnich tygodniowych cen zamknięcia Bitcoina i dzieli sumę przez 200. Co tydzień dochodzi nowe zamknięcie, a najstarsze wypada z obliczeń. 200 tygodni to około 3,8 roku, czyli prawie cały cykl halvingu. Krótkie wahania niemal znikają.`,
          `Linia zmienia się więc bardzo powoli. Od początku serii w maju 2014 roku średnia nie spadła w żadnym tygodniu, także podczas bessy w latach 2018 i 2022. Wynika to ze sposobu liczenia i dotychczasowej historii ceny, nie jest to gwarancja: jeśli cena będzie wystarczająco długo niższa od wartości, które wypadają z obliczeń, spadnie również średnia.`,
        ] }, {
        id: 'odleglosc-od-sredniej', h: 'Jak daleko od średniej <span>była cena?</span>', p: [
          `Więcej niż sama linia mówi wielokrotność, czyli cena podzielona przez 200-tygodniową średnią. ${day(f.peak.ts)} Bitcoin zamknął tydzień na poziomie ${num(f.peak.m, 1)}-krotności średniej, co jest najwyższym wynikiem w całej serii. W 2021 roku była to najwyżej ${num(f.peak21.m, 1)}-krotność, a w 2025 najwyżej ${num(f.peak25.m, 1)}-krotność średniej. Wychylenia w górę z cyklu na cykl malały.`,
          `W dół najniższe tygodniowe zamknięcie bessy 2022 roku to ${num(f.low22.m, 2)} średniej (${day(f.low22.ts)}). Do ${day(f.last.ts)} Bitcoin zamknął poniżej średniej ${f.below} z ${f.n} tygodni, czyli ${pct(f.below / f.n)}. Tabela powyżej pokazuje każdy z tych okresów.`,
        ],
        table: { cap: 'Bitcoin i 200-tygodniowa średnia w ostatnią niedzielę roku, na dole ostatnie zamknięcie tygodnia', cols: ['Tydzień', 'Bitcoin', '200 WMA', 'Wielokrotność'],
          rows: [...f.ends, ...(f.ends.some(e => e.ts === f.last.ts) ? [] : [f.last])].map(e => [day(e.ts), usd(e.price), usd(e.wma), x(e.m)]) },
      }, {
        id: '200-tygodni-200-dni', h: '200 tygodni <span>czy 200 dni?</span>', p: [
          `Te dwie linie często się myli. Średnia 200-dniowa obejmuje nieco ponad sześć i pół miesiąca i szybko reaguje na ruchy ceny, dlatego cena często ją przecina. Średnia 200-tygodniowa obejmuje siedem razy dłuższy okres i opisuje sytuację długoterminową. Ta strona pokazuje tylko średnią 200-tygodniową.`,
          `W szerszym spojrzeniu pomagają dwa inne wykresy: <a href="/pl/rainbow-chart.html">wykres tęczowy Bitcoina</a> z długoterminową krzywą trendu oraz <a href="/pl/btc-monthly-returns.html">miesięczne zwroty Bitcoina</a> od 2010 roku.`,
        ] }],
      faq: [
        ['Co oznacza 200 WMA w przypadku Bitcoina?', `200 WMA to skrót od „200-week moving average”, czyli średniej z 200 ostatnich tygodniowych cen zamknięcia. Obejmuje około 3,8 roku.`],
        ['Ile wynosi teraz 200-tygodniowa średnia Bitcoina?', `Aktualna wartość jest na górze tej strony, razem z ceną Bitcoina i datą obliczenia. Przy zamknięciu tygodnia ${day(f.last.ts)} średnia wynosiła ${usd(f.last.wma)}.`],
        ['Czy Bitcoin spadł kiedyś poniżej 200 WMA?', `Tak. Do ${day(f.last.ts)} Bitcoin zamknął poniżej średniej ${f.below} z ${f.n} tygodni. Najdłuższy nieprzerwany okres trwał 30 tygodni, od sierpnia 2022 do marca 2023 roku.`],
        ['Czy 200 WMA wyznacza dolną granicę ceny?', `Nie. Dołki z lat 2015, 2018 i 2022 powstały w pobliżu średniej, ale w 2022 i 2026 roku cena zamykała się wyraźnie poniżej. Średnia opisuje przeszłe ceny i nie przewiduje przyszłych. To nie jest porada inwestycyjna.`],
        ['Skąd pochodzą dane?', `Z dziennych cen CoinMetrics od lipca 2010 roku. Za zamknięcie tygodnia przyjmujemy niedzielę (UTC). Dane są aktualizowane codziennie.`],
      ],
    };
  },

  'fear-greed'() {
    const f = F.fng(), D = f.days, lowDay = f.low.days[f.low.days.length - 1];
    return {
      title: 'Indeks strachu i chciwości BTC dziś, wykres | Virtuse',
      desc: 'Indeks strachu i chciwości Bitcoina dziś, od 0 (skrajny strach) do 100 (skrajna chciwość), wykres z 12 miesięcy i historia od 2018 roku.',
      h1: 'Indeks strachu i chciwości <span>Bitcoina dziś</span>',
      sections: [{
        id: 'jak-powstaje', h: 'Jak powstaje indeks <span>strachu i chciwości</span>', p: [
          `Indeks publikuje Alternative.me i dotyczy on wyłącznie Bitcoina. Według autorów składa się z sześciu źródeł o stałych wagach. Ankiety są obecnie zawieszone.`,
        ],
        table: { cap: 'Składniki indeksu według Alternative.me', cols: ['Źródło', 'Waga', 'Co mierzy'], rows: [
          ['Zmienność', '25%', 'wahania i największy spadek w porównaniu z ostatnimi 30 i 90 dniami'],
          ['Momentum i wolumen', '25%', 'wolumen obrotu i dynamika ceny w porównaniu z 30 i 90 dniami'],
          ['Media społecznościowe', '15%', 'liczba i tempo reakcji na wpisy o Bitcoinie'],
          ['Ankiety', '15%', 'cotygodniowe ankiety, obecnie zawieszone'],
          ['Dominacja Bitcoina', '10%', 'rosnący udział w rynku liczy się jako strach, malejący jako chciwość'],
          ['Google Trends', '10%', 'zmiany w wyszukiwaniach związanych z Bitcoinem'],
        ] },
        after: [`Około połowy indeksu zależy więc bezpośrednio od ceny i handlu. Reaguje on na ruchy, które już się wydarzyły. Udział w rynku, który również wchodzi do obliczeń, pokazuje nasz wykres <a href="/pl/btc-dominance.html">dominacji Bitcoina</a>.`],
      }, {
        id: 'historia', h: 'Indeks strachu i chciwości <span>od 2018 roku</span>', p: [
          `Przeanalizowaliśmy wszystkie dzienne wartości od ${day(f.from)} do ${day(f.asOf)}, łącznie ${num(D)} dni. Najczęściej indeks pokazywał strach (${pct(f.zones[1] / D)}), chciwość (${pct(f.zones[3] / D)}) i skrajny strach (${pct(f.zones[0] / D)}). Najrzadsza była skrajna chciwość (${pct(f.zones[4] / D)}), a ${pct(f.zones[2] / D)} dni było neutralnych.`,
          `Najniższa wartość w historii indeksu to ${f.low.value}. Pojawiła się w sierpniu 2019, w lutym 2026 i ostatnio ${day(lowDay)}. Najwyższa to ${f.high.value}, odnotowana w czerwcu 2019 oraz w kilku dniach od grudnia 2020 do lutego 2021 roku.`,
        ],
        table: { cap: 'Indeks strachu i chciwości według lat, dzienne wartości Alternative.me (2018 od 1 lutego)', cols: ['Rok', 'Średnia', 'Najniższa wartość', 'Najwyższa wartość'], rows: f.years.map(y => [y.y, y.avg, y.low, y.high]) },
        after: [`Skrajne wartości mogą utrzymywać się długo. Niski odczyt nie oznacza, że cena osiągnęła dołek, a wysoki, że zacznie spadać. Jak cena zachowywała się w poszczególnych miesiącach, pokazują <a href="/pl/btc-monthly-returns.html">miesięczne zwroty Bitcoina</a>.`],
      }],
      faq: [
        ['Ile wynosi dziś indeks strachu i chciwości BTC?', `Dzisiejsza wartość jest na górze tej strony, pod napisem „Indeks dziś”. Pobieramy ją na żywo z Alternative.me w skali od 0 do 100, a etykieta obok pokazuje, do której z pięciu stref należy.`],
        ['Co oznaczają wartości indeksu?', `Skala ma pięć stref: od 0 do 25 skrajny strach, od 25 do 45 strach, od 45 do 55 neutralnie, od 55 do 75 chciwość i od 75 do 100 skrajna chciwość. Im niższa liczba, tym więcej strachu na rynku.`],
        ['Czy wskaźnik strachu BTC to sygnał do kupna lub sprzedaży?', `Nie. Indeks opisuje nastroje na rynku. Sam w sobie nie jest sygnałem transakcyjnym, a ta strona nie jest poradą inwestycyjną.`],
        ['Jaka była najniższa wartość indeksu?', `${f.low.value} punktów, w sierpniu 2019, w lutym 2026 i w grudniu 2026 roku. Stan na ${day(f.asOf)}.`],
        ['Skąd pochodzą dane?', `Z Alternative.me. Strona pobiera dzisiejszą wartość i ostatnie 365 dni z publicznego interfejsu. Jeśli danych nie da się pobrać, nie pokazuje starej liczby.`],
      ],
    };
  },

  'btc-dominance'() {
    return {
      title: 'Dominacja BTC: wykres Bitcoina od 2013 roku | Virtuse',
      h1: 'Dominacja Bitcoina <span>(BTC)</span>',
      sections: [{
        id: 'co-to-jest-dominacja', h: 'Co pokazuje <span>dominacja Bitcoina</span>', p: [
          `Dominacja Bitcoina mówi, jaką część łącznej wartości wszystkich kryptowalut stanowi Bitcoin. Kapitalizację Bitcoina, czyli cenę pomnożoną przez liczbę monet w obiegu, dzieli się przez kapitalizację wszystkich śledzonych monet i tokenów. Wartość 60% oznacza, że z każdych 100 USD wartości rynku krypto 60 USD przypada na Bitcoina.`,
          `Wskaźnik nie zależy tylko od ceny Bitcoina. Rośnie, gdy Bitcoin zyskuje więcej lub traci mniej niż reszta rynku, a spada, gdy kapitał płynie do innych monet. Bitcoin może więc tanieć, a jego dominacja jednocześnie rosnąć.`,
          `Na ten wynik wpływają również stablecoiny, takie jak USDT, które CoinGecko wlicza do całego rynku. Gdy ich podaż rośnie, dominacja Bitcoina spada, nawet jeśli jego cena się nie zmienia.`,
        ] }, {
        id: 'historia-dominacji', h: 'Dominacja BTC <span>w kolejnych latach</span>', p: [
          `Miesięczne wartości na wykresie są przybliżone, ale dobrze pokazują skalę zmian. Najniższy punkt serii przypada na styczeń 2018 roku, szczyt mody na nowe tokeny.`,
        ],
        table: { cap: 'Wybrane przybliżone wartości z wykresu', cols: ['Miesiąc', 'Dominacja Bitcoina'], rows: [
          ['lipiec 2013', '94,8%'], ['styczeń 2017', '87,0%'], ['styczeń 2018', '33,5%'], ['wrzesień 2019', '69,0%'], ['styczeń 2021', '69,7%'], ['grudzień 2021', '40,0%'], ['listopad 2022', '40,5%'], ['listopad 2024', '60,0%'], ['czerwiec 2025', '64,5%']] },
        after: [`Aktualną wartość strona pobiera na żywo z CoinGecko. Inni dostawcy śledzą inny zestaw monet, dlatego ich liczby mogą się nieco różnić. Dominacja jest też jednym ze składników <a href="/pl/fear-greed.html">indeksu strachu i chciwości</a>.`],
      }],
      faq: [
        ['Co to jest dominacja BTC?', `To udział Bitcoina w łącznej kapitalizacji wszystkich śledzonych kryptowalut, podawany w procentach.`],
        ['Ile wynosi teraz dominacja Bitcoina?', `Aktualna wartość jest na górze tej strony, pod napisem „Dominacja BTC dziś”. Pobieramy ją na żywo z CoinGecko.`],
        ['Co oznacza rosnąca dominacja Bitcoina?', `Że Bitcoin radzi sobie lepiej niż reszta rynku krypto: zyskuje więcej albo traci mniej. Nie oznacza to, że jego cena rośnie.`],
        ['Co to jest sezon altcoinów?', `Tak nazywa się okres, w którym inne kryptowaluty rosną szybciej niż Bitcoin, a jego dominacja spada. Na tym wykresie wartości poniżej 45% oznaczono jako rynek z przewagą altcoinów. To nie jest porada inwestycyjna.`],
      ],
    };
  },

  'rainbow-chart'() {
    const f = F.rainbow(), T = Object.fromEntries(f.tops.map(t => [t.y, t.w]));
    return {
      h1: 'Wykres tęczowy <span>Bitcoina</span>',
      sections: [{
        id: 'jak-powstaje', h: 'Jak powstaje <span>wykres tęczowy</span>', p: [
          `Podstawą jest regresja logarytmiczna: krzywa trendu, która zależy tylko od wieku sieci, liczonego w dniach od 9 stycznia 2009 roku. Na początku rośnie stromo, a z biegiem lat coraz wolniej. Opublikował ją w 2014 roku użytkownik forum o nazwie Trolololo, kolory dodano później.`,
          `Wokół krzywej leży dziewięć pasm równej szerokości. Oś ceny jest logarytmiczna, dlatego każde pasmo oznacza ten sam odstęp procentowy: od jednej granicy pasma do następnej cena rośnie o około 43%. Pasma niebieskie i zielone leżą poniżej krzywej trendu, czerwone powyżej. Nazwy pasm to żart społeczności Bitcoina, a nie zalecenie.`,
        ] }, {
        id: 'historia', h: 'W którym paśmie <span>był dotąd Bitcoin?</span>', p: [
          `Z ${f.n} tygodniowych zamknięć od stycznia 2011 do ${day(f.last.ts)} najwięcej przypadło na trzecie i drugie pasmo od dołu. Do dwóch najwyższych pasm cena dotarła w ${pct((f.count[7] + f.count[8]) / f.n)} tygodni.`,
        ],
        table: { cap: 'Tygodniowe zamknięcia w poszczególnych pasmach od stycznia 2011, od góry do dołu', cols: ['Pasmo', 'Tygodnie', 'Udział'], rows: BANDS.map((b, i) => [b, f.count[i], pct(f.count[i] / f.n)]).reverse() },
        after: [
          `Każdy kolejny cykl sięgał niżej. W 2011 i 2013 roku cena wyszła ponad tęczę, a w grudniu 2017 dotarła do najwyższego pasma. W 2021 roku zatrzymała się na paśmie „${BANDS[T[2021].k]}”, siódmym od dołu, a w 2025 na „${BANDS[T[2025].k]}”, czwartym od dołu.`,
          `Ostatnio Bitcoin znalazł się nawet poniżej najniższej granicy. ${day(f.last.ts)} tydzień zamknął się ceną ${usd(f.last.price)}, a dolna krawędź tęczy wynosiła około ${usd(Math.round(f.edge / 100) * 100)}. Takich tygodni od 2011 roku było tylko ${f.under}, pierwszy zakończył się ${day(f.underFrom)}. Wykres zalicza je do najniższego pasma.`,
        ] }, {
        id: 'ograniczenia', h: 'Czego ten wykres <span>nie potrafi</span>', p: [
          `Krzywą dopasowano do cen do 2014 roku przy założeniu, że wzrost będzie przebiegał według tego samego wzoru. Poza przeszłością nic za tym nie stoi. Tęcza nie uwzględnia stóp procentowych, regulacji ani popytu, a rok 2026 pokazał, że cena może wypaść z pasm.`,
          `Do porównania nadaje się <a href="/pl/ma-200w.html">200-tygodniowa średnia krocząca</a>: liczy się ją z rzeczywistych cen zamknięcia i nie zawiera założeń o przyszłości.`,
        ] }],
      faq: [
        ['Co to jest wykres tęczowy Bitcoina?', `Długoterminowy wykres ceny Bitcoina w skali logarytmicznej. Dziewięć kolorowych pasm pokazuje, jak daleko cena jest powyżej lub poniżej krzywej trendu.`],
        ['W którym paśmie jest dziś Bitcoin?', `Aktualne pasmo widać na górze tej strony, pod ceną Bitcoina, i jest liczone na żywo. Przy zamknięciu tygodnia ${day(f.last.ts)} cena była poniżej najniższej granicy tęczy.`],
        ['Co oznaczają kolory?', `Niebieski i zielony to ceny poniżej krzywej trendu, żółty to środek, a pomarańczowy i czerwony to ceny wyraźnie powyżej.`],
        ['Czy wykres tęczowy jest wiarygodny?', `Opisuje przeszłość i nie jest modelem prognostycznym. Krzywa pochodzi z 2014 roku, a w 2026 Bitcoin przez kilka tygodni zamykał się poniżej najniższego pasma. To nie jest porada inwestycyjna.`],
      ],
    };
  },

  'btc-monthly-returns'() {
    const f = F.monthly(), M = n => f.months[n - 1], s = `${GEN[f.lastM - 1]} ${f.lastY}`, o = M(10), nv = M(11);
    return {
      sections: [{
        id: 'najlepsze-miesiace', h: 'Najlepsze i najgorsze <span>miesiące dla Bitcoina</span>', p: [
          `Według mediany najmocniejszym miesiącem był dotąd ${MON[f.best.m - 1]} (${sg(f.best.med)}), a najsłabszym ${MON[f.worst.m - 1]} (${sg(f.worst.med)}). Według średniej prowadzi ${MON[f.bestAvg.m - 1]} z wynikiem ${sg(f.bestAvg.avg)}, głównie za sprawą ${f.bestAvg.best.y} roku (${sg(f.bestAvg.best.v)}). Najczęściej na plusie kończyły się ${list(f.most.map(m => MON[m.m - 1]))}: po ${f.most[0].pos} z ${f.most[0].n} lat.`,
          `Z ${f.n} pełnych miesięcy od sierpnia 2010 roku ${f.pos} zakończyło się wyżej niż poprzedni, czyli ${pct(f.pos / f.n, 0)}. Dane do końca ${s} roku.`,
        ],
        table: { cap: `Zwroty Bitcoina według miesiąca kalendarzowego w USD, pełne miesiące do końca ${s} roku`, cols: ['Miesiąc', 'Mediana', 'Średnia', 'Na plusie', 'Najlepszy rok', 'Najgorszy rok'],
          rows: f.months.map(m => [cap(MON[m.m - 1]), sg(m.med), sg(m.avg), `${m.pos} z ${m.n}`, `${m.best.y} (${sg(m.best.v)})`, `${m.worst.y} (${sg(m.worst.v)})`]) },
      }, {
        id: 'zwroty-roczne', h: 'Stopa zwrotu Bitcoina <span>według lat</span>', p: [
          `Roczną stopę zwrotu liczymy od ostatniego zamknięcia poprzedniego roku do ostatniego zamknięcia danego roku. Z ${f.years.length} pełnych lat ${f.years.filter(y => y.v > 0).length} zakończyło się na plusie. Bieżący rok widać na górze mapy cieplnej.`,
        ],
        table: { cap: 'Stopa zwrotu Bitcoina w roku kalendarzowym w USD', cols: ['Rok', 'Stopa zwrotu'], rows: f.years.slice().reverse().map(y => [y.y, sg(y.v)]) },
      }, {
        id: 'mediana-srednia', h: 'Mediana <span>czy średnia?</span>', p: [
          `Średnia to suma wszystkich zwrotów podzielona przez liczbę lat. Jeden wyjątkowy rok potrafi ją mocno przesunąć. Mediana to środkowa wartość po uporządkowaniu lat, więc pojedynczy skrajny wynik prawie jej nie zmienia. Różnicę dobrze widać w listopadzie: średnia wynosi ${sg(nv.avg)}, a mediana ${sg(nv.med)}, bo sam listopad ${nv.best.y} przyniósł ${sg(nv.best.v)}.`,
          `Szesnaście lub siedemnaście wyników dla każdego miesiąca to mała próba. Wzór w tabeli opisuje przeszłość i nie jest regułą na kolejny rok. Jak Bitcoin wypadł na tle akcji, obligacji i złota, pokazują <a href="/pl/asset-returns.html">zwroty klas aktywów</a>.`,
        ] }],
      faq: [
        ['Który miesiąc jest najlepszy dla Bitcoina?', `Według mediany ${MON[f.best.m - 1]} z wynikiem ${sg(f.best.med)}, na plusie w ${f.best.pos} z ${f.best.n} lat. Według średniej ${MON[f.bestAvg.m - 1]} z wynikiem ${sg(f.bestAvg.avg)}. Pełne miesiące do końca ${s} roku.`],
        ['Który miesiąc jest najgorszy dla Bitcoina?', `Według mediany ${MON[f.worst.m - 1]} z wynikiem ${sg(f.worst.med)}, na plusie w ${f.worst.pos} z ${f.worst.n} lat. Według średniej ${MON[f.worstAvg.m - 1]} z wynikiem ${sg(f.worstAvg.avg)}. Pełne miesiące do końca ${s} roku.`],
        ['Co to jest „Uptober”?', `Tak społeczność Bitcoina nazywa październik. Od 2010 roku zakończył się na plusie w ${o.pos} z ${o.n} lat, z medianą ${sg(o.med)}. Najgorszy był październik ${o.worst.y} roku: ${sg(o.worst.v)}.`],
        ['Czy zwroty w euro różnią się od zwrotów w dolarach?', `Tak. Zwrot w euro uwzględnia też zmianę kursu EUR/USD w tym samym okresie. Gdy euro się umacnia, wynik w euro jest niższy niż w dolarach. Mapę cieplną można przełączać między obiema walutami.`],
        ['Skąd pochodzą dane?', `Kurs referencyjny Bitcoina pochodzi z CoinMetrics, a kurs EUR/USD z Europejskiego Banku Centralnego. Mapa cieplna jest aktualizowana codziennie. Przeszłe zwroty nie przewidują przyszłych. To nie jest porada inwestycyjna.`],
      ],
    };
  },

  'asset-returns'() {
    const f = F.assets(), b = y => f.rank.find(r => r.y === y).btc;
    return {
      sections: [{
        id: 'bitcoin-na-tle-innych', h: 'Bitcoin: <span>pierwszy albo ostatni</span>', p: [
          `W ${f.rank.length} pełnych latach, od ${f.from} do ${f.to}, Bitcoin ${f.first.length} razy zajął pierwsze miejsce wśród ${f.n} klas aktywów i ${f.last.length} razy ostatnie. Nigdy nie był pośrodku. Straty przyniosły lata ${list(f.last.map(y => `${y} (${sg(b(y))})`))}.`,
          `To pokazuje, dlaczego wynik z jednego roku niewiele mówi. Wysokiej łącznej stopie zwrotu towarzyszyły spadki, jakich w tej tabeli nie miały szerokie fundusze akcji ani obligacji.`,
        ],
        table: { cap: `Bitcoin wśród ${f.n} klas aktywów, całkowita stopa zwrotu w roku kalendarzowym w USD`, cols: ['Rok', 'Zwrot z Bitcoina', 'Miejsce'], rows: f.rank.slice().reverse().map(r => [r.y, sg(r.btc), r.first === 'BTC' ? '1.' : r.last === 'BTC' ? `${r.n}. (ostatnie)` : '']) },
      }, {
        id: 'jak-czytac-tabele', h: 'Jak czytać <span>tabelę</span>', p: [
          `Całkowita stopa zwrotu obejmuje dywidendy i wypłaty, które zostały ponownie zainwestowane. Wynik łączny składa wszystkie lata w jedną liczbę, a wynik roczny przelicza go na równe tempo w każdym roku. Podatki, koszty transakcji i inflacja nie są odjęte.`,
          `Widok w euro pokazuje wynik inwestora, który liczy w tej walucie. Kurs EUR/USD potrafi wyraźnie zmienić wynik danego roku. Dla osób liczących w złotych liczy się dodatkowo kurs złotego, którego tabela nie uwzględnia. Dokładniejsze porównanie z metalami szlachetnymi i ropą jest na stronie <a href="/pl/bitcoin-vs-gold.html">Bitcoin vs złoto</a>.`,
        ] }],
    };
  },

  'trading-volume'() {
    return {
      sections: [{
        id: 'co-mowi-wolumen', h: 'Co mówi <span>wolumen obrotu</span>', p: [
          `Wolumen 24-godzinny to wartość wszystkich transakcji Bitcoinem zgłoszonych przez giełdy w ciągu ostatnich 24 godzin. Każda transakcja ma kupującego i sprzedającego. Wysoki wolumen nie oznacza więc, że więcej kupowano niż sprzedawano, tylko że dużo kapitału zmieniło właściciela.`,
          `Wolumen podaje się w dolarach, dlatego rośnie także wtedy, gdy ta sama liczba bitcoinów jest sprzedawana po wyższej cenie. Przy porównywaniu dwóch okresów warto spojrzeć również na kurs. W weekendy wolumen jest często niższy, więc pojedyncze dni trudno ze sobą zestawiać.`,
        ] }, {
        id: 'czego-nie-obejmuje', h: 'Czego ta liczba <span>nie obejmuje</span>', p: [
          `CoinGecko zlicza handel na śledzonych giełdach krypto. Nie ma tu obrotu funduszami ETF na Bitcoina na giełdach papierów wartościowych ani przelewów w blockchainie Bitcoina, bo przelew między dwoma własnymi portfelami nie jest sprzedażą.`,
          `Dane pochodzą od samych giełd. Niektóre platformy zawyżają obroty przez pozorne transakcje (wash trading). Dlatego przebieg w skali tygodni mówi więcej niż wartość z jednego dnia. Nastroje na rynku pokazuje <a href="/pl/fear-greed.html">indeks strachu i chciwości</a>, w którym uwzględniono także wolumen.`,
        ] }],
    };
  },

  'root-cycles'() {
    return {
      sections: [{
        id: 'halvingi', h: 'Halvingi <span>na osi x</span>', p: [
          `Co 210 000 bloków liczba nowych bitcoinów, które górnicy otrzymują za blok, zmniejsza się o połowę. Trwa to mniej więcej cztery lata. Wykres liczy czas w tych odcinkach zamiast w latach kalendarzowych, dzięki czemu cykle można porównać bezpośrednio.`,
        ],
        table: { cap: 'Dotychczasowe halvingi', cols: ['Halving', 'Blok', 'Data (UTC)', 'Nowe bitcoiny za blok'], rows: [
          ['H1', '210 000', '28 listopada 2012', '25'], ['H2', '420 000', '9 lipca 2016', '12,5'], ['H3', '630 000', '11 maja 2020', '6,25'], ['H4', '840 000', '20 kwietnia 2024', '3,125']] },
      }, {
        id: 'ograniczenia', h: 'Czego model potęgowy <span>nie potrafi</span>', p: [
          `Model potęgowy opisuje cenę, która rośnie w stałej relacji do wieku sieci. Dobrze pasuje do dotychczasowych cen, bo został do nich dopasowany. Cztery zakończone okresy między halvingami to jednak bardzo mało obserwacji, a model nie podaje powodu, dla którego przebieg miałby się powtórzyć.`,
          `Na podobnym pomyśle, ale z inną krzywą, opiera się <a href="/pl/rainbow-chart.html">wykres tęczowy</a>. Bez modelu obywa się <a href="/pl/ma-200w.html">200-tygodniowa średnia krocząca</a>, która uśrednia tylko przeszłe ceny zamknięcia.`,
        ] }],
    };
  },
};
