// Portfolios as in CFO Silvia: a selector (all, one, or a new one) and the
// "New portfolio" dialog (a person or an entity, type, name, notes).

import { useEffect, useState } from 'react'
import type { Lang } from '../core/format'
import type { Profile } from '../core/model'
import * as F from '../core/format'
import { BROKER_NAMES } from '../core/brokers'
import { ENTITY_TYPES, itemCount, itemsIn, MAIN, moveItems, PERSON_TYPES, portfolios, removePortfolio, savePortfolio, type Owner, type Portfolio, type Scope } from '../core/portfolios'
import { useEscape } from './hooks'
import { ux } from './strings-ux'

export const pfName = (x: Portfolio, lang: Lang) => x.name || ux(lang).pf.mine
const NEW = '__new'

/** Select of portfolios. `all` adds "All portfolios"; `onNew` adds "+ New portfolio…". */
export function PortfolioSelect({ lang, profile, value, onChange, onNew, all, label }: { lang: Lang; profile: Profile; value: Scope; onChange: (v: Scope) => void; onNew?: () => void; all?: boolean; label?: string }) {
  const u = ux(lang)
  const list = portfolios(profile)
  return (
    <label className="sel pf-select">
      {label && <span className="fl">{label}</span>}
      <select aria-label={label ?? u.pf.inPortfolio} value={value} onChange={(e) => (e.target.value === NEW ? onNew?.() : onChange(e.target.value))}>
        {all && <option value="all">{u.allPortfolios}</option>}
        {list.map((x) => <option key={x.id} value={x.id}>{pfName(x, lang)}{x.owner === 'entity' ? ` · ${u.pf.company}` : list.length > 1 ? ` · ${u.pf.personal}` : ''}</option>)}
        {onNew && <option value={NEW}>{u.pf.create}</option>}
      </select>
    </label>
  )
}

let seq = 0

export function PortfolioDialog({ lang, profile, setProfile, editId, onClose }: { lang: Lang; profile: Profile; setProfile: (fn: (p: Profile) => Profile) => void; editId?: string; onClose: (created?: Portfolio) => void }) {
  const u = ux(lang)
  const t = u.pf
  const old = editId ? portfolios(profile).find((x) => x.id === editId) : undefined
  const [owner, setOwner] = useState<Owner>(old?.owner ?? 'person')
  const [type, setType] = useState(old?.type ?? '')
  const [name, setName] = useState(old?.name ?? '')
  const [notes, setNotes] = useState(old?.notes ?? '')
  const [err, setErr] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  }, [onClose])
  const types = owner === 'person' ? PERSON_TYPES : ENTITY_TYPES
  const labels = owner === 'person' ? t.personTypes : t.entityTypes
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!name.trim() || !type) return setErr(true)
    const item: Portfolio = { id: old?.id ?? `pf${Date.now().toString(36)}${seq++}`, name: name.trim(), owner, type, notes: notes.trim() || undefined }
    setProfile((p) => savePortfolio(p, item))
    onClose(item)
  }
  const n = old ? itemCount(profile, old.id) : 0
  return (
    <div className="modal-scrim over" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form className="modal card narrow acc-green" role="dialog" aria-modal="true" aria-label={old ? t.editTitle : t.newTitle} onSubmit={submit} noValidate>
        <div className="modal-head"><h2>{old ? t.editTitle : t.newTitle}</h2><button type="button" className="icon x" onClick={() => onClose()} aria-label={u.cancel}>×</button></div>
        <p className="muted">{t.lead}</p>
        <div className="fld">
          <span className="fl">{t.whose}</span>
          <div className="seg full" role="radiogroup" aria-label={t.whose}>
            {(['person', 'entity'] as Owner[]).map((o) => (
              <button type="button" key={o} role="radio" aria-checked={owner === o} className={owner === o ? 'on' : ''} onClick={() => { if (o !== owner) { setOwner(o); setType('') } }}>{o === 'person' ? t.person : t.entity}</button>
            ))}
          </div>
        </div>
        <label className="fld">
          <span className="fl">{t.type}</span>
          <select value={type} onChange={(e) => setType(e.target.value)} aria-invalid={err && !type}>
            <option value="">{t.chooseType}</option>
            {types.map((x) => <option key={x} value={x}>{labels[x]}</option>)}
          </select>
        </label>
        <label className="fld">
          <span className="fl">{t.name}</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={owner === 'person' ? t.namePhPerson : t.namePhEntity} aria-invalid={err && !name.trim()} maxLength={60} />
        </label>
        <label className="fld">
          <span className="fl">{t.notes} {u.optional}</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t.notesPh} maxLength={300} />
        </label>
        {err && <p className="err small" role="alert">{u.required}</p>}
        {old && old.id !== MAIN && <p className="muted small">{t.removeNote(n)}</p>}
        <div className="modal-foot">
          {old && old.id !== MAIN && <button type="button" className="link" onClick={() => { setProfile((p) => removePortfolio(p, old.id)); onClose() }}>{t.remove}</button>}
          <span className="grow" />
          <button type="button" className="ghost" onClick={() => onClose()}>{u.cancel}</button>
          <button type="submit">{old ? u.save : t.createBtn}</button>
        </div>
      </form>
    </div>
  )
}

const badge = (x: Portfolio, lang: Lang) => {
  const t = ux(lang).pf
  return x.id === MAIN ? t.main : x.owner === 'entity' ? t.entityTypes[x.type] ?? t.company : t.personal
}

