import { describe, expect, it } from 'vitest'
import { accepted, decryptBytes, deriveDocKey, encryptBytes, guessCategory } from '../src/core/docs'

const salt = new Uint8Array(new ArrayBuffer(16)).fill(7)
const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer

describe('document vault', () => {
  it('encrypts a file so the stored bytes do not contain the content, and decrypts it back', async () => {
    const key = await deriveDocKey('correct horse battery', salt)
    const box = await encryptBytes(key, bytes('Danove priznanie 2025: prijem 12345 EUR'))
    expect(new TextDecoder().decode(box.data)).not.toContain('priznanie')
    expect(new TextDecoder().decode(await decryptBytes(key, box))).toBe('Danove priznanie 2025: prijem 12345 EUR')
  }, 20_000)

  it('refuses a wrong passphrase', async () => {
    const box = await encryptBytes(await deriveDocKey('correct horse battery', salt), bytes('secret'))
    await expect(decryptBytes(await deriveDocKey('wrong passphrase', salt), box)).rejects.toThrow('wrong_passphrase')
  }, 20_000)

  it('takes documents, not programs, and guesses a category from the name', () => {
    expect(accepted('Zmluva.PDF')).toBe(true)
    expect(accepted('scan.jpeg')).toBe(true)
    expect(accepted('setup.exe')).toBe(false)
    expect(accepted('page.html')).toBe(false)
    expect(guessCategory('Daňové priznanie 2025.pdf')).toBe('tax')
    expect(guessCategory('Poistná zmluva byt.pdf')).toBe('insurance')
    expect(guessCategory('List vlastníctva 1234.pdf')).toBe('property')
    expect(guessCategory('Závet.docx')).toBe('legal')
    expect(guessCategory('XTB vypis.csv')).toBe('investments')
    expect(guessCategory('foto.png')).toBe('other')
  })
})
