import type { Answer } from './ask'

export interface ChatMsg {
  role: 'user' | 'cfo'
  text: string
  answer?: Answer
  /** Files attached to a question. Only the name and size are kept; the bytes stay where they were. */
  files?: ChatFile[]
  /** An answer the user kept as an artifact. */
  saved?: boolean
}

export interface ChatFile { name: string; size: number; from: 'device' | 'vault' }

export interface Artifact { kind: 'file' | 'answer'; chatId: string; chatTitle: string; index: number; title: string; file?: ChatFile; text?: string }

/** Everything attached to or kept from the chats, newest chat first. */
export function artifacts(chats: Chat[]): Artifact[] {
  const out: Artifact[] = []
  for (const c of chats) {
    c.msgs.forEach((m, i) => {
      for (const f of m.files ?? []) out.push({ kind: 'file', chatId: c.id, chatTitle: c.title, index: i, title: f.name, file: f })
      if (m.role === 'cfo' && m.saved && m.answer) out.push({ kind: 'answer', chatId: c.id, chatTitle: c.title, index: i, title: c.msgs[i - 1]?.text || c.title, text: m.answer.lines.join('\n') })
    })
  }
  return out
}

export interface Chat {
  id: string
  title: string
  msgs: ChatMsg[]
}
