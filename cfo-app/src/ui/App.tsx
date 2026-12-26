import { useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../core/format'
import { mergeAccount } from '../core/brokers'
import { emptyProfile, type Profile } from '../core/model'
import { overview } from '../core/portfolio'
import { FLAGS } from '../core/flags'
import { DEFAULT_RADAR, radarItems } from '../core/radar'
import { upsertSnapshot } from '../core/history'
import { nickProfile } from '../data/demo'
import { demoInEnglish } from '../data/demo-en'
import type { BankAccount } from '../core/bank'
import { claimKey, readSubReturn, saveSub, subEndpoint } from '../core/subscription'
import { subText, type SubText } from './strings-sub'
import { accountData, bankEndpoint, isEur, mergeBanks, needsResync, openConnection, openSession, readReturn, takePending, toBankAccount } from '../core/bank-link'
import { AskPage, DataPage, RadarPage, ResearchPage } from './pages'
import { TaxPage } from './tax'
import { GoalsPage } from './goals'
import { TransactionsPage } from './transactions'
import { DashboardPage } from './dashboard'
import { PortfolioPage } from './portfolio'
import { VaultPage } from './vault'
import { MAIN, portfolios, scopeProfile, type Scope } from '../core/portfolios'
import { vaultExists, type DocVault } from '../core/docs'
import { ManageDialog, PortfolioDialog, PortfolioSelect, pfName } from './portfolios'
import { AddDialog, type AddTarget } from './add-asset'
import { RoadmapDialog, SupportDialog } from './support'
import { ux } from './strings-ux'
import { BOOK, setBook, setLiveAt, startPrice, type Mode, type PriceSrc } from './parts'
import { withBtcChange } from '../core/prices'
import { loadSealed, open as openSealed } from '../core/vault'
import { start } from './strings-start'
import { StartCard } from './start'
import { InstallButton } from './install'
import { startConsent, useConsent } from './consent'
import { app, type Page } from './strings-app'

const ALL_PAGES: Page[] = ['dashboard', 'ask', 'research', 'radar', 'portfolio', 'vault', 'transactions', 'goals', 'tax', 'data']
const ICONS: Record<Page, string> = {
  dashboard: 'M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z',
  ask: 'M4 5h16v11H8l-4 4z',
  research: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  radar: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 12l6-6',
  portfolio: 'M3 7h18v13H3zM8 7V4h8v3',
  vault: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h6M9 16h6',
  transactions: 'M4 7h13l-3-3M20 17H7l3 3',
  tax: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  goals: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 12h.01',
  data: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
}

/** Pages whose switch is off are not in the menu and cannot be opened by address. */
const pages = (): Page[] => ALL_PAGES.filter((p) => (p !== 'tax' || FLAGS.tax) && (p !== 'research' || FLAGS.research))

export const PAGE_ACC: Record<Page, string> = { dashboard: 'orange', ask: 'purple', research: 'blue', radar: 'pink', portfolio: 'green', vault: 'indigo', transactions: 'teal', tax: 'blue', goals: 'yellow', data: 'gray' }
const SPOT = '.card, .kpi, .tmpl, .type-card, .how3-card'

function readPrefs(): typeof DEFAULT_RADAR {
  try {
    return { ...DEFAULT_RADAR, ...JSON.parse(localStorage.getItem('vcfo-radar') ?? '{}') }
  } catch {
    return DEFAULT_RADAR
  }
}

/** '#data/bank-connect': the part before the slash is the page, the part after it a section on that page. */
const fromHash = (): { page: Page; section: string } => {
  const [p, sec = ''] = location.hash.replace('#', '').split('/')
  return pages().includes(p as Page) ? { page: p as Page, section: sec.replace(/[^a-z-]/g, '') } : { page: 'dashboard', section: '' }
}
const pageFromHash = (): Page => fromHash().page

// Language: ?lang= in the address (sk or en; any other code means English), then the saved choice,
// then the browser language (Slovak or Czech -> Slovak, anything else -> English).
const LANG_KEY = 'vcfo-lang'
function startLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang')
  if (q) return q.toLowerCase() === 'sk' ? 'sk' : 'en'
  try {
    const v = localStorage.getItem(LANG_KEY)
    if (v === 'sk' || v === 'en') return v
  } catch { /* storage blocked */ }
  const nav = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || ''
  return /^(sk|cs)\b/i.test(nav) ? 'sk' : 'en'
}

