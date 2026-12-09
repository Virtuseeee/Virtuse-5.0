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
import { btcHistory, cutRange, type Range } from '../core/history'
import { LineChart } from './Chart'
import { buildAiContext } from '../core/ai-context'
import { aiEndpoint, askAi } from '../core/ai-client'
import { subText } from './strings-sub'
import { start } from './strings-start'
import { mustPay } from '../core/subscription'
import { SubscriptionBox } from './subscription'
import { BankConnectBox, BOOK, btcPriceNote, Fact, ImportBox, ManualBox, PriceBox, VaultBox, importTexts, priceLabel, type ImportHandlers, type Mode, type PriceSrc } from './parts'
import { mergeBanks } from '../core/bank-link'
import { assetCategories, manualBtc } from '../core/manual'
import { radarIdeas } from '../core/radar-ideas'
import { FLAGS } from '../core/flags'
import { strings } from './strings'
import { Cube, type CubeVariant } from './cubes'
import { ux } from './strings-ux'
import { BriefPanel } from './brief'
import { app, radarText, type Page } from './strings-app'

export interface Ctx {
  lang: Lang
  profile: Profile
  price: number
  /** Where `price` comes from (live, last close, typed). */
  priceSrc: PriceSrc
  /** True until the live Bitcoin price has arrived or failed. */
  pricePending?: boolean
  o: Overview
  radar: RadarItem[]
  go: (p: Page, section?: string) => void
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

export const signed = (n: number, lang: Lang, d = 2) => {
  const r = Number(n.toFixed(d))
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${F.pct(Math.abs(r), lang, d)}`
}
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
      <div className="card-head"><h2>{a.cashflowTitle}</h2><span className="k">{F.month(f.month, lang)}</span></div>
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
          x={shown.map((p) => F.month(p.month, lang))}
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

function Composer({ lang, onSend, mode, setMode, modes = ['chat', 'radar'], placeholder, above, left }: { lang: Lang; onSend: (q: string, m: ComposerMode) => void; mode: ComposerMode; setMode: (m: ComposerMode) => void; modes?: ComposerMode[]; placeholder?: string; above?: React.ReactNode; left?: React.ReactNode }) {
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
      {above}
      <div className="composer-bar">
        {left}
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
import { artifacts, type ChatFile } from '../core/chat'
import type { DocMeta, DocVault } from '../core/docs'

export function AskPage({ lang, profile, price, priceSrc, o, mode: appMode, setProfile, go, pending, pendingMode, clearPending, vault, openAdd, importers }: Ctx & { pending: string; pendingMode: ComposerMode; clearPending: () => void; vault: DocVault | null; openAdd: () => void; importers: ImportHandlers }) {
  const chats = profile.chats ?? []
  const setChats = (fn: (c: Chat[]) => Chat[]) => setProfile((p) => ({ ...p, chats: fn(p.chats ?? []) }))
  const a = app(lang)
  // Opens on the greeting, as in CFO Silvia; a question sent from the dashboard opens its chat.
  const [activeId, setActiveId] = useState<string | null>(null)
  const [mode, setMode] = useState<ComposerMode>(pendingMode)
  const [filter, setFilter] = useState('')
  const [hist, setHist] = useState(true)
  const [histTab, setHistTab] = useState<'chat' | 'art'>('chat')
  // Files picked for the next question. Only CSV statements and exports are read (on this device); nothing is uploaded.
  const [picked, setPicked] = useState<{ file: ChatFile; text?: string }[]>([])
  const [menu, setMenu] = useState(false)
  const [vaultDocs, setVaultDocs] = useState<DocMeta[] | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const arts = useMemo(() => artifacts(chats), [chats])
  const items = profile.manualAssets.length + profile.liabilities.length + profile.brokers.length + (profile.banks ?? []).length + (profile.txs.length ? 1 : 0)
  const pickFiles = async (files: File[]) => {
    const next: { file: ChatFile; text?: string }[] = []
    for (const f of files.slice(0, 5)) next.push({ file: { name: f.name, size: f.size, from: 'device' }, text: /\.csv$/i.test(f.name) ? await f.text() : undefined })
    setPicked((x) => [...x, ...next].slice(0, 5))
    setMenu(false)
  }
  const openVaultList = async () => { if (vault) setVaultDocs(await vault.list()) }
  const download = (name: string, text: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const el = document.createElement('a')
    el.href = url
    el.download = name
    el.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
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
    return ask(question, profile, price, BOOK, lang, btcPriceNote(price, priceSrc, lang))
  }

  const endpoint = aiEndpoint(location.hostname)
  const [waiting, setWaiting] = useState(false)

  function send(text: string, m: ComposerMode) {
    const question = text.trim()
    if (!question || waiting) return
    const local = reply(question, m)
    // AI answers are paid: without an active subscription on this device nothing is sent, one note instead.
    const needPay = m === 'chat' && local.kind === 'unknown' && !!endpoint && mustPay(location.hostname)
    const useAi = m === 'chat' && local.kind === 'unknown' && !!endpoint && !needPay
    if (needPay) { local.kind = 'pay'; local.lines = [start(lang).payAi]; local.sources = [] }
    const files = picked.map((x) => x.file)
    const csv = picked.filter((x) => x.text !== undefined)
    // CSV attachments are read like on the import page; other files stay a reference.
    const importNote = csv.length ? (appMode === 'own' ? importTexts(csv.map((x) => x.text!), lang, importers) : ub.attachDemo) : ''
    const fileNote = files.length ? [importNote, files.some((f) => !/\.csv$/i.test(f.name)) ? ub.attachKept : ''].filter(Boolean).join(' ') : ''
    if (fileNote) local.lines = [...local.lines, fileNote]
    setPicked([])
    const msgs: ChatMsg[] = [{ role: 'user', text: question, files: files.length ? files : undefined }, { role: 'cfo', text: '', answer: useAi ? { kind: 'answer', lines: [a.aiThinking], sources: [], ai: true } : local }]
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
      const answer: Answer = r.ok ? r.answer : { ...local, lines: [...local.lines, r.reason === 'limit' ? a.aiLimit : r.reason === 'off' ? a.aiOff : r.reason === 'pay' ? subText(lang).aiPay : a.aiError] }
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

  const artList = arts.length === 0 ? <p className="muted small">{ub.noArtifacts}</p> : (
    <ul className="art-list">
      {arts.map((x, k) => (
        <li key={k}>
          <button className="art-open" onClick={() => setActiveId(x.chatId)}><b>{x.title}</b><small className="basis">{x.kind === 'file' ? `${ub.artFile} · ${x.file!.from === 'vault' ? ub.fromVault : ub.fromDevice}` : ub.artAnswer}</small></button>
          {x.kind === 'answer' && <button className="link" onClick={() => download(`virtuse-cfo-${x.chatId}-${x.index}.txt`, `${x.title}\n\n${x.text}\n`)}>{ub.download}</button>}
        </li>
      ))}
    </ul>
  )
  const composer = (
    <Composer
      lang={lang}
      onSend={send}
      mode={mode}
      setMode={setMode}
      above={picked.length > 0 && <div className="att-row">{picked.map((x, k) => <span key={k} className="att">{x.file.name}<button type="button" aria-label={ux(lang).remove} onClick={() => setPicked((l) => l.filter((_, j) => j !== k))}>×</button></span>)}</div>}
      left={
        <span className="att-menu">
          <button type="button" className="plus" aria-label={ub.attach} aria-expanded={menu} onClick={() => { setMenu((x) => !x); setVaultDocs(null) }}>+</button>
          <input ref={fileInput} type="file" multiple hidden onChange={async (e) => { await pickFiles([...(e.target.files ?? [])]); e.target.value = '' }} />
          {menu && (
            <span className="att-pop" role="menu">
              <button type="button" role="menuitem" onClick={() => fileInput.current?.click()}>{ub.attachDevice}</button>
              {vault ? (
                vaultDocs === null ? <button type="button" role="menuitem" onClick={openVaultList}>{ub.attachVault}</button> : vaultDocs.length === 0 ? <span className="muted small">{ub.vaultEmpty}</span> : vaultDocs.slice(0, 8).map((d) => (
                  <button type="button" role="menuitem" key={d.id} onClick={() => { setPicked((l) => [...l, { file: { name: d.name, size: d.size, from: 'vault' as const } }].slice(0, 5)); setMenu(false) }}>{d.name}</button>
                ))
              ) : <button type="button" role="menuitem" onClick={() => go('vault')}>{ub.unlockVault}</button>}
              <span className="muted small">{ub.attachNote}</span>
            </span>
          )}
        </span>
      }
    />
  )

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
            {composer}
            {items < 2 && (
              <div className="low-data">
                <div className="row between"><b className="warn-h">⚠ {ux(lang).res.lowTitle}</b><button onClick={openAdd}>{ux(lang).res.lowCta}</button></div>
                <div className="low-body"><b>{ux(lang).res.lowHead}</b><p>{ub.lowText}</p></div>
              </div>
            )}
            <div className="ask-sugg">
              <div className="tabs-line" role="tablist">
                <button role="tab" aria-selected={sTab === 0} className={sTab === 0 ? 'on' : ''} onClick={() => setSTab(0)}>{ub.suggested}</button>
                <button role="tab" aria-selected={sTab === 1} className={sTab === 1 ? 'on' : ''} onClick={() => setSTab(1)}>{ub.recent}</button>
                <button role="tab" aria-selected={sTab === 2} className={sTab === 2 ? 'on' : ''} onClick={() => setSTab(2)}>{ub.artifacts}{arts.length ? ` (${arts.length})` : ''}</button>
              </div>
              {sTab === 0 ? (
                <ul className="sugg-list">{SUGGESTED[lang].map((x) => <li key={x}><button onClick={() => send(x, 'chat')}>{x}</button></li>)}</ul>
              ) : sTab === 2 ? artList : chats.length === 0 ? <p className="muted small">{ub.noRecent}</p> : (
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
                  <div key={i} className="msg user">{m.text}{m.files && <span className="att-row">{m.files.map((f) => <span key={f.name} className="att">{f.name}</span>)}</span>}</div>
                ) : (
                  <div key={i} className={`msg cfo ${m.answer?.kind}`}>
                    {m.answer?.kind === 'advice' && <span className="tag warn">{a.adviceTag}</span>}
                    {m.answer?.ai && <span className="tag ai" title={a.aiLabelLong}>{a.aiLabel}</span>}
                    {m.answer?.lines.map((l, j) => <p key={j}>{l}</p>)}
                    {m.answer?.kind === 'pay' && <button className="link" onClick={() => go('data', 'subscription')}>{start(lang).payCta} →</button>}
                    {!!m.answer?.sources.length && (
                      <div className="sources">
                        <span>{a.sources}:</span>
                        {m.answer.sources.map((s) => <em key={s}>{m.answer?.ai ? a.aiSources[s] ?? s : s}</em>)}
                      </div>
                    )}
                    {m.answer?.kind !== 'pay' && <button className="link keep" aria-pressed={!!m.saved} onClick={() => setChats((cs) => cs.map((c) => (c.id === active.id ? { ...c, msgs: c.msgs.map((x, k) => (k === i ? { ...x, saved: !x.saved } : x)) } : c)))}>{m.saved ? ub.kept : ub.keep}</button>}
                  </div>
                ),
              )}
              <div ref={end} />
            </div>
            {composer}
            <p className="disclaimer">{a.disclaimer}</p>
          </>
        )}
      </div>
      {hist && (
        <section className="history" aria-labelledby="hist-h">
          <div className="row between"><h2 id="hist-h">{a.history}</h2><button className="icon x" onClick={() => setHist(false)} aria-label={ub.hideHistory}>×</button></div>
          <div className="seg full" role="tablist">
            <button role="tab" aria-selected={histTab === 'chat'} className={histTab === 'chat' ? 'on' : ''} onClick={() => setHistTab('chat')}>{a.modeChat}</button>
            <button role="tab" aria-selected={histTab === 'art'} className={histTab === 'art' ? 'on' : ''} onClick={() => setHistTab('art')}>{ub.artifacts}</button>
          </div>
          {histTab === 'art' ? artList : <>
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
          </>}
          <p className="muted small">{appMode === 'own' ? a.chatsSaved : a.chatsNotSaved}</p>
        </section>
      )}
    </section>
  )
}

/* ------------------------------------------------------------- Research */

export function ResearchPage({ lang, profile, price, priceSrc, o, topics, setTopics, openAdd }: Ctx & { topics: string[]; setTopics: (fn: (t: string[]) => string[]) => void; openAdd: () => void }) {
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
          <section className="card inst-list" aria-labelledby="inst-h">
            <h2 id="inst-h">{a.yourInstruments}</h2>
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
          </section>
          <div className="card inst">
            <p className="muted small">{cur.r.where}</p>
            <h2 className="inst-name">{cur.ins!.name}</h2>
            <dl className="facts">
              {cur.ins!.isin && <Fact k={a.isin} v={cur.ins!.isin} />}
              <Fact k={a.lastClose} v={`${F.money(cur.ins!.price, cur.ins!.currency, lang)} · ${F.date(cur.ins!.date, lang)}`} />
              {cur.r.symbol === 'BTC' && <Fact k={a.priceUsed} v={`${F.eur(price, lang)} · ${priceLabel(priceSrc, lang)}`} />}
              {cur.ins!.changePct !== undefined && <Fact k={a.dayMove} v={signed(cur.ins!.changePct, lang)} />}
              <Fact k={a.yourPosition} v={`${F.qty(cur.r.quantity, lang)} · ${F.eur(cur.r.valueEur, lang)}`} />
              <Fact k={a.share} v={F.pct(cur.r.sharePct, lang)} />
            </dl>
            <h3>{a.virtuseGuides}</h3>
            <ul className="guides">
              {a.guides.map(([label, href]) => <li key={href}><a href={href} target="_blank" rel="noopener">{label} ↗</a></li>)}
            </ul>
            <p className="muted small">{ux(lang).sourceLine(BOOK.prices.source, BOOK.fx.source)}</p>
          </div>
        </section>
      )}
      <BriefPanel lang={lang} price={price} />
    </>
  )
}

/* ------------------------------------------------------------- Radar */

const TOPICS = ['all', 'portfolio', 'tax', 'market', 'spending', 'cash'] as const
type Topic = (typeof TOPICS)[number]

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
  // Topic filter for the suggestions: ready-made rules, rules from the user's numbers and Radar's own notes.
  const [topic, setTopic] = useState<Topic>('all')
  const TEMPLATE_TOPIC: Topic[] = ['market', 'market', 'portfolio', 'portfolio', 'cash', 'portfolio', 'spending']
  const IDEA_TOPIC: Record<string, Topic> = { move: 'market', share: 'portfolio', networth: 'portfolio', fee: 'portfolio', cash: 'cash', expense: 'spending' }
  const IDEA_ICON: Record<string, number> = { move: 2, share: 4, networth: 0, cash: 3, expense: 6, fee: 5 }
  const NOTE_TOPIC: Record<string, Topic> = { move: 'market', tax: 'tax', spending: 'spending', cash: 'cash', fees: 'portfolio', concentration: 'portfolio', debt: 'portfolio', custody: 'portfolio', data: 'portfolio' }
  const sugg = [
    ...a.ruleTemplates.map(([k, text], i) => ({ title: k, text, icon: i, topic: TEMPLATE_TOPIC[i] ?? 'portfolio' })),
    ...(topic === 'all' ? [] : ideas.map((x) => ({ title: `${ur.titles[x.key.split(':')[0]]}${x.symbol ? ` · ${x.symbol}` : ''}`, text: x.text, icon: IDEA_ICON[x.key.split(':')[0]] ?? 0, topic: IDEA_TOPIC[x.key.split(':')[0]] ?? 'portfolio' }))),
  ].filter((x, i, all) => (topic === 'all' || x.topic === topic) && all.findIndex((y) => y.text === x.text) === i)
  const notes = radar.filter((r) => NOTE_TOPIC[r.kind] === topic)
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
              <h2 className="h3">{h}</h2>
              <p className="muted small">{p}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="seg tabs radar-tabs" role="tablist">
        {tabs.filter(([k]) => k !== 'mine' || FLAGS.ideas).map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>

      {tab === 'ideas' && (
        <>
          <div className="chips topic-chips" role="group" aria-label={ur.topicsLabel}>
            {TOPICS.map((k) => <button key={k} className={`chip ${topic === k ? 'on' : ''}`} aria-pressed={topic === k} onClick={() => setTopic(k)}>{ur.topics[k]}</button>)}
          </div>
          {sugg.length > 0 && (
            <section className="sugg-grid">
              {sugg.map((x) => (
                <button key={x.text} className={`sugg ${have.has(x.text) ? 'have' : ''}`} title={have.has(x.text) ? ur.hasOpen : undefined} onClick={() => (have.has(x.text) ? setTab('rules') : onCreate(x.text))}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SUGG_ICONS[x.icon % SUGG_ICONS.length]} /></svg>
                  <span><b>{x.title}{have.has(x.text) && <em className="has">{ur.has}</em>}</b><span>{x.text}</span></span>
                </button>
              ))}
            </section>
          )}
          {topic !== 'all' && (
            <section className="card topic-notes">
              <h3 className="grp">{ur.notesFor(ur.topics[topic])} <span>{notes.length}</span></h3>
              {notes.length === 0 ? <p className="muted small">{sugg.length ? ur.noNotes : ur.noTopic}</p> : <ul className="radar-list">{notes.map((r) => <RadarRow key={r.id} item={r} lang={lang} />)}</ul>}
            </section>
          )}
        </>
      )}
      {tab === 'mine' && (
        <section className="mine">
          <p className="muted small">{groups.length ? ur.mineLead : ur.mineEmpty}</p>
          {groups.map(([g, list]) => (
            <div key={g}>
              <h3 className="grp">{ur.groups[g]} <span>{list.length}</span></h3>
              <div className="sugg-grid">
                {list.map((x) => (
                  <button key={x.key} className={`sugg ${have.has(x.text) ? 'have' : ''}`} title={have.has(x.text) ? ur.hasOpen : undefined} onClick={() => (have.has(x.text) ? setTab('rules') : onCreate(x.text))}>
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

/* ------------------------------------------------------------- Goals */

/* ------------------------------------------------------------- Transactions */

/** Empty state in two equal panels, as in CFO Silvia's Transactions: connect on the left, import on the right. */
/* ------------------------------------------------------------- Data & privacy */

export function DataPage({ lang, profile, price, priceSrc, mode, go, setPrice, own, setOwn, onBroker, onBank, onVaultSaved, bankNote, subNote, pendingBanks, onBankUpdate, onBankRemove }: Ctx & {
  onBank: (a: BankAccount) => void
  bankNote: string
  subNote: string
  pendingBanks: BankAccount[]
  onBankUpdate: (a: BankAccount) => void
  onBankRemove: (sessionId: string) => void
  onVaultSaved: () => void
  setPrice: (n: number, src?: PriceSrc) => void
  own: Profile
  setOwn: (fn: (p: Profile) => Profile) => void
  onBroker: (a: BrokerAccount) => void
}) {
  const a = app(lang)
  const t = strings(lang)
  const [note, setNote] = useState('')
  const aiFacts = useMemo(() => buildAiContext(profile, price, BOOK, new Date().toISOString().slice(0, 10)), [profile, price])
  return (
    <>
      <Head title={a.nav.data} lead={a.titles.data} sub={a.dataLead} />
      <PriceBox lang={lang} price={price} setPrice={setPrice} book={BOOK} src={priceSrc} />
      <SubscriptionBox lang={lang} note={subNote} />
      {mode === 'demo' ? (
        <p className="card muted">{a.demoReadOnly}</p>
      ) : (
        <>
          <ImportBox lang={lang} onTxs={(txs) => setOwn((p) => ({ ...p, txs }))} onBroker={onBroker} onBank={onBank} onNote={setNote} />
          {note && <p className="note" role="status">{note}</p>}
          {bankNote && <p className="note" role="status">{bankNote}</p>}
          <BankConnectBox lang={lang} go={go} accounts={own.banks ?? []} onUpdate={onBankUpdate} onRemove={onBankRemove} />
          <ManualBox lang={lang} profile={own} setProfile={setOwn} />
          <VaultBox lang={lang} profile={own} onOpen={(p) => setOwn(() => (pendingBanks.length ? { ...p, banks: mergeBanks(p.banks, pendingBanks) } : p))} onSaved={onVaultSaved} />
        </>
      )}
      <section className="card" id="leaves">
        <h2>{t.leaves}</h2>
        <h3>{a.aiLeavesTitle}</h3>
        <p className="muted">{a.aiLeavesLead}</p>
        <pre className="payload">{JSON.stringify(aiFacts, null, 2)}</pre>
        <p className="muted small">{t.stays}</p>
      </section>
      <footer className="foot">{t.foot}</footer>
    </>
  )
}
