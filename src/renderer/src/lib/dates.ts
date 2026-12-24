export const MIN_DATE = '1800-01-01'
export const MAX_DATE = '2100-12-31'
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const two = (s: string | number) => String(s).padStart(2, '0')
export const iso = (y: number, m: number, d: number) => `${y}-${two(m)}-${two(d)}`
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
export const isDate = (s: string) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s)
  return !!m && s >= MIN_DATE && s <= MAX_DATE && +m[2]! >= 1 && +m[2]! <= 12 && +m[3]! >= 1 && +m[3]! <= daysIn(+m[1]!, +m[2]!)
}
export const clampDate = (s: string) => (s < MIN_DATE ? MIN_DATE : s > MAX_DATE ? MAX_DATE : s)

/** Tidies a typed date. Only year-first dates are read: guessing between day-first and month-first could silently change a birth date. */
export function tidyDate(text: string): string {
  const m = /^\s*(\d{4})(?:[-/. ](\d{1,2})[-/. ](\d{1,2})|(\d\d)(\d\d))\s*$/.exec(text)
  return m ? `${m[1]}-${two(m[2] ?? m[4]!)}-${two(m[3] ?? m[5]!)}` : text
}

/** Tidies a typed time to the 24-hour clock: "6:45 pm" becomes "18:45". Anything unclear is left for the form to report. */
export function tidyTime(text: string): string {
  const m = /^\s*(\d{1,2})(?:[:.](\d\d))?(?:[:.](\d\d))?\s*([ap])?\.?(?:m\.?)?\s*$/i.exec(text)
  if (!m || (!m[2] && !m[4])) return text
  let h = Number(m[1])
  if (m[4]) {
    if (h < 1 || h > 12) return text
    h = (h % 12) + (m[4].toLowerCase() === 'p' ? 12 : 0)
  }
  return `${two(h)}:${m[2] ?? '00'}${m[3] ? `:${m[3]}` : ''}`
}

/** Moves by whole months and keeps the day where the month allows it. */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const at = y * 12 + m - 1 + n
  const [year, month] = [Math.floor(at / 12), (at % 12) + 1]
  return clampDate(iso(year, month, Math.min(d, daysIn(year, month))))
}