// First step: the visitor picks the demo or own data once; the choice is kept on this device.
const START_KEY = 'vcfo-start'
function readStart(): Mode | null {
  try {
    const v = localStorage.getItem(START_KEY)
    return v === 'demo' || v === 'own' ? v : null
  } catch {
    return null
  }
}
/** Sections a demo visitor cannot use: going there switches to own data. */
const OWN_SECTIONS = ['bank-connect', 'import']

/** The Virtuse mark from the site, linking back to the Virtuse CFO page in the chosen language. */
function Brand({ lang, id }: { lang: Lang; id: string }) {
  const s = start(lang)
  return (
    <a className="brand" href={s.backUrl} aria-label={`Virtuse CFO – ${s.back}`}>
      <svg className="vmark" viewBox="0 0 760 483" aria-hidden="true"><defs><linearGradient id={`vA${id}`} x1="0" y1="0" x2="0.55" y2="1"><stop offset="0" stopColor="#A5E0FB" /><stop offset="1" stopColor="#5FAEDE" /></linearGradient><linearGradient id={`vB${id}`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor="#4D94EC" /><stop offset="1" stopColor="#2B62C0" /></linearGradient></defs><path fill={`url(#vA${id})`} d="M30 0h220l250 483H280Z" /><path fill={`url(#vB${id})`} d="M510 0h245L645 205H400Z" /></svg>
      <span className="logo">Virtuse</span> <span className="muted">CFO</span>
    </a>
  )
}

export function App() {
  const [lang, setLang] = useState<Lang>(startLang)
  const a = app(lang)
  const [page, setPageState] = useState<Page>(pageFromHash)
  const [section, setSection] = useState(() => fromHash().section)
  const [menuOpen, setMenuOpen] = useState(false)
  const [started, setStarted] = useState<Mode | null>(readStart)
  const [mode, setMode] = useState<Mode>(() => readStart() ?? 'demo')
  // A saved, encrypted profile on this device is offered once per visit (the passphrase is never stored).
  const [sealedOffer, setSealedOffer] = useState(() => loadSealed() !== null)
  const [own, setOwn] = useState<Profile>(() => emptyProfile())
  const [price, setPriceState] = useState(startPrice)
  // Where the Bitcoin price every page uses comes from: the last close in the price file, the live price, or typed by hand.
  const [priceSrc, setPriceSrc] = useState<PriceSrc>('close')
  const [pricePending, setPricePending] = useState(true)
  const setPrice = (n: number, src: PriceSrc = 'manual') => { setPriceState(n); setPriceSrc(src) }
  // CoinGecko and Google Fonts only after consent in the cookie bar; without it the last close stays.
  const consent = useConsent()
  useEffect(() => {
    if (!consent) { setPricePending(false); return }
    let live = true
    const KEY = 'vcfo-btceur'
    // One source for Bitcoin: the live price and its 24-hour change come from the same CoinGecko call,
    // and the change replaces the last close in the price book, so every card shows the same value.
    const use = (n: number, t: number, chg?: number) => {
      if (!live) return
      setLiveAt(t)
      if (typeof chg === 'number' && Number.isFinite(chg)) setBook(withBtcChange(BOOK, chg))
      setPriceState(Math.round(n)); setPriceSrc('live'); setPricePending(false)
    }
    try {
      const sv = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { t: number; p: number; c?: number } | null
      if (sv && Date.now() - sv.t < 300_000 && sv.p > 0) { use(sv.p, sv.t, sv.c); return }
    } catch { /* storage blocked */ }
    fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur&include_24hr_change=true', { signal: AbortSignal.timeout(8000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { bitcoin?: { eur?: number; eur_24h_change?: number } } | null) => {
        if (!j?.bitcoin?.eur) return
        const t = Date.now()
        try { sessionStorage.setItem(KEY, JSON.stringify({ t, p: j.bitcoin.eur, c: j.bitcoin.eur_24h_change })) } catch { /* ignore */ }
        use(j.bitcoin.eur, t, j.bitcoin.eur_24h_change)
      })
      .catch(() => { /* the last close from the price file stays */ })
      .finally(() => { if (live) setPricePending(false) })
    return () => { live = false }
  }, [consent])
  const [prefs, setPrefsState] = useState(readPrefs)
  const [pendingQuestion, setPendingQuestion] = useState('')
  const [pendingMode, setPendingMode] = useState<'chat' | 'radar'>('chat')
  const [demo, setDemo] = useState<Profile>(() => nickProfile())
  const [topics, setTopics] = useState<string[]>([])
  const [vaultSaved, setVaultSaved] = useState(false)
  const [addTarget, setAddTarget] = useState<AddTarget | null>(null)
  const [portTab, setPortTab] = useState(0)
  const [dialog, setDialog] = useState<'support' | 'roadmap' | null>(null)
  const [toast, setToast] = useState('')
  // The unlocked document vault lives here so the chat can list its files; it locks again on reload.
  const [docVault, setDocVault] = useState<DocVault | null>(null)
  const u = ux(lang)
  type AppText = ReturnType<typeof app>
  const [bankNote, setBankNoteFn] = useState<((t: AppText) => string) | null>(null)
  const setBankNote = (fn: (t: AppText) => string) => setBankNoteFn(() => fn)
  const [subNote, setSubNoteFn] = useState<((t: SubText) => string) | null>(null)
  const setSubNote = (fn: (t: SubText) => string) => setSubNoteFn(() => fn)
  // Accounts connected in this visit; merged into the vault when it is opened afterwards.
  const linkedRef = useRef<BankAccount[]>([])
  // The demo persona's labels are Slovak data; the English UI shows them translated.
  const full = useMemo(() => (mode === 'demo' ? (lang === 'en' ? demoInEnglish(demo) : demo) : own), [mode, lang, demo, own])
  const [scopeRaw, setScope] = useState<Scope>('all')
  const pfs = portfolios(full)
  const scope: Scope = scopeRaw !== 'all' && pfs.length > 1 && pfs.some((x) => x.id === scopeRaw) ? scopeRaw : 'all'
  const [pfDialog, setPfDialog] = useState<{ editId?: string } | null>(null)
  const [hasDocs, setHasDocs] = useState(false)
  const [wrote, setWrote] = useState(() => { try { return localStorage.getItem('vcfo-wrote') === '1' } catch { return false } })
  // What every page sees: all portfolios together, or the one that is selected.
  const profile = useMemo(() => scopeProfile(full, scope), [full, scope])
  const setProfile = (fn: (p: Profile) => Profile) => (mode === 'demo' ? setDemo(fn) : setOwn(fn))
  const o = useMemo(() => overview(profile, price, BOOK), [profile, price])
  const oAll = useMemo(() => (profile === full ? o : overview(full, price, BOOK)), [profile, full, o, price])
  const radar = useMemo(() => radarItems(profile, price, BOOK, { ...prefs, today: new Date().toISOString().slice(0, 10) }), [profile, price, prefs])
  const watchCount = radar.filter((r) => r.level === 'watch').length

  useEffect(() => {
    const on = () => { const h = fromHash(); setPageState(h.page); setSection(h.section) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem(LANG_KEY, lang) } catch { /* storage blocked */ }
  }, [lang])
  // The site's cookie bar, after <html lang> is set so it speaks the app's language.
  useEffect(() => { startConsent() }, [])
  // A section in the address (#data/bank-connect): scroll to it and move the focus there once it is on the page.
  useEffect(() => {
    if (!section) return
    if (mode === 'demo' && OWN_SECTIONS.includes(section)) return
    const id = requestAnimationFrame(() => {
      const el = document.getElementById(section)
      if (!el) return
      el.scrollIntoView({ block: 'start' })
      el.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [page, section, mode])
  // Back from Stripe Checkout: ?sub=<session id> or ?sub=cancel
  useEffect(() => {
    const ret = readSubReturn(location.search)
    if (!ret) return
    history.replaceState(null, '', location.pathname + '#data/subscription')
    setPageState('data')
    setSection('subscription')
    if (ret === 'cancel') return setSubNote((t) => t.cancelled)
    const base = subEndpoint(location.hostname)
    if (!base) return
    setSubNote((t) => t.claiming)
    void claimKey(base, ret.session, lang).then((r) => {
      if (r.ok) saveSub(r.value)
      setSubNote((t) => (r.ok ? t.done : r.reason === 'unpaid' ? t.unpaid : r.reason === 'limit' ? t.limit : r.reason === 'off' ? t.off : t.fail))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Back from the bank. Enable Banking: ?code=…&state=… or ?error=…&state=…
  // Igdrasil: ?connection_id=…&status=connected (or failed, expired …).
  useEffect(() => {
    const ret = readReturn(location.search)
    if (!ret) return
    history.replaceState(null, '', location.pathname + '#data/bank-connect')
    setMode('own')
    setPageState('data')
    setSection('bank-connect')
    const base = bankEndpoint(location.hostname)
    const pending = ret.state ? takePending(ret.state) : null
    if (ret.error) return setBankNote((t) => (ret.error === 'access_denied' || ret.error === 'cancelled' ? t.bankCancelled : t.bankFail))
    const igdrasil = ret.provider === 'igdrasil'
    if (!pending || !base || (!igdrasil && !ret.code)) return setBankNote((t) => t.bankStale)
    setBankNote((t) => t.bankReturning)
    void (async () => {
      const s = igdrasil ? await openConnection(base, ret.state!) : await openSession(base, ret.code!)
      if (!s.ok) return setBankNote((t) => (s.reason === 'limit' ? t.bankLimit : t.bankFail))
      const eur = s.value.accounts.filter(isEur)
      const accs: BankAccount[] = []
      for (const acc of eur) {
        let d = await accountData(base, s.value.session_id, acc.uid, undefined)
        // Igdrasil: the first fetch from the bank may still run; ask again a few times.
        for (let i = 0; igdrasil && i < 4 && d.ok && needsResync(acc, d.value); i++) {
          setBankNote((t) => t.bankSyncing)
          await new Promise((r) => setTimeout(r, 15_000))
          d = await accountData(base, s.value.session_id, acc.uid, undefined)
        }
        if (d.ok) accs.push(toBankAccount(s.value, acc, d.value, undefined, ret.provider))
      }
      if (!accs.length) return setBankNote((t) => t.bankFail)
      linkedRef.current = mergeBanks(linkedRef.current, accs)
      setOwn((p) => ({ ...p, banks: mergeBanks(p.banks, accs) }))
      const skipped = s.value.accounts.length - eur.length
      setBankNote((t) => t.bankDone(accs.length, skipped))
    })()
  }, [])
  // One net-worth snapshot a day for own data, kept in the profile (encrypted with it).
  useEffect(() => {
    if (mode !== 'own' || oAll.assetsEur <= 0) return
    const snap = { date: new Date().toISOString().slice(0, 10), netWorthEur: Math.round(oAll.netWorthEur), assetsEur: Math.round(oAll.assetsEur), liabilitiesEur: Math.round(oAll.liabilitiesEur) }
    setOwn((p) => {
      const next = upsertSnapshot(p.snapshots, snap)
      return next === p.snapshots ? p : { ...p, snapshots: next }
    })
  }, [mode, oAll.netWorthEur, oAll.assetsEur, oAll.liabilitiesEur])
  // Cursor spotlight on cards, as on virtuse.com (site-v2.js): .pm only once the pointer really moved.
  useEffect(() => {
    let raf = 0
    let last: Element | null = null
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(SPOT) as HTMLElement | null
      if (last && last !== el) last.classList.remove('pm')
      last = el
      if (!el || raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const r = el.getBoundingClientRect()
        el.classList.add('spot', 'pm')
        el.style.setProperty('--mx', `${e.clientX - r.left}px`)
        el.style.setProperty('--my', `${e.clientY - r.top}px`)
      })
    }
    document.addEventListener('pointermove', move, { passive: true })
    return () => document.removeEventListener('pointermove', move)
  }, [])

  const go = (p: Page, sec = '') => {
    location.hash = sec ? `${p}/${sec}` : p
    setPageState(p)
    setSection(sec)
    setMenuOpen(false)
    if (sec && OWN_SECTIONS.includes(sec) && mode === 'demo') { switchMode('own'); setToast(start(lang).switchedOwn) }
    if (!sec) window.scrollTo(0, 0)
  }
  const setPrefs = (p: typeof DEFAULT_RADAR) => {
    setPrefsState(p)
    try {
      localStorage.setItem('vcfo-radar', JSON.stringify(p))
    } catch {
      /* storage blocked */
    }
  }
  function switchMode(m: Mode) {
    setMode(m)
    setStarted(m)
    try { localStorage.setItem(START_KEY, m) } catch { /* storage blocked */ }
  }
  const openSaved = async (pass: string): Promise<boolean> => {
    const sv = loadSealed()
    if (!sv) { setSealedOffer(false); return false }
    try {
      const p = await openSealed(sv, pass)
      setOwn(() => (linkedRef.current.length ? { ...p, banks: mergeBanks(p.banks, linkedRef.current) } : p))
      setSealedOffer(false)
      switchMode('own')
      return true
    } catch {
      return false
    }
  }

  const ctx = { lang, profile, price, priceSrc, pricePending, o, radar, go, mode, setProfile }
  const [manage, setManage] = useState(false)
  const pfCtx = { full, scope, setScope, newPortfolio: () => setPfDialog({}), managePortfolios: () => setManage(true) }
  const openSupport = () => {
    setMenuOpen(false)
    setDialog('support')
    setWrote(true)
    try { localStorage.setItem('vcfo-wrote', '1') } catch { /* storage blocked */ }
  }
  // A document vault on this device counts as "uploaded a document" in the setup list.
  useEffect(() => {
    let live = true
    vaultExists().then((x) => { if (live) setHasDocs(x) }).catch(() => {})
    return () => { live = false }
  }, [page])
  const importers = {
    onTxs: (txs: Profile['txs']) => setOwn((p) => ({ ...p, txs })),
    onBank: (acc: BankAccount) => setOwn((p) => ({ ...p, banks: [...(p.banks ?? []).filter((b) => b.name !== acc.name), acc] })),
    onBroker: (acc: Parameters<typeof mergeAccount>[1]) => setOwn((p) => ({ ...p, brokers: [...p.brokers.filter((b) => b.source !== acc.source), mergeAccount(p.brokers.find((b) => b.source === acc.source), acc)] })),
  }
  const openAdd = (t: AddTarget) => { setMenuOpen(false); setAddTarget(t) }
  const openPortfolio = (tab: number) => { setPortTab(tab); go('portfolio') }
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(id)
  }, [toast])
  const askWith = (q: string, m: 'chat' | 'radar' = 'chat') => { setPendingQuestion(q); setPendingMode(m); go('ask') }

  return (
    <div className={`shell ${menuOpen ? 'menu-open' : ''}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>{start(lang).skip}</a>
      <aside className="side">
        <div className="side-top">
          <Brand lang={lang} id="s" />
          <button className="icon close-menu" onClick={() => setMenuOpen(false)} aria-label={a.close}>×</button>
        </div>
        <a className="back-site" href={start(lang).backUrl}>← {start(lang).back}</a>
        <div className="side-pf">
          <PortfolioSelect lang={lang} profile={full} value={scope} onChange={setScope} onNew={() => { setMenuOpen(false); setPfDialog({}) }} all />
        </div>
        <nav>
          {pages().map((p) => (
            <a key={p} href={`#${p}`} className={`acc-${PAGE_ACC[p]} ${p === page ? 'on' : ''}`} onClick={(e) => { e.preventDefault(); go(p) }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[p]} /></svg>
              <span>{a.nav[p]}</span>
              {p === 'radar' && watchCount > 0 && <b className="badge">{watchCount}</b>}
            </a>
          ))}
        </nav>
        <div className="side-extra">
          <button className="side-btn" onClick={openSupport}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" /></svg>
            <span>{u.support}</span>
          </button>
          <button className="side-btn" onClick={() => { setMenuOpen(false); setDialog('roadmap') }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" /></svg>
            <span>{u.roadmap}</span>
          </button>
          <InstallButton lang={lang} />
        </div>
        <div className="side-foot">
          <div className="seg full" role="group">
            <button className={mode === 'demo' ? 'on' : ''} onClick={() => switchMode('demo')}>{a.demoChip}</button>
            <button className={mode === 'own' ? 'on' : ''} onClick={() => switchMode('own')}>{a.ownChip}</button>
          </div>
          <div className="row between">
            <span />
            <div className="seg" role="group" aria-label="Language">
              {(['sk', 'en'] as Lang[]).map((l) => (
                <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
              ))}
            </div>
          </div>
        </div>
      </aside>
      <div className="scrim" onClick={() => setMenuOpen(false)} />
      <main id="main" tabIndex={-1} className={`main acc-${PAGE_ACC[page]}`}>
        <header className="mobile-top">
          <button className="icon menu-btn" onClick={() => setMenuOpen(true)} aria-label={a.menu}>☰</button>
          <Brand lang={lang} id="m" />
          <span className="tag">{mode === 'demo' ? a.demoChip : a.ownChip}</span>
        </header>
        <StartCard
          lang={lang}
          started={started}
          mode={mode}
          sealed={sealedOffer && mode === 'own' && own.manualAssets.length + own.liabilities.length + own.brokers.length + own.txs.length + (own.banks ?? []).length === 0}
          onPick={(m) => { switchMode(m); if (m === 'own') setToast(start(lang).switchedOwn) }}
          onOpenSaved={openSaved}
          onDismissSaved={() => setSealedOffer(false)}
        />
        {scope !== 'all' && (
          <p className="scope-note"><span>{u.pf.viewing(pfName(pfs.find((x) => x.id === scope)!, lang))}{scope !== MAIN && profile.manualAssets.length + profile.liabilities.length + profile.brokers.length + (profile.banks ?? []).length === 0 ? ` ${u.pf.emptyScope}` : ''}</span><button className="link" onClick={() => setScope('all')}>{u.pf.showAll}</button></p>
        )}
        {/* first visit: only the start choice, not Nick's dashboard under it (review 16 Dec 2026) */}
        {page === 'dashboard' && started && <DashboardPage {...ctx} onAsk={askWith} setup={mode === 'demo' ? { vault: false, docs: false, research: false, wrote: false } : { vault: vaultSaved, docs: hasDocs, research: topics.length > 0, wrote }} openAdd={openAdd} openPortfolio={openPortfolio} openSupport={openSupport} />}
        {page === 'ask' && <AskPage {...ctx} pending={pendingQuestion} pendingMode={pendingMode} clearPending={() => setPendingQuestion('')} vault={docVault} openAdd={() => openAdd({ side: 'asset' })} importers={importers} />}
        {page === 'research' && <ResearchPage {...ctx} topics={topics} setTopics={setTopics} openAdd={() => openAdd({ side: 'asset' })} />}
        {page === 'radar' && <RadarPage {...ctx} prefs={prefs} setPrefs={setPrefs} onCreate={(q) => askWith(q, 'radar')} />}
        {page === 'portfolio' && <PortfolioPage {...ctx} {...pfCtx} tab={portTab} setTab={setPortTab} openAdd={openAdd} />}
        {page === 'vault' && <VaultPage lang={lang} vault={docVault} setVault={setDocVault} />}
        {page === 'transactions' && (
          <TransactionsPage
            {...ctx}
            full={full}
            scope={scope}
            openAdd={openAdd}
            {...importers}
          />
        )}
        {page === 'tax' && <TaxPage {...ctx} openAdd={openAdd} />}
        {page === 'goals' && <GoalsPage {...ctx} />}
        {page === 'data' && (
          <DataPage
            {...ctx}
            setPrice={setPrice}
            own={own}
            setOwn={setOwn}
            onVaultSaved={() => setVaultSaved(true)}
            bankNote={bankNote ? bankNote(a) : ''}
            subNote={subNote ? subNote(subText(lang)) : ''}
            pendingBanks={linkedRef.current}
            onBankUpdate={(acc) => setOwn((p) => ({ ...p, banks: mergeBanks(p.banks, [acc]) }))}
            onBankRemove={(sid) => {
              linkedRef.current = linkedRef.current.filter((b) => b.link?.sessionId !== sid)
              setOwn((p) => ({ ...p, banks: (p.banks ?? []).filter((b) => b.link?.sessionId !== sid) }))
            }}
            onBank={(acc) => setOwn((p) => ({ ...p, banks: [...(p.banks ?? []).filter((b) => b.name !== acc.name), acc] }))}
            onBroker={(acc) => setOwn((p) => ({ ...p, brokers: [...p.brokers.filter((b) => b.source !== acc.source), mergeAccount(p.brokers.find((b) => b.source === acc.source), acc)] }))}
          />
        )}
      </main>
      {/* phone tab bar: the four most used pages; Menu opens the full side menu */}
      <nav className="tabbar" aria-label={a.menu}>
        {(['dashboard', 'ask', 'portfolio', 'goals'] as Page[]).map((p) => (
          <a key={p} href={`#${p}`} className={p === page ? 'on' : ''} aria-current={p === page ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(p) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[p]} /></svg>
            <span>{p === 'ask' ? (lang === 'sk' ? 'Opýtať sa' : 'Ask') : a.nav[p]}</span>
          </a>
        ))}
        <button onClick={() => setMenuOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          <span>{a.menu}</span>
        </button>
      </nav>
      {addTarget && (
        <AddDialog
          key={`${addTarget.side}${addTarget.type ?? ''}${addTarget.editId ?? ''}`}
          lang={lang}
          profile={full}
          setProfile={setProfile}
          scope={scope}
          target={addTarget}
          demo={mode === 'demo'}
          go={go}
          onClose={(note) => { setAddTarget(null); if (note) setToast(note) }}
        />
      )}
      {manage && <ManageDialog lang={lang} profile={full} setProfile={setProfile} valueOf={(id) => overview(scopeProfile(full, id), price, BOOK).netWorthEur} onEdit={(id) => setPfDialog({ editId: id })} onNew={() => setPfDialog({})} onClose={() => setManage(false)} onToast={setToast} />}
      {pfDialog && <PortfolioDialog lang={lang} profile={full} setProfile={setProfile} editId={pfDialog.editId} onClose={(made) => { setPfDialog(null); if (made && !pfDialog.editId) { setScope(made.id); setToast(u.pf.created(made.name)) } }} />}
      {dialog === 'support' && <SupportDialog lang={lang} onClose={() => setDialog(null)} />}
      {dialog === 'roadmap' && <RoadmapDialog lang={lang} onClose={() => setDialog(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
