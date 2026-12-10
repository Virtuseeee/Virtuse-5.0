// Texts added with the UX review of 9 December 2026: first step, saved profile,
// subscription before paid calls, price sources, links back to the site.

import type { Lang } from '../core/format'

const SK = {
  skip: 'Preskočiť na obsah',
  back: 'Späť na virtuse.com',
  backUrl: '/sk/cfo.html',
  // First visit
  startTitle: 'Ako chcete začať?',
  startLead: 'Ukážka Anny má vymyslené čísla, aby ste videli, čo Sophie CFO ukáže. Vlastné údaje zadáte ručne alebo nahráte zo súborov a zostanú len v tomto zariadení.',
  startDemo: 'Vyskúšať ukážku Anny',
  startOwn: 'Použiť vlastné údaje',
  demoBar: 'Pozeráte si ukážku Anny. Čísla sú vymyslené.',
  demoBarCta: 'Použiť vlastné údaje',
  switchedOwn: 'Prepnuté na vlastné údaje.',
  // Saved, encrypted profile
  savedTitle: 'V tomto zariadení máte uložené zašifrované údaje.',
  savedLead: 'Zadajte heslo a otvoria sa. Heslo sa nikam neukladá.',
  savedPass: 'Heslo k uloženým údajom',
  savedOpen: 'Otvoriť',
  savedLater: 'Teraz nie',
  savedWrong: 'Nesprávne heslo.',
  // Subscription before a paid call (nothing is sent without it)
  payAi: 'Na túto otázku odpovedá umelá inteligencia, ktorá je súčasťou predplatného Pro. Bez predplatného sa otázka nikam neposiela.',
  payBank: 'Pripojenie banky je súčasťou predplatného Pro. Bez predplatného sa nikam nič neposiela.',
  payCta: 'Otvoriť predplatné',
  // Prices
  priceLiveNote: (eur: string, time: string) => `Cena Bitcoinu ${eur}: živá cena CoinGecko o ${time}`,
  priceCloseNote: (eur: string, d: string) => `Cena Bitcoinu ${eur}: posledná uzávierka k ${d} (cenník Virtuse)`,
  priceManualNote: (eur: string) => `Cena Bitcoinu ${eur}: zadaná ručne`,
  chgLive: (time: string) => `Denná zmena Bitcoinu: za posledných 24 hodín, živá cena CoinGecko o ${time}.`,
  chgClose: (d: string) => `Denná zmena Bitcoinu: posledná uzávierka k ${d}, cenník Virtuse.`,
  chartSrc: 'Graf 30 a 90 dní: denné ceny CoinGecko.',
  pulseLink: 'Čo sa dnes pohlo na trhu: Virtuse Brief Pulse →',
  consentNeeded: 'Živú cenu z CoinGecko načítame až po súhlase s analytikou v nastaveniach cookies.',
  briefOnly: 'Virtuse Brief: všetky vydania →',
  // Manual assets
  name: 'Názov',
  kind: 'Druh',
  amountEur: 'Suma v eurách',
  amountBad: 'Zadajte názov a sumu v eurách, napríklad 12 346,50.',
}

type Text = typeof SK

const EN: Text = {
  skip: 'Skip to content',
  back: 'Back to virtuse.com',
  backUrl: '/sophie-cfo.html',
  startTitle: 'How would you like to start?',
  startLead: 'Anna’s demo uses made-up numbers, so you can see what Sophie CFO shows. You can enter your own data by hand or load it from files; it stays on this device only.',
  startDemo: 'Try Anna’s demo',
  startOwn: 'Use my own data',
  demoBar: 'You are looking at Anna’s demo. The numbers are made up.',
  demoBarCta: 'Use my own data',
  switchedOwn: 'Switched to your own data.',
  savedTitle: 'You have encrypted data saved on this device.',
  savedLead: 'Enter the passphrase to open it. The passphrase is not stored anywhere.',
  savedPass: 'Passphrase for the saved data',
  savedOpen: 'Open',
  savedLater: 'Not now',
  savedWrong: 'Wrong passphrase.',
  payAi: 'This question is answered by AI, which comes with the Pro subscription. Without a subscription the question is not sent anywhere.',
  payBank: 'Connecting a bank comes with the Pro subscription. Without a subscription nothing is sent anywhere.',
  payCta: 'Open the subscription',
  priceLiveNote: (eur, time) => `Bitcoin price ${eur}: live CoinGecko price at ${time}`,
  priceCloseNote: (eur, d) => `Bitcoin price ${eur}: last close on ${d} (Virtuse price file)`,
  priceManualNote: (eur) => `Bitcoin price ${eur}: entered by hand`,
  chgLive: (time) => `Bitcoin’s daily change: last 24 hours, live CoinGecko price at ${time}.`,
  chgClose: (d) => `Bitcoin’s daily change: last close on ${d}, Virtuse price file.`,
  chartSrc: '30- and 90-day chart: CoinGecko daily prices.',
  pulseLink: "What moved today: Virtuse Brief Pulse →",
  consentNeeded: 'The live price from CoinGecko loads only after you accept analytics in the cookie settings.',
  briefOnly: 'Virtuse Brief: all issues →',
  name: 'Name',
  kind: 'Type',
  amountEur: 'Amount in euros',
  amountBad: 'Enter a name and an amount in euros, for example 12,346.50.',
}

export const start = (lang: Lang): Text => (lang === 'sk' ? SK : EN)
