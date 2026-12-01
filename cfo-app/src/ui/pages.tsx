import { useEffect, useMemo, useRef, useState } from 'react'
import { ask, SUGGESTED, type Answer } from '../core/ask'
import type { Chat, ChatMsg } from '../core/chat'
import { cashFlow, type BankAccount } from '../core/bank'
import type { BrokerAccount } from '../core/brokers'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { portfolioRows } from '../core/holdings'
import type { Profile } from '../core/model'
import type { Overview } from '../core/portfolio'
import { findInstrument } from '../core/prices'
import { DEFAULT_RADAR, type RadarItem } from '../core/radar'
import { checkRules, parseRule, type Rule } from '../core/rules'
import { goalProgress, type Goal } from '../core/goals'
import { btcHistory, cutRange, type Range } from '../core/history'
import { SK_SOURCES, skTaxYears } from '../core/tax-sk'
import { LineChart } from './Chart'
import { buildSummary } from '../core/upload'
import { buildAiContext } from '../core/ai-context'
import { aiEndpoint, askAi } from '../core/ai-client'
import { BankConnectBox, BOOK, Fact, ImportBox, ManualBox, PriceBox, VaultBox, type Mode } from './parts'
import { mergeBanks } from '../core/bank-link'
import { assetCategories, manualBtc } from '../core/manual'
import { radarIdeas } from '../core/radar-ideas'
import { strings } from './strings'
import { Cube, type CubeVariant } from './cubes'
import { ux } from './strings-ux'
import { BriefPanel } from './brief'
import { app, radarText, type Page } from './strings-app'

export interface Ctx {
  lang: Lang
  profile: Profile
  price: number
  o: Overview
  radar: RadarItem[]
  go: (p: Page) => void
  mode: Mode
  setProfile: (fn: (p: Profile) => Profile) => void
}

export function Head({ title, lead, sub, right }: { title: React.ReactNode; lead?: string; sub?: string; right?: React.ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {sub && <p className="sub">{sub}</p>}
      </div>
      {right}
    </header>
  )
}

export function Empty({ lang, go }: { lang: Lang; go: (p: Page) => void }) {
  const a = app(lang)
  return (
    <div className="card empty-state">
      <h2>{a.emptyTitle}</h2>
      <p className="muted">{a.emptyLead}</p>
      <button onClick={() => go('data')}>{a.emptyCta}</button>
    </div>
  )
}

export const signed = (n: number, lang: Lang, d = 2) => `${n > 0 ? '+' : ''}${F.pct(n, lang, d)}`
export const dayClass = (n?: number) => (n === undefined ? '' : n > 0 ? 'up' : n < 0 ? 'down' : '')

export function CashFlowCard({ lang, banks, go }: { lang: Lang; banks: BankAccount[]; go: (p: Page) => void }) {
  const a = app(lang)
  const flows = useMemo(() => cashFlow(banks), [banks])
  const now = new Date().toISOString().slice(0, 7)
  const f = flows.filter((x) => x.month < now).pop() ?? flows[flows.length - 1]
  if (!f) return <div className="card span2 acc-teal"><h2>{a.cashflowTitle}</h2><p className="muted small">{a.cashNone}</p><button className="ghost" style={{ marginTop: 12 }} onClick={() => go('data')}>{a.emptyCta}</button></div>
  const cats = Object.entries(f.byCategory).filter(([c]) => c !== 'investing' && c !== 'transfers').sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0)).slice(0, 5)
  const max = Math.max(...cats.map(([, v]) => v ?? 0), 1)
  return (
    <div className="card span2 acc-teal">
      <div className="card-head"><h2>{a.cashflowTitle}</h2><span className="k">{f.month}</span></div>
      <div className="cf-tiles">
        <div><span className="k">{a.cashIncome}</span><b className="up">{F.eur(f.incomeEur, lang)}</b></div>
        <div><span className="k">{a.cashSpending}</span><b>{F.eur(f.spendingEur, lang)}</b></div>
        <div><span className="k">{a.cashNet}</span><b className={f.netEur < 0 ? 'down' : ''}>{F.eur(f.netEur, lang)}</b></div>
      </div>
      <ul className="cf-bars">
        {cats.map(([c, v]) => (
          <li key={c}><span>{a.cats[c]}</span><i><em style={{ width: `${((v ?? 0) / max) * 100}%` }} /></i><b>{F.eur(v ?? 0, lang)}</b></li>
        ))}
      </ul>
      {!!f.byCategory.investing && <p className="muted small">{a.cashInvesting}: {F.eur(f.byCategory.investing, lang)}</p>}
    </div>
  )
}

