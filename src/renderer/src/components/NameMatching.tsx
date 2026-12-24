import { useMemo, useState } from 'react'
import { ALL_SYLLABLES, matchNames, nameSyllables, type NameSyllable } from '@engine/matching/names'
import { NAKSHATRAS } from '@engine/names'
import { useApp } from '../lib/store'
import { nameMatchLine } from '../lib/plain'
import { useAnnounce } from '../lib/voice'
import { StarMatch } from './MatchResult'
import { Plain } from './Plain'
import { Rashi } from './RashiIcon'
import { Button, Field, Input, Select } from './ui'

const shown = (s: NameSyllable) => `${s.latin} (${s.devanagari}, ${s.telugu})`

/** The star match from the first syllable of two names, for when birth details are not known. Nothing is stored. */
export function NameMatching() {
  const [groom, setGroom] = useState<Side>({ name: '', pick: '' })
  const [bride, setBride] = useState<Side>({ name: '', pick: '' })
  const [pair, setPair] = useState<{ groom: string; bride: string; a: NameSyllable; b: NameSyllable } | null>(null)
  const [a, b] = [chosen(groom), chosen(bride)]
  const result = useMemo(() => pair && matchNames(pair.a, pair.b), [pair])
  const plain = pair && result && nameMatchLine(pair.groom, pair.bride, result.total)
  useAnnounce(plain)
  const change = (set: (s: Side) => void) => (s: Side) => { set(s); setPair(null) }
  return (
    <>
      <form noValidate className="mb-6" onSubmit={(e) => { e.preventDefault(); if (a && b) setPair({ groom: groom.name.trim(), bride: bride.name.trim(), a, b }) }}>
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Person label="Groom" gender="male" side={groom} onChange={change(setGroom)} />
          <Person label="Bride" gender="female" side={bride} onChange={change(setBride)} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={!a || !b}>Match names</Button>
          <p className="max-w-[70ch] text-sm text-muted">Use the name each person is called by. When the birth details of both are known, matching by them is more exact.</p>
        </div>
      </form>
      {pair && result && (
        <div className="mb-8 space-y-5">
          <Plain text={plain} />
          <StarMatch result={result} names={`${pair.groom} and ${pair.bride}, by name`} />
          <p className="text-sm text-muted">Mars, papa points and dasa sandhi need the birth charts, so they are not part of matching by name.</p>
        </div>
      )}
    </>
  )
}

interface Side { name: string; /** Id of a syllable chosen by hand. */ pick: string }
function chosen(s: Side): NameSyllable | null {
  if (!s.name.trim()) return null
  return ALL_SYLLABLES.find((x) => x.id === s.pick) ?? nameSyllables(s.name)[0] ?? null
}

function Person({ label, gender, side, onChange }: { label: string; gender: 'male' | 'female'; side: Side; onChange: (s: Side) => void }) {
  const profiles = useApp((s) => s.profiles)
  const likely = nameSyllables(side.name)
  const s = chosen(side)
  const people = profiles.filter((p) => p.gender === gender || p.gender === 'other')
  const id = `names-${gender}`
  return (
    <section aria-label={`${label} name`} className="hud p-5">
      <Field label={`${label}’s name`} hint="In English, Hindi or Telugu letters, with the given name first." error={side.name.trim() && !likely.length && !side.pick ? 'This name cannot be read. Choose its first syllable below.' : undefined}>
        {(p) => <><Input {...p} list={id} autoComplete="off" maxLength={120} value={side.name} onChange={(e) => onChange({ name: e.target.value, pick: '' })} /><datalist id={id}>{people.map((x) => <option key={x.id} value={x.name} />)}</datalist></>}
      </Field>
      {side.name.trim() && (
        <div className="mt-4">
          <Field label="First syllable" hint={likely.length > 1 ? 'English letters can stand for more than one sound. Check that this is the right one.' : undefined}>{(p) => (
            <Select {...p} value={s?.id ?? ''} onChange={(e) => onChange({ ...side, pick: e.target.value })}>
              {!s && <option value="" disabled>Choose</option>}
              {likely.length > 0 && <optgroup label="From this name">{likely.map((x) => <option key={x.id} value={x.id}>{shown(x)}</option>)}</optgroup>}
              <optgroup label="All syllables">{ALL_SYLLABLES.filter((x) => !likely.some((y) => y.id === x.id)).map((x) => <option key={x.id} value={x.id}>{shown(x)}</option>)}</optgroup>
            </Select>
          )}</Field>
          {s && <p className="mt-3 flex flex-wrap items-center gap-x-3"><Rashi sign={s.moon.sign} /><span className="text-muted">{NAKSHATRAS[s.moon.nakshatra]}, pada {s.moon.pada}</span></p>}
        </div>
      )}
    </section>
  )
}
