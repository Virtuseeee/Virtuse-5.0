// Goals in the CFO Silvia layout: an empty card with "Add goal", suggestions
// taken from the user's numbers, goal cards with progress, and one dialog to
// create or edit a goal. Progress is measured, never advised on.

import { useEffect, useMemo, useState } from 'react'
import * as F from '../core/format'
import { goalIdeas, goalProgress, perMonth, type Goal, type GoalIdea, type GoalKind, type GoalProgress } from '../core/goals'
import { Head, type Ctx } from './pages'
import { BOOK } from './parts'
import { app } from './strings-app'
import { ux } from './strings-ux'

const KINDS: GoalKind[] = ['net_worth', 'cash', 'btc', 'debt_free']
type Draft = { id?: string; name: string; note: string; kind: GoalKind; target: string; due: string }

export function GoalsPage({ lang, profile, price, o, setProfile }: Ctx) {
  const a = app(lang)
  const g = ux(lang).goal
  const goals = profile.goals ?? []
  const progress = useMemo(() => goalProgress(goals, profile, price, BOOK), [goals, profile, price])
  const ideas = useMemo(() => goalIdeas(profile, price, BOOK), [profile, price])
  const [draft, setDraft] = useState<Draft | null>(null)
  const today = new Date().toISOString().slice(0, 10)
  const amount = (kind: GoalKind, n: number) => (kind === 'btc' ? F.btc(n, lang) : F.eur(n, lang))
  const blank = (): Draft => ({ name: '', note: '', kind: 'net_worth', target: '', due: '' })
  const fromIdea = (i: GoalIdea): Draft => ({ name: g.ideaNames[i.key], note: '', kind: i.kind, target: i.kind === 'debt_free' ? '' : String(i.target), due: '' })
  const fromGoal = (x: Goal): Draft => ({ id: x.id, name: x.name, note: x.note ?? '', kind: x.kind, target: x.kind === 'debt_free' ? '' : String(x.target), due: x.due ?? '' })
  const current = (kind: GoalKind) => (kind === 'btc' ? o.bitcoin.btc : kind === 'cash' ? o.allocation.find((s) => s.assetClass === 'cash')?.valueEur ?? 0 : kind === 'debt_free' ? o.liabilitiesEur : o.netWorthEur)

  const save = (d: Draft) => {
    const target = d.kind === 'debt_free' ? 0 : Number(d.target.replace(/\s/g, '').replace(',', '.'))
    setProfile((p) => {
      const old = (p.goals ?? []).find((x) => x.id === d.id)
      const item: Goal = { id: d.id ?? `g${Date.now()}`, name: d.name.trim(), kind: d.kind, target, note: d.note.trim() || undefined, due: d.due || undefined, startDebt: d.kind === 'debt_free' ? old?.startDebt ?? p.liabilities.reduce((s, l) => s + l.balanceEur, 0) : undefined }
      return { ...p, goals: old ? (p.goals ?? []).map((x) => (x.id === item.id ? item : x)) : [...(p.goals ?? []), item] }
    })
    setDraft(null)
  }
  const remove = (id: string) => { setProfile((p) => ({ ...p, goals: (p.goals ?? []).filter((x) => x.id !== id) })); setDraft(null) }

  return (
    <>
      <Head title={a.nav.goals} lead={a.titles.goals} sub={a.goalsLead} right={progress.length > 0 ? <button onClick={() => setDraft(blank())}>+ {g.add}</button> : undefined} />
      {progress.length === 0 ? (
        <section className="card goal-empty">
          <h2>{g.emptyTitle}</h2>
          <p className="muted">{g.emptyLead}</p>
          <button onClick={() => setDraft(blank())}>+ {g.add}</button>
        </section>
      ) : (
        <section className="goal-grid">
          {progress.map((p) => <GoalCard key={p.goal.id} p={p} lang={lang} today={today} amount={amount} onEdit={() => setDraft(fromGoal(p.goal))} />)}
        </section>
      )}
      {ideas.length > 0 && (
        <section className="goal-ideas">
          <h3 className="grp">{g.ideas} <span>{ideas.length}</span></h3>
          <div className="sugg-grid">
            {ideas.map((i) => (
              <button key={i.key} className="sugg" onClick={() => setDraft(fromIdea(i))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={IDEA_ICON[i.key]} /></svg>
                <span><b>{g.ideaNames[i.key]}{i.kind !== 'debt_free' && ` · ${amount(i.kind, i.target)}`}</b><span>{g.ideaLead[i.key]}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
      {draft && <GoalDialog lang={lang} draft={draft} current={current} amount={amount} today={today} onSave={save} onRemove={draft.id ? () => remove(draft.id!) : undefined} onClose={() => setDraft(null)} />}
    </>
  )
}

const IDEA_ICON: Record<GoalIdea['key'], string> = {
  reserve: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  net_worth: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  debt_free: 'M3 6h18v12H3zM3 10h18M7 15h4',
  btc: 'M9 4v16M13 4v2M13 18v2M7 6h7a3 3 0 0 1 0 6H7m0 0h8a3 3 0 0 1 0 6H7',
}

function GoalCard({ p, lang, today, amount, onEdit }: { p: GoalProgress; lang: F.Lang; today: string; amount: (k: GoalKind, n: number) => string; onEdit: () => void }) {
  const a = app(lang)
  const g = ux(lang).goal
  const k = p.goal.kind
  const pm = perMonth(p, today)
  const left = k === 'debt_free' ? p.current : Math.max(0, p.target - p.current)
  return (
    <div className={`card goal ${p.done ? 'done' : ''}`}>
      <div className="card-head">
        <h2>{p.goal.name}</h2>
        <button className="link" onClick={onEdit}>{ux(lang).edit}</button>
      </div>
      <p className="muted small">{a.goalKinds[k]}{p.goal.note ? ` · ${p.goal.note}` : ''}</p>
      <div className="goal-num"><b>{p.done ? a.goalDone : F.pct(p.pct, lang, 0)}</b><span className="muted">{k === 'debt_free' ? g.debtLeft(amount(k, p.current), amount(k, Math.max(p.goal.startDebt ?? p.current, p.current))) : `${amount(k, p.current)} ${a.goalOf} ${amount(k, p.target)}`}</span></div>
      <div className="progress" role="progressbar" aria-label={p.goal.name} aria-valuenow={Math.round(p.pct)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${p.pct}%` }} /></div>
      <div className="goal-foot muted small">
        <span>{p.done ? '' : k === 'debt_free' ? g.paid(amount(k, Math.max(0, (p.goal.startDebt ?? p.current) - p.current))) : g.left(amount(k, left))}</span>
        {p.goal.due && <span>{g.by(F.date(p.goal.due, lang))}{!p.done && (pm !== null ? ` · ${g.perMonthShort(amount(k, pm))}` : p.goal.due <= today ? ` · ${g.late}` : '')}</span>}
      </div>
    </div>
  )
}

function GoalDialog({ lang, draft, current, amount, today, onSave, onRemove, onClose }: { lang: F.Lang; draft: Draft; current: (k: GoalKind) => number; amount: (k: GoalKind, n: number) => string; today: string; onSave: (d: Draft) => void; onRemove?: () => void; onClose: () => void }) {
  const a = app(lang)
  const u = ux(lang)
  const g = u.goal
  const [d, setD] = useState(draft)
  const [err, setErr] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }))
  const target = Number(d.target.replace(/\s/g, '').replace(',', '.'))
  const now = current(d.kind)
  const debt = d.kind === 'debt_free'
  const ok = d.name.trim() !== '' && (debt || target > 0)
  // The same arithmetic as on the card, for the numbers typed so far.
  const pm = d.due && (debt || target > 0) ? perMonth({ goal: { id: '', name: '', kind: d.kind, target: debt ? 0 : target, due: d.due }, current: now, target: debt ? 0 : target, pct: 0, done: debt ? now <= 0 : now >= target }, today) : null
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form className="modal card narrow acc-yellow" role="dialog" aria-modal="true" aria-label={d.id ? g.editTitle : g.newTitle} noValidate onSubmit={(e) => { e.preventDefault(); if (!ok) return setErr(true); onSave(d) }}>
        <div className="modal-head"><h2>{d.id ? g.editTitle : g.newTitle}</h2><button type="button" className="icon x" onClick={onClose} aria-label={u.cancel}>×</button></div>
        <p className="muted">{g.lead}</p>
        <label className="fld"><span className="fl">{g.name}</span><input autoFocus value={d.name} maxLength={60} placeholder={g.namePh} aria-invalid={err && !d.name.trim()} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="fld"><span className="fl">{g.note} {u.optional}</span><textarea rows={2} value={d.note} maxLength={200} placeholder={g.notePh} onChange={(e) => set({ note: e.target.value })} /></label>
        <div className="two-flds">
          <label className="fld"><span className="fl">{g.type}</span>
            <select value={d.kind} onChange={(e) => set({ kind: e.target.value as GoalKind })}>{KINDS.map((k) => <option key={k} value={k}>{a.goalKinds[k]}</option>)}</select>
          </label>
          <div className="fld"><span className="fl">{g.current}</span><output className="ro">{amount(d.kind, now)}</output></div>
          {!debt && <label className="fld"><span className="fl">{d.kind === 'btc' ? g.targetBtc : g.target}</span><input inputMode="decimal" value={d.target} placeholder="0" aria-invalid={err && !(target > 0)} onChange={(e) => set({ target: e.target.value })} /></label>}
          <label className="fld"><span className="fl">{g.due} {u.optional}</span><input type="date" value={d.due} min={today} onChange={(e) => set({ due: e.target.value })} /></label>
        </div>
        {debt && <p className="muted small">{g.debtNote}</p>}
        {pm !== null && <p className="note small">{g.perMonth(amount(d.kind, pm))} {g.perMonthNote}</p>}
        {err && !ok && <p className="err small" role="alert">{u.required}</p>}
        <div className="modal-foot">
          {onRemove && <button type="button" className="link" onClick={onRemove}>{u.remove}</button>}
          <span className="grow" />
          <button type="button" className="ghost" onClick={onClose}>{u.cancel}</button>
          <button type="submit">{d.id ? u.save : g.create}</button>
        </div>
      </form>
    </div>
  )
}