export function HistoryCard({ lang, profile, mode }: { lang: Lang; profile: Profile; mode: Mode }) {
  const a = app(lang)
  const [range, setRange] = useState<Range>('1y')
  const today = new Date().toISOString().slice(0, 10)
  const pts = useMemo(() => btcHistory(profile.txs, BOOK.btcMonthlyEur, today, profile.extraBtc + manualBtc(profile)), [profile, today])
  const shown = cutRange(pts, range, today)
  const snaps = profile.snapshots ?? []
  if (pts.length < 2 && snaps.length < 2) return mode === 'own' ? <p className="muted small snap-note">{a.snapNote(snaps.length)}</p> : null
  return (
    <section className="card acc-orange history-card">
      <div className="card-head">
        <h2>{a.chartTitle}</h2>
        <div className="seg small-seg" role="group">
          {(['3m', '1y', '3y', 'all'] as Range[]).map((r) => <button key={r} className={r === range ? 'on' : ''} onClick={() => setRange(r)}>{a.ranges[r]}</button>)}
        </div>
      </div>
      {shown.length >= 2 && (
        <LineChart
          lang={lang}
          x={shown.map((p) => p.month)}
          series={[
            { label: a.chartValue, color: '#f7931a', values: shown.map((p) => p.valueEur) },
            { label: a.chartInvested, color: '#8b949e', values: shown.map((p) => p.investedEur), dashed: true },
          ]}
        />
      )}
      <p className="muted small">{a.chartNote}{mode === 'own' ? ` ${a.snapNote(snaps.length)}` : ''}</p>
      {snaps.length >= 2 && (
        <LineChart lang={lang} height={160} x={snaps.map((s) => s.date)} series={[{ label: a.chartNetWorth, color: '#5faede', values: snaps.map((s) => s.netWorthEur) }]} />
      )}
    </section>
  )
}

export function Tile({ label, value, sub, onClick, acc }: { label: string; value: string; sub?: string; onClick?: () => void; acc: string }) {
  const inner = (
    <>
      <span className="k">{label}</span>
      <span className="v">{value}</span>
      {sub && <span className="s">{sub}</span>}
    </>
  )
  return onClick ? <button className={`kpi clickable acc-${acc}`} onClick={onClick}>{inner}</button> : <div className={`kpi acc-${acc}`}>{inner}</div>
}

export function RadarRow({ item, lang }: { item: RadarItem; lang: Lang }) {
  const a = app(lang)
  const { title, why } = radarText(item, lang)
  return (
    <li className={`radar-item ${item.level}`}>
      <span className="kind">{a.kinds[item.kind]}</span>
      <div>
        <p className="title">{title}</p>
        <p className="muted small">{why}</p>
      </div>
      <span className={`lvl ${item.level}`}>{item.level === 'watch' ? a.watch : a.info}</span>
    </li>
  )
}

/* ------------------------------------------------------------- Composer (shared) */

type ComposerMode = 'chat' | 'radar'

function Composer({ lang, onSend, mode, setMode, modes = ['chat', 'radar'], placeholder }: { lang: Lang; onSend: (q: string, m: ComposerMode) => void; mode: ComposerMode; setMode: (m: ComposerMode) => void; modes?: ComposerMode[]; placeholder?: string }) {
  const a = app(lang)
  const [q, setQ] = useState('')
  return (
    <form className="composer2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { onSend(q.trim(), mode); setQ('') } }}>
      <textarea
        value={q}
        rows={2}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (q.trim()) { onSend(q.trim(), mode); setQ('') } } }}
        placeholder={placeholder ?? (mode === 'radar' ? a.radarPh : a.askPlaceholder)}
        aria-label={a.askTitle}
      />
      <div className="composer-bar">
        {modes.length > 1 ? (
          <div className="seg small-seg" role="group">
            {modes.map((m) => <button type="button" key={m} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}>{m === 'chat' ? a.modeChat : a.modeRadar}</button>)}
          </div>
        ) : <span />}
        <button type="submit" className="send" aria-label={a.askSend}>↑</button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------- Ask */

export type { Chat, ChatMsg } from '../core/chat'

