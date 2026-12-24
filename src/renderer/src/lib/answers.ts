import { activeDasha } from '@engine/dasha/vimshottari'
import { addDays } from '@engine/astro/time'
import { buildKundali } from '@engine/vedic/kundali'
import { call } from './api'
import type { Question } from './commands'
import { todayIn } from './format'
import { birthLine, clock, dayLine, dayOf, periodLine, rahuKaal, rashifalLine, sign, starLine, tithiLine } from './plain'
import { useApp } from './store'

/** Answers a spoken question from the same calculations the screens use. */
export async function answer(q: Question): Promise<string> {
  const { settings, profiles, profileId } = useApp.getState()
  const { place } = settings
  const now = Date.now()
  if (q.topic === 'time') return `It is ${clock(now, place.timezone)}.`

  if (q.topic === 'rising' || q.topic === 'moon' || q.topic === 'birthStar' || q.topic === 'period' || q.topic === 'chart') {
    const p = profiles.find((x) => x.id === (q.id ?? profileId))
    if (!p) return 'Please add birth details first. Say “new Kundali” to begin.'
    const d = await call('kundali:get', { profileId: p.id })
    const k = buildKundali(d.raw)
    const moon = k.planets[1]!
    switch (q.topic) {
      case 'rising': return `${p.name}'s rising sign is ${sign(k.ascendantSign)}.`
      case 'moon': return `${p.name}'s Moon sign is ${sign(moon.sign)}.`
      case 'birthStar': return `${p.name}'s birth star is ${moon.nakshatra}, part ${moon.pada} of 4.`
      case 'period': return `For ${p.name}: ${periodLine(activeDasha(d.dashas, now, 2), p.timezone) ?? 'no period is running now.'}`
      case 'chart': return `For ${p.name}: ${birthLine({ ascendantSign: k.ascendantSign, moonSign: moon.sign, star: moon.nakshatra })}`
    }
  }

  const today = todayIn(place.timezone)
  if (q.topic === 'rashifal') {
    let of = q.sign
    if (of === undefined) {
      const p = profiles.find((x) => x.id === (q.id ?? profileId))
      if (!p) return 'Please name a sign, for example “horoscope for Leo”, or add birth details first.'
      of = buildKundali((await call('kundali:get', { profileId: p.id })).raw).planets[1]!.sign
    }
    const all = await call('rashifal:day', { date: q.tomorrow ? addDays(today, 1) : today, place })
    return rashifalLine(all.signs[of]!, q.tomorrow ? 'Tomorrow' : 'Today')
  }
  const p = await call('panchang:day', { date: q.tomorrow ? addDays(today, 1) : today, place })
  const day = q.tomorrow ? 'Tomorrow' : 'Today'
  switch (q.topic) {
    case 'tithi': return tithiLine(p, day)
    case 'star': return starLine(p, day)
    case 'rahu': return `${q.tomorrow ? 'Tomorrow, ' : ''}${rahuKaal(p, q.tomorrow ? null : now)}`
    case 'sunrise': return `${day}, sunrise in ${place.placeName} is at ${clock(p.sunrise, p.timezone)}.`
    case 'sunset': return `${day}, sunset in ${place.placeName} is at ${clock(p.sunset, p.timezone)}.`
    case 'goodTime': return `${day}, a good time by tradition is Abhijit Muhurta, from ${clock(p.abhijit.start, p.timezone)} to ${clock(p.abhijit.end, p.timezone)}. ${rahuKaal(p, q.tomorrow ? null : now)}`
    case 'day': return `${day} is ${p.vara.english}, ${dayOf(p.sunrise, p.timezone)}.`
    case 'today': return `${day}: ${dayLine(p, q.tomorrow ? null : now)}`
  }
}
