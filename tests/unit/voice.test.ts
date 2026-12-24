import { describe, expect, it } from 'vitest'
import { chooseVoice, spokenNotice } from '../../src/renderer/src/lib/voice'

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService })
const zira = v('Microsoft Zira', 'en-US'), david = v('Microsoft David', 'en-US'), george = v('Microsoft George', 'en-GB'), hans = v('Stefan', 'de-DE')

describe('voice', () => {
  it('prefers an Indian English voice, then the nearest English one', () => {
    const heera = v('Microsoft Heera', 'en-IN'), ravi = v('Microsoft Ravi', 'en-IN'), hindi = v('Microsoft Kalpana', 'hi-IN')
    expect(chooseVoice([zira, george, heera, hindi], '')).toBe(heera)
    expect(chooseVoice([george, heera, ravi], '')).toBe(ravi)
    expect(chooseVoice([george, ravi], 'Microsoft George')).toBe(george)
    expect(chooseVoice([zira, david, george], '')).toBe(george)
    expect(chooseVoice([zira, david], '')).toBe(david)
    expect(chooseVoice([zira, george], 'Microsoft Zira')).toBe(zira)
    expect(chooseVoice([hans], '')).toBeNull()
  })
  it('never uses a voice that runs on a server', () => {
    const online = v('Google UK English Male', 'en-GB', false)
    expect(chooseVoice([online, zira], '')).toBe(zira)
    expect(chooseVoice([online], online.name)).toBeNull()
  })
  it('does not read file paths aloud', () => {
    expect(spokenNotice('PDF saved to C:\\Users\\A\\k.pdf')).toBe('PDF saved.')
    expect(spokenNotice('Exported to /home/a/k.json')).toBe('Exported.')
    expect(spokenNotice('Default place saved.')).toBe('Default place saved.')
  })
})