export function AskPage({ lang, profile, price, o, mode: appMode, setProfile, pending, pendingMode, clearPending }: Ctx & { pending: string; pendingMode: ComposerMode; clearPending: () => void }) {
  const chats = profile.chats ?? []
  const setChats = (fn: (c: Chat[]) => Chat[]) => setProfile((p) => ({ ...p, chats: fn(p.chats ?? []) }))
  const a = app(lang)
  // Opens on the greeting, as in CFO Silvia; a question sent from the dashboard opens its chat.
  const [activeId, setActiveId] = useState<string | null>(null)
  const [mode, setMode] = useState<ComposerMode>(pendingMode)
  const [filter, setFilter] = useState('')
  const [hist, setHist] = useState(true)
  const [sTab, setSTab] = useState(0)
  const ub = ux(lang).askBox
  const end = useRef<HTMLDivElement>(null)
  const active = chats.find((c) => c.id === activeId) ?? null
  const symbols = useMemo(() => portfolioRows(profile, price, BOOK, o.assetsEur).map((r) => r.symbol), [profile, price, o.assetsEur])

  function reply(question: string, m: ComposerMode): Answer {
    if (m === 'radar') {
      const rule = parseRule(question, symbols)
      if (!rule) return { kind: 'unknown', lines: [a.ruleNotUnderstood], sources: [] }
      setProfile((p) => ({ ...p, rules: [...(p.rules ?? []), rule] }))
      return { kind: 'answer', lines: [a.ruleAdded(rule.text)], sources: [] }
    }
    return ask(question, profile, price, BOOK, lang)
  }

  const endpoint = aiEndpoint(location.hostname)
  const [waiting, setWaiting] = useState(false)

  function send(text: string, m: ComposerMode) {
    const question = text.trim()
    if (!question || waiting) return
    const local = reply(question, m)
    const useAi = m === 'chat' && local.kind === 'unknown' && !!endpoint
    const msgs: ChatMsg[] = [{ role: 'user', text: question }, { role: 'cfo', text: '', answer: useAi ? { kind: 'answer', lines: [a.aiThinking], sources: [], ai: true } : local }]
    const chatId = active?.id ?? `c${Date.now()}`
    if (active) {
      setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, msgs: [...c.msgs, ...msgs] } : c)))
    } else {
      setChats((cs) => [{ id: chatId, title: question.slice(0, 48), msgs }, ...cs])
      setActiveId(chatId)
    }
    if (!useAi || !endpoint) return
    setWaiting(true)
    askAi(endpoint, question, buildAiContext(profile, price, BOOK, new Date().toISOString().slice(0, 10)), lang).then((r) => {
      const answer: Answer = r.ok ? r.answer : { ...local, lines: [...local.lines, r.reason === 'limit' ? a.aiLimit : r.reason === 'off' ? a.aiOff : a.aiError] }
      setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, msgs: c.msgs.map((x, i) => (i === c.msgs.length - 1 && x.role === 'cfo' ? { ...x, answer } : x)) } : c)))
      setWaiting(false)
    })
  }

  const handled = useRef('')
  useEffect(() => {
    if (!pending) {
      handled.current = ''
      return
    }
    if (handled.current === pending) return
    handled.current = pending
    setMode(pendingMode)
    send(pending, pendingMode)
    clearPending()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [active?.msgs.length])

  const shown = chats.filter((c) => !filter || c.title.toLowerCase().includes(filter.toLowerCase()))

  return (
    <section className={`ask-layout2 ${hist ? '' : 'no-hist'}`}>
      <div className={`chat2 ${active ? '' : 'fresh'}`}>
        <div className="chat-top">
          <p className="eyebrow"><i />{a.titles.ask}</p>
          <div className="row">
            {active && <button className="ghost" onClick={() => setActiveId(null)}>+ {a.newChat}</button>}
            <button className="ghost" onClick={() => setHist((x) => !x)} aria-expanded={hist}>{hist ? ub.hideHistory : ub.showHistory}</button>
          </div>
        </div>
        {!active ? (
          <div className="chat-hero">
            <h1>{ub.hello(new Date().getHours())}</h1>
            <Composer lang={lang} onSend={send} mode={mode} setMode={setMode} />
            <div className="ask-sugg">
              <div className="tabs-line" role="tablist">
                <button role="tab" aria-selected={sTab === 0} className={sTab === 0 ? 'on' : ''} onClick={() => setSTab(0)}>{ub.suggested}</button>
                <button role="tab" aria-selected={sTab === 1} className={sTab === 1 ? 'on' : ''} onClick={() => setSTab(1)}>{ub.recent}</button>
              </div>
              {sTab === 0 ? (
                <ul className="sugg-list">{SUGGESTED[lang].map((x) => <li key={x}><button onClick={() => send(x, 'chat')}>{x}</button></li>)}</ul>
              ) : chats.length === 0 ? <p className="muted small">{ub.noRecent}</p> : (
                <ul className="sugg-list">{chats.slice(0, 6).map((c) => <li key={c.id}><button onClick={() => setActiveId(c.id)}>{c.title || a.untitled}</button></li>)}</ul>
              )}
            </div>
            <p className="disclaimer">{a.askNote}</p>
          </div>
        ) : (
          <>
            <div className="msgs">
              {active.msgs.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} className="msg user">{m.text}</div>
                ) : (
                  <div key={i} className={`msg cfo ${m.answer?.kind}`}>
                    {m.answer?.kind === 'advice' && <span className="tag warn">{a.adviceTag}</span>}
                    {m.answer?.ai && <span className="tag ai" title={a.aiLabelLong}>{a.aiLabel}</span>}
                    {m.answer?.lines.map((l, j) => <p key={j}>{l}</p>)}
                    {!!m.answer?.sources.length && (
                      <div className="sources">
                        <span>{a.sources}:</span>
                        {m.answer.sources.map((s) => <em key={s}>{m.answer?.ai ? a.aiSources[s] ?? s : s}</em>)}
                      </div>
                    )}
                  </div>
                ),
              )}
              <div ref={end} />
            </div>
            <Composer lang={lang} onSend={send} mode={mode} setMode={setMode} />
            <p className="disclaimer">{a.disclaimer}</p>
          </>
        )}
      </div>
      {hist && (
        <aside className="history">
          <div className="row between"><h2>{a.history}</h2><button className="icon x" onClick={() => setHist(false)} aria-label={ub.hideHistory}>×</button></div>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={a.search} aria-label={a.search} />
          {shown.length === 0 ? <p className="muted small">{a.noHistory}</p> : (
            <ul>
              {shown.map((c) => (
                <li key={c.id} className={c.id === activeId ? 'on' : ''}>
                  <button className="chat-title" onClick={() => setActiveId(c.id)}>{c.title || a.untitled}</button>
                  <button className="link" onClick={() => { setChats((cs) => cs.filter((x) => x.id !== c.id)); if (activeId === c.id) setActiveId(null) }} aria-label={a.deleteChat}>×</button>
                </li>
              ))}
            </ul>
          )}
          <p className="muted small">{appMode === 'own' ? a.chatsSaved : a.chatsNotSaved}</p>
        </aside>
      )}
    </section>
  )
}

