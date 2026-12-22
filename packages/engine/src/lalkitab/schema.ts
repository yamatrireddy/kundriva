import { z } from 'zod'
import { GRAHAS } from '../astro/ephemeris'

const graha = z.enum(GRAHAS)
const house = z.number().int().min(1).max(12)
const text = z.string().trim().min(1).max(600)
const byGraha = <T extends z.ZodType>(v: T) => z.record(graha, v)

/** Everything that differs between Lal Kitab editions or teachers lives in this document. */
export const ruleSetSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,48}$/),
  name: text,
  edition: text,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  source: text,
  pakkaGhar: byGraha(z.array(house).min(1)),
  exalted: byGraha(z.array(house)),
  debilitated: byGraha(z.array(house)),
  own: byGraha(z.array(house)),
  friends: byGraha(z.array(graha)),
  enemies: byGraha(z.array(graha)),
  aspects: z.array(z.strictObject({ from: house, to: house, strength: z.number().min(0).max(100) })).max(60),
  debts: z.array(z.strictObject({ id: z.string().max(40), name: text, planets: z.array(graha).min(1), houses: z.array(house).min(1), afflicts: graha, indication: text, remedy: text })).max(30),
  artificial: z.array(z.strictObject({ pair: z.tuple([graha, graha]), acts: text })).max(40),
  /** For each planet, twelve entries: houses 1 to 12. */
  effects: byGraha(z.array(z.strictObject({ effect: text, remedies: z.array(text).min(1).max(8) })).length(12)),
})
export type LalKitabRuleSet = z.infer<typeof ruleSetSchema>
/** The rule set without its 108 effect entries, which are looked up per placement. */
export type LalKitabRules = Omit<LalKitabRuleSet, 'effects'>
