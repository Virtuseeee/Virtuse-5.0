// Support & Feedback (as in CFO Silvia) and the roadmap. The prototype has no
// support backend: the form opens the user's email app with the text filled in,
// so nothing goes anywhere without the user sending it. No financial data is added.

import { useEffect, useState } from 'react'
import type { Lang } from '../core/format'
import { ux } from './strings-ux'

const SUPPORT_EMAIL = 'info@virtuse.com'
const CALL_URL = 'https://calendly.com/virtuseexchange/15-min-consultation?utm_source=cfo&utm_medium=support'

function useEscape(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
}

export function SupportDialog({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const u = ux(lang)
  const [tab, setTab] = useState<'support' | 'feedback'>('support')
  const [text, setText] = useState('')
  useEscape(onClose)
  const subject = tab === 'support' ? u.supportSubject : u.feedbackSubject
  const body = `${text.trim()}\n\n—\nVirtuse CFO (prototype) · ${location.host}${location.pathname} · ${navigator.userAgent.slice(0, 120)}`
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal card acc-purple" role="dialog" aria-modal="true" aria-label={u.supportTitle}>
        <div className="modal-head"><h2>{u.supportTitle}</h2><button className="icon x" onClick={onClose} aria-label={u.cancel}>×</button></div>
        <div className="seg full" role="tablist">
          <button role="tab" aria-selected={tab === 'support'} className={tab === 'support' ? 'on' : ''} onClick={() => setTab('support')}>{u.supportTab}</button>
          <button role="tab" aria-selected={tab === 'feedback'} className={tab === 'feedback' ? 'on' : ''} onClick={() => setTab('feedback')}>{u.feedbackTab}</button>
        </div>
        <p className="muted small">{tab === 'support' ? u.supportLead : u.feedbackLead}</p>
        <label className="fld">
          <span className="fl">{tab === 'support' ? u.supportLabel : u.feedbackLabel}</span>
          <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={tab === 'support' ? u.supportPh : u.feedbackPh} />
        </label>
        <div className="drop-note"><b>{u.attach}</b><span className="muted small">{u.attachHint}</span></div>
        <p className="muted small">{u.supportMail} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. {u.supportNoData}</p>
        <div className="call-box">
          <b>{u.callTitle}</b>
          <p className="muted small">{u.callLead}</p>
          <a href={CALL_URL} target="_blank" rel="noopener">{u.callCta}</a>
        </div>
        <div className="modal-foot">
          <span className="grow" />
          <button className="ghost" onClick={onClose}>{u.cancel}</button>
          <a className={`btn-pill ${text.trim() ? '' : 'disabled'}`} aria-disabled={!text.trim()} href={text.trim() ? mailto : undefined} onClick={() => { if (text.trim()) setTimeout(onClose, 300) }}>{u.supportSend}</a>
        </div>
      </div>
    </div>
  )
}

export function RoadmapDialog({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const u = ux(lang)
  useEscape(onClose)
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal card acc-yellow" role="dialog" aria-modal="true" aria-label={u.roadmapTitle}>
        <div className="modal-head"><h2>{u.roadmapTitle}</h2><button className="icon x" onClick={onClose} aria-label={u.cancel}>×</button></div>
        <ol className="roadmap">{u.roadmapItems.map(([h, p], i) => <li key={h} className={i === 0 ? 'done' : ''}><b>{h}</b><span className="muted">{p}</span></li>)}</ol>
      </div>
    </div>
  )
}