/* ------------------------------------------------------------- Research */

export function ResearchPage({ lang, profile, price, o, topics, setTopics, openAdd }: Ctx & { topics: string[]; setTopics: (fn: (t: string[]) => string[]) => void; openAdd: () => void }) {
  const a = app(lang)
  const ur = ux(lang).res
  const items = profile.manualAssets.length + profile.liabilities.length + profile.brokers.length + (profile.banks ?? []).length + (profile.txs.length ? 1 : 0)
  const list = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => portfolioRows(profile, price, BOOK, o.assetsEur), [profile, price, o.assetsEur])
  const priced = rows
    .map((r) => ({ r, ins: r.symbol === 'BTC' ? BOOK.prices.instruments.find((i) => i.id === 'BTC') ?? null : findInstrument({ symbol: r.symbol }, BOOK) }))
    .filter((x) => x.ins)
  const [sel, setSel] = useState(0)
  const [tab, setTab] = useState<'ideas' | 'reports'>('ideas')
  const [mode, setMode] = useState<ComposerMode>('chat')
  const cur = priced[Math.min(sel, priced.length - 1)]
  const add = (q: string) => { setTopics((t) => [q, ...t]); setTab('reports') }

  return (
    <>
      <div className="res-top"><p className="eyebrow"><i />{a.nav.research}</p><button className="ghost" onClick={() => { setTab('reports'); list.current?.scrollIntoView({ block: 'center' }) }}>{ur.history}{topics.length ? ` (${topics.length})` : ''}</button></div>
      <section className="research-hero">
        <h1>{a.researchHero}</h1>
        <p className="muted">{a.researchSub}</p>
        <Composer lang={lang} onSend={(q) => add(q)} mode={mode} setMode={setMode} modes={['chat']} placeholder={a.newTopicPh} />
        <div className="tabs-line res-tabs" role="tablist" ref={list}>
          <button role="tab" aria-selected={tab === 'ideas'} className={tab === 'ideas' ? 'on' : ''} onClick={() => setTab('ideas')}>{a.suggested}</button>
          <button role="tab" aria-selected={tab === 'reports'} className={tab === 'reports' ? 'on' : ''} onClick={() => setTab('reports')}>{a.reports}{topics.length ? ` (${topics.length})` : ''}</button>
        </div>
        {tab === 'ideas' ? (
          <ul className="idea-list">{[...a.researchIdeas, ...ur.more].map((x) => <li key={x}><button className="plain-row" onClick={() => add(x)}>{x}</button></li>)}</ul>
        ) : topics.length === 0 ? <p className="muted small">{a.noReports}</p> : (
          <ul className="idea-list">{topics.map((x, i) => <li key={i} className="report-row"><span>{x}</span><em>{a.queued}</em></li>)}</ul>
        )}
        {items < 2 && (
          <div className="low-data">
            <div className="row between"><b className="warn-h">⚠ {ur.lowTitle}</b><button onClick={openAdd}>{ur.lowCta}</button></div>
            <div className="low-body"><b>{ur.lowHead}</b><p>{ur.lowText}</p></div>
          </div>
        )}
        <details className="how-use" open>
          <summary>{ur.howTitle}</summary>
          <div><p>{ur.how1}</p><b>{ur.howQ}</b><p>{ur.how2}</p></div>
        </details>
      </section>
      {priced.length > 0 && (
        <section className="research">
          <aside className="card inst-list">
            <h2>{a.yourInstruments}</h2>
            <ul>
              {priced.map(({ r, ins }, i) => (
                <li key={r.key}>
                  <button className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>
                    <b>{r.symbol}</b>
                    <small>{ins!.name}</small>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <div className="card inst">
            <p className="muted small">{cur.r.where}</p>
            <h2 className="inst-name">{cur.ins!.name}</h2>
            <dl className="facts">
              {cur.ins!.isin && <Fact k={a.isin} v={cur.ins!.isin} />}
              <Fact k={a.lastClose} v={`${F.money(cur.ins!.price, cur.ins!.currency, lang)} · ${F.date(cur.ins!.date, lang)}`} />
              {cur.ins!.changePct !== undefined && <Fact k={a.dayMove} v={signed(cur.ins!.changePct, lang)} />}
              <Fact k={a.yourPosition} v={`${F.qty(cur.r.quantity, lang)} · ${F.eur(cur.r.valueEur, lang)}`} />
              <Fact k={a.share} v={F.pct(cur.r.sharePct, lang)} />
            </dl>
            <h3>{a.virtuseGuides}</h3>
            <ul className="guides">
              {a.guides.map(([label, href]) => <li key={href}><a href={href} target="_blank" rel="noopener">{label} ↗</a></li>)}
            </ul>
            <p className="muted small">{BOOK.prices.source} · {BOOK.fx.source}</p>
          </div>
        </section>
      )}
      <BriefPanel lang={lang} />
    </>
  )
}

/* ------------------------------------------------------------- Radar */

function ruleLine(rule: Rule, actual: number | undefined, symbol: string | undefined, lang: Lang): string {
  if (actual === undefined) return rule.text
  const sk = lang === 'sk'
  switch (rule.kind) {
    case 'move': return sk ? `${symbol}: ${signed(actual, lang)} za deň` : `${symbol}: ${signed(actual, lang)} in a day`
    case 'share_above': return sk ? `${symbol} tvorí ${F.pct(actual, lang)} majetku` : `${symbol} is ${F.pct(actual, lang)} of assets`
    case 'networth_below': return sk ? `Čistý majetok ${F.eur(actual, lang)}` : `Net worth ${F.eur(actual, lang)}`
    case 'btc_fee_above': return sk ? `Poplatky ${F.pct(actual, lang, 2)} z nákupov` : `Fees ${F.pct(actual, lang, 2)} of buys`
    case 'cash_below': return sk ? `Hotovosť ${F.eur(actual, lang)}` : `Cash ${F.eur(actual, lang)}`
    case 'expense_above': return `${symbol}: ${F.eur(actual, lang, 2)}`
  }
}

export function RadarPage({ lang, profile, price, o, radar, prefs, setPrefs, setProfile, onCreate }: Ctx & { prefs: typeof DEFAULT_RADAR; setPrefs: (p: typeof DEFAULT_RADAR) => void; onCreate: (q: string) => void }) {
  const a = app(lang)
  const rules = profile.rules ?? []
  const hits = useMemo(() => checkRules(rules, profile, price, BOOK), [rules, profile, price])
  const fields: [keyof typeof DEFAULT_RADAR, string, number][] = [
    ['movePct', a.moveTh, 0.5],
    ['feePct', a.feeTh, 0.1],
    ['concentrationPct', a.concTh, 5],
    ['cashPct', a.cashTh, 5],
  ]
  const [tab, setTab] = useState<'ideas' | 'mine' | 'rules' | 'feed' | 'settings'>('ideas')
  const ur = ux(lang).rad
  // The three cards light up in turn, as in CFO Silvia. Off with reduced motion.
  const [step, setStep] = useState(0)
  const [still] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (still) return
    const id = setInterval(() => setStep((s) => (s + 1) % 3), 3500)
    return () => clearInterval(id)
  }, [still])
  const ideas = useMemo(() => {
    const rows = portfolioRows(profile, price, BOOK, o.assetsEur)
    const cash = assetCategories(profile, price, BOOK, o.bitcoin.valueEur).find((c) => c.key === 'cash')?.valueEur ?? 0
    return radarIdeas(profile, { rows, netWorthEur: o.netWorthEur, cashEur: cash, btcFeePct: o.bitcoin.feePct }, lang)
  }, [profile, price, o, lang])
  const groups = (['portfolio', 'cash', 'bitcoin'] as const).map((g) => [g, ideas.filter((i) => i.group === g)] as const).filter(([, l]) => l.length)
  const have = new Set(rules.map((r) => r.text))
  const cubes: CubeVariant[] = ['purpose', 'agents', 'speed']
  const tabs: [typeof tab, string][] = [['ideas', a.suggested], ['mine', ur.mine], ['rules', `${a.yourRules}${rules.length ? ` (${rules.length})` : ''}`], ['feed', `${a.autoFeed}${radar.length ? ` (${radar.length})` : ''}`], ['settings', a.settings]]
  return (
    <>
      <Head title={a.radarTitle} lead={a.titles.radar} sub={a.radarLead} right={<button onClick={() => onCreate('')}>{a.create} +</button>} />
      <section className={`how3 ${still ? '' : 'cycle'}`}>
        {a.radarHow.map(([h, p], i) => (
          <div key={h} className={`card how3-card ${i === step ? 'on' : ''}`} onMouseEnter={() => setStep(i)}>
            <div className="how3-art"><Cube variant={cubes[i]} /></div>
            <div className="how3-text">
              <h3>{h}</h3>
              <p className="muted small">{p}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="seg tabs radar-tabs" role="tablist">
        {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>

      {tab === 'ideas' && (
        <section className="sugg-grid">
          {a.ruleTemplates.map(([k, text], i) => (
            <button key={text} className="sugg" onClick={() => onCreate(text)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SUGG_ICONS[i % SUGG_ICONS.length]} /></svg>
              <span><b>{k}</b><span>{text}</span></span>
            </button>
          ))}
        </section>
      )}
      {tab === 'mine' && (
        <section className="mine">
          <p className="muted small">{groups.length ? ur.mineLead : ur.mineEmpty}</p>
          {groups.map(([g, list]) => (
            <div key={g}>
              <h3 className="grp">{ur.groups[g]} <span>{list.length}</span></h3>
              <div className="sugg-grid">
                {list.map((x) => (
                  <button key={x.key} className="sugg" disabled={have.has(x.text)} onClick={() => onCreate(x.text)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SUGG_ICONS[{ move: 2, share: 4, networth: 0, cash: 3, expense: 6, fee: 5 }[x.key.split(':')[0]] ?? 0]} /></svg>
                    <span><b>{ur.titles[x.key.split(':')[0]]}{x.symbol ? ` · ${x.symbol}` : ''}{have.has(x.text) && <em className="has">{ur.has}</em>}</b><span>{x.text}</span></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
      {tab === 'rules' && (
        <section className="card">
          {rules.length === 0 ? <div className="empty-w"><h3>{a.noRules}</h3><button onClick={() => onCreate('')}>{a.create} +</button></div> : (
            <ul className="rule-list">
              {rules.map((r) => {
                const own = hits.filter((h) => h.rule.id === r.id)
                return (
                  <li key={r.id}>
                    <div>
                      <p>{r.text}</p>
                      {own.map((h, i) => <p key={i} className="small hit">● {ruleLine(r, h.actual, h.symbol, lang)}</p>)}
                    </div>
                    <span className={`lvl ${own.length ? 'watch' : ''}`}>{own.length ? a.ruleHit : a.ruleQuiet}</span>
                    <button className="link" onClick={() => setProfile((p) => ({ ...p, rules: (p.rules ?? []).filter((x) => x.id !== r.id) }))}>{a.remove}</button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
      {tab === 'feed' && (
        <section className="card">
          {radar.length === 0 ? <p className="muted">{a.radarEmpty}</p> : <ul className="radar-list">{radar.map((r) => <RadarRow key={r.id} item={r} lang={lang} />)}</ul>}
        </section>
      )}
      {tab === 'settings' && (
        <section className="card settings-card">
          {fields.map(([k, label, step]) => (
            <label key={k} className="setting">
              <span>{label}</span>
              <span className="num">
                <input type="number" min={0} step={step} value={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: Math.max(0, Number(e.target.value) || 0) })} />
                %
              </span>
            </label>
          ))}
          <button className="link" onClick={() => setPrefs(DEFAULT_RADAR)}>Reset</button>
        </section>
      )}
    </>
  )
}

const SUGG_ICONS = [
  'M3 7h18v13H3zM8 7V4h8v3',
  'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4',
  'M3 17l6-6 4 4 8-8M15 7h6v6',
  'M3 6h18v12H3zM3 10h18M7 15h4',
  'M4 20V10M10 20V4M16 20v-8M22 20H2',
  'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
]

/* ------------------------------------------------------------- Tax */

export function TaxPage({ lang, profile, go }: Ctx) {
  const a = app(lang)
  const years = useMemo(() => skTaxYears(profile.txs), [profile.txs])
  const [sel, setSel] = useState(0)
  const y = years[Math.min(sel, Math.max(0, years.length - 1))]
  const withheld = profile.brokers.filter((b) => b.taxWithheldEur > 0)
  const eur2 = (n: number) => F.eur(n, lang, 2)
  const sources = [SK_SOURCES.rates, SK_SOURCES.crypto, SK_SOURCES.filing, SK_SOURCES.health]
  return (
    <>
      <Head title={a.nav.tax} lead={a.titles.tax} sub={a.taxLead} />
      {years.length === 0 ? (
        <div className="card empty-state"><p className="muted">{a.taxNoSales}</p><button onClick={() => go('data')}>{a.emptyCta}</button></div>
      ) : (
        <>
          {years.length > 1 && (
            <div className="seg tabs-years">
              {years.map((x, i) => <button key={x.year} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>{x.year}</button>)}
            </div>
          )}
          <section className="kpis">
            <div className="kpi acc-blue"><span className="k">{a.taxProceeds} {y.year}</span><span className="v">{F.eur(y.proceedsEur, lang)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxCost}</span><span className="v">{F.eur(y.costEur, lang)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxNet}</span><span className={`v ${y.netEur < 0 ? 'down' : ''}`}>{F.eur(y.netEur, lang)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxBase}</span><span className="v">{F.eur(y.baseEur, lang)}</span><span className="s">{a.taxBaseSub}</span></div>
          </section>
          <section className="dash-grid">
            <div className="card span2 acc-blue">
              <h2>{a.taxTotal}</h2>
              {y.incomeTaxEur !== null ? (
                <>
                  <div className="lrow"><span>{a.taxIncome}</span><b>{eur2(y.incomeTaxEur)}</b></div>
                  {y.healthEur !== null && <div className="lrow"><span>{a.taxHealth(F.pct((y.healthRate ?? 0) * 100, lang, 0))}</span><b>{eur2(y.healthEur)}</b></div>}
                  <div className="lrow strong total"><span>{a.taxTotal}</span><b>{eur2(y.incomeTaxEur + (y.healthEur ?? 0))}</b></div>
                  <p className="muted small">{a.taxBandsNote}</p>
                </>
              ) : (
                <>
                  {y.healthEur !== null && <div className="lrow"><span>{a.taxHealth(F.pct((y.healthRate ?? 0) * 100, lang, 0))}</span><b>{eur2(y.healthEur)}</b></div>}
                  <p className="muted small">{a.taxNoBands}</p>
                </>
              )}
              <p className="due">{a.taxDue(F.date(y.dueDate, lang))}</p>
            </div>
            <div className="card span2 acc-yellow">
              <h2>{a.taxAssumptions}</h2>
              <ul className="assume">{a.taxAssumptionList.map((x) => <li key={x}>{x}</li>)}</ul>
              {y.uncoveredBtc > 1e-9 && <p className="warn-line">{a.taxUncovered(F.btc(y.uncoveredBtc, lang))}</p>}
            </div>
          </section>
          <section className="card table-card acc-blue" style={{ marginTop: 14 }}>
            <h2>{a.taxSales} {y.year}</h2>
            <table>
              <thead><tr><th>{a.colDate}</th><th className="r">BTC</th><th className="r">{a.colProceeds}</th><th className="r">{a.colCost}</th><th className="r">{a.colGain}</th></tr></thead>
              <tbody>
                {y.sales.map((x) => (
                  <tr key={x.time}>
                    <td>{F.date(x.time, lang)}</td>
                    <td className="r">{F.btc(x.btc, lang).replace(' BTC', '')}</td>
                    <td className="r">{eur2(x.proceedsEur)}</td>
                    <td className="r">{eur2(x.costEur)}</td>
                    <td className={`r ${x.gainEur < 0 ? 'down' : 'up'}`}>{eur2(x.gainEur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      {withheld.length > 0 && (
        <section className="card acc-blue">
          <h2>{a.taxWithheld}</h2>
          <ul className="items">{withheld.map((b) => <li key={b.source} className="two"><span>{b.source.toUpperCase()}{b.period && <small className="basis">{b.period}</small>}</span><b>{eur2(b.taxWithheldEur)}</b></li>)}</ul>
        </section>
      )}
      <section className="card acc-blue">
        <h2>{a.taxSources}</h2>
        <ul className="guides">{sources.map((u, i) => <li key={u}><a href={u} target="_blank" rel="noopener">{a.taxSourceLabels[i]} ↗</a></li>)}</ul>
      </section>
    </>
  )
}

/* ------------------------------------------------------------- Goals */

export function GoalsPage({ lang, profile, price, setProfile }: Ctx) {
  const a = app(lang)
  const goals = profile.goals ?? []
  const progress = useMemo(() => goalProgress(goals, profile, price, BOOK), [goals, profile, price])
  const [name, setName] = useState('')
  const [kind, setKind] = useState<Goal['kind']>('net_worth')
  const [target, setTarget] = useState('')
  const fmt = (g: Goal, n: number) => (g.kind === 'btc' ? F.btc(n, lang) : F.eur(n, lang))
  return (
    <>
      <Head title={a.nav.goals} lead={a.titles.goals} sub={a.goalsLead} />
      {progress.length === 0 ? <div className="card empty-state"><p className="muted">{a.noGoals}</p></div> : (
        <section className="goal-grid">
          {progress.map((p) => (
            <div key={p.goal.id} className="card goal">
              <div className="card-head">
                <h2>{p.goal.name}</h2>
                <button className="link" onClick={() => setProfile((x) => ({ ...x, goals: (x.goals ?? []).filter((g) => g.id !== p.goal.id) }))}>{a.remove}</button>
              </div>
              <p className="muted small">{a.goalKinds[p.goal.kind]}</p>
              <div className="progress"><span style={{ width: `${p.pct}%` }} /></div>
              <div className="lrow">
                <span>{p.goal.kind === 'debt_free' ? `${fmt(p.goal, p.current)}` : `${fmt(p.goal, p.current)} ${a.goalOf} ${fmt(p.goal, p.target)}`}</span>
                <b>{p.done ? a.goalDone : F.pct(p.pct, lang, 0)}</b>
              </div>
            </div>
          ))}
        </section>
      )}
      <section className="card">
        <h2>{a.addGoal}</h2>
        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          const v = Number(target)
          if (!name.trim() || (kind !== 'debt_free' && !(v > 0))) return
          setProfile((p) => ({ ...p, goals: [...(p.goals ?? []), { id: `g${Date.now()}`, name: name.trim(), kind, target: kind === 'debt_free' ? 0 : v, startDebt: kind === 'debt_free' ? p.liabilities.reduce((s, l) => s + l.balanceEur, 0) : undefined }] }))
          setName(''); setTarget('')
        }}>
          <input placeholder={a.goalName} value={name} onChange={(e) => setName(e.target.value)} aria-label={a.goalName} />
          <select value={kind} onChange={(e) => setKind(e.target.value as Goal['kind'])} aria-label={a.goalTarget}>
            {Object.entries(a.goalKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {kind !== 'debt_free' && <input type="number" min={0} step="any" placeholder={a.goalTarget} value={target} onChange={(e) => setTarget(e.target.value)} aria-label={a.goalTarget} />}
          <button type="submit">{a.addGoal}</button>
        </form>
      </section>
    </>
  )
}

/* ------------------------------------------------------------- Transactions */

/** Empty state in two equal panels, as in CFO Silvia's Transactions: connect on the left, import on the right. */
function ConnectPanels({ lang, go, note }: { lang: Lang; go: (p: Page) => void; note: string }) {
  const u = ux(lang)
  return (
    <>
      <section className="two-panels">
        <div className="card acc-teal"><h2>{u.bankConnect[0]}</h2><p className="muted">{u.bankConnect[1]}</p><button onClick={() => go('data')}>{u.connect}</button></div>
        <div className="card acc-blue"><h2>{u.bankImport[0]}</h2><p className="muted">{u.bankImport[1]}</p><button className="ghost" onClick={() => go('data')}>{u.bankImport[0]}</button></div>
      </section>
      <p className="muted small">{note}</p>
    </>
  )
}

export function TransactionsPage({ lang, profile, go }: Ctx) {
  const a = app(lang)
  const [tab, setTab] = useState(profile.txs.length === 0 && (profile.banks ?? []).length ? 1 : 0)
  const [kind, setKind] = useState<string>('all')
  const txs = [...profile.txs].reverse().filter((x) => kind === 'all' || x.kind === kind)
  const kinds = ['all', ...new Set(profile.txs.map((x) => x.kind))]
  const bankTxs = (profile.banks ?? []).flatMap((b) => b.txs).sort((x, y) => y.date.localeCompare(x.date))
  const cats = ['all', ...new Set(bankTxs.map((x) => x.category))]
  const [cat, setCat] = useState('all')
  return (
    <>
      <Head title={a.nav.transactions} lead={a.titles.transactions} sub={a.txLead} />
      <div className="tabs-line">{a.txTabs.map((x, i) => <button key={x} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>{x}</button>)}</div>
      {tab === 0 && (profile.txs.length === 0 ? <ConnectPanels lang={lang} go={go} note={a.txNone} /> : (
        <section className="card table-card">
          <div className="seg wrap">
            {kinds.map((k) => <button key={k} className={k === kind ? 'on' : ''} onClick={() => setKind(k)}>{k === 'all' ? a.all : a.txKinds[k]}</button>)}
          </div>
          <table>
            <thead><tr><th>{a.colDate}</th><th>{a.colType}</th><th className="r">BTC</th><th className="r">{a.colEur}</th><th className="r">{a.colFee}</th></tr></thead>
            <tbody>
              {txs.map((x) => (
                <tr key={x.id}>
                  <td>{F.date(x.time, lang)}</td>
                  <td>{a.txKinds[x.kind]}</td>
                  <td className="r">{F.btc(x.btc, lang).replace(' BTC', '')}</td>
                  <td className="r">{x.eur ? F.eur(x.eur, lang, 2) : '–'}</td>
                  <td className="r">{x.feeEur ? F.eur(x.feeEur, lang, 2) : x.feeBtc ? F.btc(x.feeBtc, lang) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      {tab === 1 && (bankTxs.length === 0 ? <ConnectPanels lang={lang} go={go} note={a.bankNone} /> : (
        <section className="card table-card">
          <div className="seg wrap">
            {cats.map((k) => <button key={k} className={k === cat ? 'on' : ''} onClick={() => setCat(k)}>{k === 'all' ? a.all : a.cats[k]}</button>)}
          </div>
          <table>
            <thead><tr><th>{a.colDate}</th><th>{a.colDesc}</th><th>{a.colCat}</th><th className="r">{a.colAmount}</th></tr></thead>
            <tbody>
              {bankTxs.filter((x) => cat === 'all' || x.category === cat).map((x, i) => (
                <tr key={i}>
                  <td>{F.date(x.date, lang)}</td>
                  <td>{x.description}</td>
                  <td><small className="basis">{a.cats[x.category]}</small></td>
                  <td className={`r ${x.amountEur > 0 ? 'up' : ''}`}>{F.eur(x.amountEur, lang, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </>
  )
}

/* ------------------------------------------------------------- Data & privacy */

export function DataPage({ lang, profile, price, mode, setPrice, own, setOwn, onBroker, onBank, onVaultSaved, bankNote, pendingBanks, onBankUpdate, onBankRemove }: Ctx & {
  onBank: (a: BankAccount) => void
  bankNote: string
  pendingBanks: BankAccount[]
  onBankUpdate: (a: BankAccount) => void
  onBankRemove: (sessionId: string) => void
  onVaultSaved: () => void
  setPrice: (n: number) => void
  own: Profile
  setOwn: (fn: (p: Profile) => Profile) => void
  onBroker: (a: BrokerAccount) => void
}) {
  const a = app(lang)
  const t = strings(lang)
  const [note, setNote] = useState('')
  const summary = useMemo(() => buildSummary(profile, price, BOOK), [profile, price])
  const aiFacts = useMemo(() => buildAiContext(profile, price, BOOK, new Date().toISOString().slice(0, 10)), [profile, price])
  return (
    <>
      <Head title={a.nav.data} lead={a.titles.data} sub={a.dataLead} />
      <PriceBox lang={lang} price={price} setPrice={setPrice} book={BOOK} />
      {mode === 'demo' ? (
        <p className="card muted">{a.demoReadOnly}</p>
      ) : (
        <>
          <ImportBox lang={lang} onTxs={(txs) => setOwn((p) => ({ ...p, txs }))} onBroker={onBroker} onBank={onBank} onNote={setNote} />
          {note && <p className="note" role="status">{note}</p>}
          {bankNote && <p className="note" role="status">{bankNote}</p>}
          <BankConnectBox lang={lang} accounts={own.banks ?? []} onUpdate={onBankUpdate} onRemove={onBankRemove} />
          <ManualBox lang={lang} profile={own} setProfile={setOwn} />
          <VaultBox lang={lang} profile={own} onOpen={(p) => setOwn(() => (pendingBanks.length ? { ...p, banks: mergeBanks(p.banks, pendingBanks) } : p))} onSaved={onVaultSaved} />
        </>
      )}
      <section className="card">
        <h2>{t.leaves}</h2>
        <p className="muted">{t.leavesLead}</p>
        <pre className="payload">{JSON.stringify(summary, null, 2)}</pre>
        <p className="muted small">{t.stays}</p>
        <h3>{a.aiLeavesTitle}</h3>
        <p className="muted">{a.aiLeavesLead}</p>
        <pre className="payload">{JSON.stringify(aiFacts, null, 2)}</pre>
      </section>
      <footer className="foot">{t.foot}</footer>
    </>
  )
}