/** "Manage portfolios" as in CFO Silvia: every portfolio with its value, and Edit, Move items and Delete per row. */
export function ManageDialog({ lang, profile, setProfile, valueOf, onEdit, onNew, onClose, onToast }: { lang: Lang; profile: Profile; setProfile: (fn: (p: Profile) => Profile) => void; valueOf: (id: string) => number; onEdit: (id: string) => void; onNew: () => void; onClose: () => void; onToast: (m: string) => void }) {
  const u = ux(lang)
  const t = u.pf
  const list = portfolios(profile)
  const [menu, setMenu] = useState<string | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const [del, setDel] = useState<string | null>(null)
  const [sel, setSel] = useState<string[]>([])
  const [to, setTo] = useState('')
  useEscape(() => (menu ? setMenu(null) : from ? setFrom(null) : del ? setDel(null) : onClose()))
  const src = from ? list.find((x) => x.id === from) : undefined
  const items = src ? itemsIn(profile, src.id, (s) => BROKER_NAMES[s as keyof typeof BROKER_NAMES] ?? s) : []
  const targets = list.filter((x) => x.id !== from)
  const target = targets.find((x) => x.id === to) ?? targets[0]
  const startMove = (id: string) => { setMenu(null); setDel(null); setFrom(id); setSel([]); setTo('') }
  const doMove = () => {
    if (!target || !sel.length) return
    setProfile((p) => moveItems(p, sel, target.id))
    onToast(t.moved(sel.length, pfName(target, lang)))
    setFrom(null)
  }
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal card narrow acc-green manage" role="dialog" aria-modal="true" aria-label={t.manageTitle}>
        <div className="modal-head"><h2>{src ? t.moveTitle(pfName(src, lang)) : t.manageTitle}</h2><button type="button" className="icon x" onClick={onClose} aria-label={u.cancel}>×</button></div>
        {!src && (
          <>
            <p className="muted">{t.manageLead}</p>
            <ul className="pf-list">
              {list.map((x) => (
                <li key={x.id}>
                  <span className={`pf-dot ${x.owner}`} aria-hidden="true">{pfName(x, lang).slice(0, 1).toUpperCase()}</span>
                  <span className="pf-nm"><b>{pfName(x, lang)}</b><small className="tag">{badge(x, lang)}</small></span>
                  <b className="pf-val">{F.eur(valueOf(x.id), lang)}</b>
                  <span className="pf-menu">
                    <button type="button" className="icon" aria-haspopup="menu" aria-expanded={menu === x.id} aria-label={t.options(pfName(x, lang))} onClick={() => setMenu(menu === x.id ? null : x.id)}>⋮</button>
                    {menu === x.id && (
                      <span className="pf-pop" role="menu">
                        <button type="button" role="menuitem" onClick={() => { setMenu(null); onEdit(x.id) }}>{t.edit}</button>
                        <button type="button" role="menuitem" onClick={() => startMove(x.id)}>{t.move}</button>
                        {x.id !== MAIN && <button type="button" role="menuitem" className="danger" onClick={() => { setMenu(null); setDel(x.id) }}>{t.del}</button>}
                      </span>
                    )}
                  </span>
                  {del === x.id && (
                    <div className="pf-confirm" role="alert">
                      <span><b>{t.confirmDel(pfName(x, lang))}</b> {t.removeNote(itemCount(profile, x.id))}</span>
                      <button type="button" className="ghost" onClick={() => setDel(null)}>{u.cancel}</button>
                      <button type="button" className="danger" onClick={() => { setProfile((p) => removePortfolio(p, x.id)); setDel(null) }}>{t.del}</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="modal-foot"><span className="grow" /><button type="button" onClick={onNew}>+ {t.newTitle}</button></div>
          </>
        )}
        {src && (
          <>
            {targets.length === 0 ? <p className="muted">{t.moveOne}</p> : items.length === 0 ? <p className="muted">{t.moveNone}</p> : (
              <>
                <label className="check"><input type="checkbox" checked={sel.length === items.length} onChange={(e) => setSel(e.target.checked ? items.map((i) => i.key) : [])} /> <span>{t.selectAll}</span></label>
                <ul className="pf-items">
                  {items.map((i) => (
                    <li key={i.key}><label className="check"><input type="checkbox" checked={sel.includes(i.key)} onChange={(e) => setSel(e.target.checked ? [...sel, i.key] : sel.filter((k) => k !== i.key))} /> <span><b>{i.name}</b><small className="basis">{t.kinds[i.kind]}</small></span></label></li>
                  ))}
                </ul>
                <label className="fld">
                  <span className="fl">{t.moveTo}</span>
                  <select value={target?.id ?? ''} onChange={(e) => setTo(e.target.value)}>{targets.map((x) => <option key={x.id} value={x.id}>{pfName(x, lang)}</option>)}</select>
                </label>
              </>
            )}
            {src.id === MAIN && profile.txs.length > 0 && <p className="muted small">{t.mainOnly}</p>}
            <div className="modal-foot">
              <button type="button" className="ghost" onClick={() => setFrom(null)}>← {t.back}</button>
              <span className="grow" />
              {targets.length > 0 && items.length > 0 && <button type="button" disabled={!sel.length} onClick={doMove}>{t.moveBtn(sel.length)}</button>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
