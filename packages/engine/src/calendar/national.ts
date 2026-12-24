import { DAY_MS, mod } from '../astro/math'

export interface NationalDate {
  /** Saka year. */
  year: number
  /** 0 = Chaitra. */
  month: number
  day: number
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const newYear = (y: number) => Date.UTC(y, 2, isLeap(y) ? 21 : 22)

/** The Indian national calendar, in civil use since 1957. It follows the Gregorian leap years and no observation is needed. */
export function nationalDate(date: string): NationalDate {
  const t = Date.parse(`${date}T00:00:00Z`)
  const civil = Number(date.slice(0, 4))
  const start = t >= newYear(civil) ? civil : civil - 1
  let day = Math.round((t - newYear(start)) / DAY_MS)
  let month = 0
  for (; month < 11; month++) {
    const length = month === 0 ? (isLeap(start) ? 31 : 30) : month < 6 ? 31 : 30
    if (day < length) break
    day -= length
  }
  return { year: start - 78, month: mod(month, 12), day: day + 1 }
}
