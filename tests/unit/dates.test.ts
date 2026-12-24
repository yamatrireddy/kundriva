import { describe, expect, it } from 'vitest'
import { addMonths, isDate, tidyDate, tidyTime } from '../../src/renderer/src/lib/dates'

describe('typed dates and times', () => {
  it.each([['1990/5/7', '1990-05-07'], ['19900507', '1990-05-07'], [' 1990.05.17 ', '1990-05-17'], ['1990-05-17', '1990-05-17']])('reads %s', (a, b) => expect(tidyDate(a)).toBe(b))
  // Day-first and month-first look alike, so neither is guessed.
  it.each(['04-03-1992', '3/4/92', '1990-05', ''])('leaves %s alone', (a) => expect(tidyDate(a)).toBe(a))
  it.each([['6:45 pm', '18:45'], ['12:05 am', '00:05'], ['12 pm', '12:00'], ['7.30', '07:30'], ['06:45:09', '06:45:09'], ['6:45:09 p.m.', '18:45:09']])('reads %s', (a, b) => expect(tidyTime(a)).toBe(b))
  it.each(['13:00 pm', '0:30 am', '7', '1845', ''])('leaves %s alone', (a) => expect(tidyTime(a)).toBe(a))
  it('knows real dates in range', () => {
    expect(['1900-02-29', '2000-02-29', '1799-12-31', '2100-12-31', '1990-13-01', '1990-00-10', '1990-01-00'].map(isDate)).toEqual([false, true, false, true, false, false, false])
  })
  it('moves by months inside the range', () => {
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
    expect(addMonths('2024-01-31', -1)).toBe('2023-12-31')
    expect(addMonths('1800-03-05', -12)).toBe('1800-01-01')
    expect(addMonths('2100-06-05', 240)).toBe('2100-12-31')
  })
})
