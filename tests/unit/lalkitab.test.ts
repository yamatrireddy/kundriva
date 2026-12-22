import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import bundled from '../../packages/engine/src/lalkitab/ruleset.condensed.json'
import { GRAHAS } from '@engine/astro/ephemeris'
import { analyseLalKitab, lalKitabVarshphal, type LalKitabChart } from '@engine/lalkitab/index'
import { ruleSetSchema } from '@engine/lalkitab/schema'
import { VARSHPHAL_TABLE } from '@engine/lalkitab/varshphalTable'

const rules = ruleSetSchema.parse(bundled)
const chart: LalKitabChart = { Sun: 1, Moon: 4, Mars: 10, Mercury: 1, Jupiter: 9, Venus: 12, Saturn: 10, Rahu: 5, Ketu: 11 }

describe('rule set', () => {
  it('covers every planet in every house', () => {
    for (const g of GRAHAS) expect(rules.effects[g]).toHaveLength(12)
  })
  it('rejects malformed editions', () => {
    expect(ruleSetSchema.safeParse({ ...bundled, version: 'x' }).success).toBe(false)
    expect(ruleSetSchema.safeParse({ ...bundled, extra: 1 }).success).toBe(false)
  })
  it('never lists a planet as both friend and enemy', () => {
    for (const g of GRAHAS) expect(rules.friends[g]!.filter((f) => rules.enemies[g]!.includes(f))).toEqual([])
  })
})

describe('analysis', () => {
  const a = analyseLalKitab(chart, rules)
  const p = (g: string) => a.planets.find((x) => x.graha === g)!
  it('marks exaltation, own and fixed houses', () => {
    expect(p('Sun').status).toEqual(['exalted', 'pakka'])
    expect(p('Moon').status).toEqual(['own', 'pakka'])
    expect(p('Mars').status).toEqual(['exalted'])
  })
  it('finds aspects and sleeping planets', () => {
    expect(p('Moon').aspecting.map((x) => x.graha).sort()).toEqual(['Mars', 'Saturn'])
    expect(p('Ketu').asleep).toBe(true)
    expect(p('Sun').asleep).toBe(false)
  })
  it('finds debts from the rule set', () => {
    const ids = a.debts.map((d) => d.id)
    expect(ids).toContain('self') // Rahu in 5
    expect(ids).toContain('unborn') // Venus in 12
    expect(ids).not.toContain('mother')
  })
  it('flags the blind chart: Mars and Saturn are hostile in the 10th', () => {
    expect(a.chartTypes.map((t) => t.name).join()).toMatch(/Andha/)
  })
})

describe('annual table', () => {
  it('has 120 rows, each a permutation of the houses', () => {
    expect(VARSHPHAL_TABLE).toHaveLength(120)
    for (const row of VARSHPHAL_TABLE) expect([...row].sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })
  it('sends each house to every position once per 12-year block', () => {
    for (let b = 0; b < 10; b++)
      for (let c = 0; c < 12; c++) expect(new Set(VARSHPHAL_TABLE.slice(b * 12, b * 12 + 12).map((r) => r[c])).size).toBe(12)
  })
  it('maps a chart and rejects years outside the table', () => {
    expect(lalKitabVarshphal(chart, 1).Sun).toBe(1)
    expect(lalKitabVarshphal(chart, 2).Sun).toBe(4)
    expect(() => lalKitabVarshphal(chart, 121)).toThrow(RangeError)
  })
})

describe('architecture boundaries', () => {
  const root = 'packages/engine/src'
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  const imports = (f: string) => [...readFileSync(join(root, f), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]!)
  it('engine imports nothing from Node, Electron or the app', () => {
    for (const f of files) for (const i of imports(f)) expect(i, f).toMatch(/^(\.|zod$|astronomy-engine$)/)
  })
  it('Lal Kitab and Vedic interpretation never import each other', () => {
    for (const f of files) {
      const list = imports(f).join(' ')
      if (/^lalkitab/.test(f)) expect(list, f).not.toMatch(/vedic|matching|dasha/)
      if (/^(vedic|matching|dasha|varshphal)/.test(f)) expect(list, f).not.toMatch(/lalkitab/)
    }
  })
})
