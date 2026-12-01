// Document vault: files the user keeps next to their numbers (tax returns,
// deeds, insurance policies, wills). Each file is encrypted on the device with
// a key derived from a passphrase (PBKDF2-SHA256, 310,000 rounds → AES-GCM 256)
// and stored in this browser's IndexedDB. Nothing is uploaded and no model
// reads the files.

export const DOC_CATEGORIES = ['tax', 'property', 'insurance', 'investments', 'legal', 'other'] as const
export type DocCategory = (typeof DOC_CATEGORIES)[number]

export const MAX_DOC_BYTES = 25 * 1024 * 1024
export const ACCEPTED = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.heic', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt']

export interface DocMeta {
  id: string
  name: string
  type: string
  size: number
  addedAt: string
  category: DocCategory
}

const ITERATIONS = 310_000
const enc = new TextEncoder()
const dec = new TextDecoder()
const CHECK = 'virtuse-cfo-docs'

export function accepted(name: string): boolean {
  const n = name.toLowerCase()
  return ACCEPTED.some((ext) => n.endsWith(ext))
}

/** First guess for the category from the file name. The user can change it. */
export function guessCategory(name: string): DocCategory {
  const n = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/dan|tax|priznan|dppo|dpfo|potvrdenie o prijm/.test(n)) return 'tax'
  if (/kataster|list vlastnictva|\blv\b|kupna zmluva|najom|deed|lease|hypo|mortgage|nehnutel/.test(n)) return 'property'
  if (/poist|insur|pzp|kasko/.test(n)) return 'insurance'
  if (/vypis|statement|broker|portfolio|etf|akcie|fond|kraken|xtb|ibkr|trading/.test(n)) return 'investments'
  if (/zavet|testament|\bwill\b|plna moc|power of attorney|zmluva|contract|notar|trust/.test(n)) return 'legal'
  return 'other'
}

export async function deriveDocKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export interface Box { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer }

export async function encryptBytes(key: CryptoKey, plain: ArrayBuffer): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)))
  return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain) }
}

export async function decryptBytes(key: CryptoKey, box: Box): Promise<ArrayBuffer> {
  try {
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.data)
  } catch {
    throw new Error('wrong_passphrase')
  }
}

/* ------------------------------------------------------------- IndexedDB */

const DB = 'vcfo-docs'
interface Row { id: string; meta: Box; file: Box }
interface Lock { id: 'lock'; salt: Uint8Array<ArrayBuffer>; check: Box }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('docs', { keyPath: 'id' })
      req.result.createObjectStore('lock', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('idb'))
  })
}

function run<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('idb'))
  })
}

export interface DocVault {
  list(): Promise<DocMeta[]>
  add(file: { name: string; type: string; size: number; bytes: ArrayBuffer }, category?: DocCategory): Promise<DocMeta>
  read(id: string): Promise<{ meta: DocMeta; bytes: ArrayBuffer }>
  setCategory(id: string, category: DocCategory): Promise<void>
  remove(id: string): Promise<void>
}

/** true when a vault already exists in this browser (so the page asks to unlock, not to create). */
export async function vaultExists(): Promise<boolean> {
  try {
    const db = await openDb()
    return !!(await run<Lock | undefined>(db, 'lock', 'readonly', (s) => s.get('lock')))
  } catch {
    return false
  }
}

/** Opens the vault with the passphrase, creating it on first use. Throws 'wrong_passphrase' or 'passphrase_short'. */
export async function unlockVault(passphrase: string): Promise<DocVault> {
  if (passphrase.length < 8) throw new Error('passphrase_short')
  const db = await openDb()
  let lock = await run<Lock | undefined>(db, 'lock', 'readonly', (s) => s.get('lock'))
  let key: CryptoKey
  if (!lock) {
    const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)))
    key = await deriveDocKey(passphrase, salt)
    lock = { id: 'lock', salt, check: await encryptBytes(key, enc.encode(CHECK).buffer as ArrayBuffer) }
    await run(db, 'lock', 'readwrite', (s) => s.put(lock))
  } else {
    key = await deriveDocKey(passphrase, lock.salt)
    if (dec.decode(await decryptBytes(key, lock.check)) !== CHECK) throw new Error('wrong_passphrase')
  }
  const metaOf = async (row: Row) => JSON.parse(dec.decode(await decryptBytes(key, row.meta))) as DocMeta
  const sealMeta = (m: DocMeta) => encryptBytes(key, enc.encode(JSON.stringify(m)).buffer as ArrayBuffer)
  return {
    async list() {
      const rows = await run<Row[]>(db, 'docs', 'readonly', (s) => s.getAll())
      const out = await Promise.all(rows.map(metaOf))
      return out.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
    },
    async add(file, category) {
      const meta: DocMeta = { id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, name: file.name.slice(0, 200), type: file.type, size: file.size, addedAt: new Date().toISOString(), category: category ?? guessCategory(file.name) }
      const row: Row = { id: meta.id, meta: await sealMeta(meta), file: await encryptBytes(key, file.bytes) }
      await run(db, 'docs', 'readwrite', (s) => s.put(row))
      return meta
    },
    async read(id) {
      const row = await run<Row | undefined>(db, 'docs', 'readonly', (s) => s.get(id))
      if (!row) throw new Error('missing')
      return { meta: await metaOf(row), bytes: await decryptBytes(key, row.file) }
    },
    async setCategory(id, category) {
      const row = await run<Row | undefined>(db, 'docs', 'readonly', (s) => s.get(id))
      if (!row) return
      const next: Row = { id: row.id, file: row.file, meta: await sealMeta({ ...(await metaOf(row)), category }) }
      await run(db, 'docs', 'readwrite', (s) => s.put(next))
    },
    async remove(id) {
      await run(db, 'docs', 'readwrite', (s) => s.delete(id))
    },
  }
}

/** Deletes every document and the lock from this browser. */
export function wipeVault(): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(DB)
    req.onsuccess = req.onerror = req.onblocked = () => resolve()
  })
}
