import { ayanamsaLabel, type AyanamsaId } from '../astro/ayanamsa'
import { formatDms } from '../astro/math'
import { formatDate, formatTime } from '../astro/time'
import { GRAHA_NAMES, nakshatraOf, SIGN_LORDS, SIGNS } from '../names'
import type { BirthCalendar } from '../calendar'
import { combustName, dignityName, labels, phaseName, retrogradeName, vargaName } from '../i18n/labels'
import { monthName, NAMES, type Lang } from '../i18n/names'
import type { DashaPeriod } from '../dasha/vimshottari'
import { subPeriods } from '../dasha/vimshottari'
import type { KundaliMatch } from '../matching/ashtakoota'
import type { BirthPanchang } from '../panchang'
import type { LalKitabAnalysis } from '../lalkitab'
import type { TajikaYear } from '../varshphal/tajika'
import type { Finding, SadeSatiPhase, VedicAnalysis } from '../vedic/analysis'
import { buildKundali, type RawChart } from '../vedic/kundali'
import { vargaSign } from '../vedic/vargas'
import { chartDrawing, type ChartItem, type ChartStyle } from './chartGeometry'

export interface Person {
  name: string
  birthDate: string
  birthTime: string
  placeName: string
  latitude: number
  longitude: number
  timezone: string
}
export interface ReportDocument { title: string; html: string }

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
/** Every value that reaches a report goes through this function. */
export const esc = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => ESC[c]!)

const CSS = `
@page{size:A4;margin:16mm 15mm 18mm}
*{box-sizing:border-box}body{font:10.5pt/1.5 "Segoe UI","Nirmala UI","Noto Sans","Noto Sans Devanagari","Noto Sans Telugu","DejaVu Sans",sans-serif;color:#231a2e;margin:0}
h1{font:600 24pt/1.15 Georgia,"Nirmala UI","Noto Serif","Noto Sans Devanagari","Noto Sans Telugu",serif;margin:0 0 2mm;color:#7a1f1f}h2{font:600 14pt/1.3 Georgia,"Nirmala UI","Noto Serif","Noto Sans Devanagari","Noto Sans Telugu",serif;margin:8mm 0 2.5mm;color:#7a1f1f;break-after:avoid}
h3{font-size:11pt;margin:4mm 0 1mm;break-after:avoid}p{margin:0 0 2mm}.sub{color:#6b6074}.note{font-size:9pt;color:#6b6074;margin-top:6mm;border-top:1px solid #d9cfc2;padding-top:3mm}
table{width:100%;border-collapse:collapse;font-size:9.5pt}th{text-align:left;font-weight:600;color:#6b6074;border-bottom:1.5px solid #b98b3e}th,td{padding:1.3mm 2mm 1.3mm 0;vertical-align:top}td{border-bottom:1px solid #ece4d8}tr{break-inside:avoid}.k td:nth-child(-n+2){white-space:nowrap}.d{white-space:nowrap}
.n{text-align:right;font-variant-numeric:tabular-nums}.charts{display:flex;gap:10mm;margin:4mm 0}.charts figure{flex:1;margin:0;break-inside:avoid}figcaption{text-align:center;margin-top:1.5mm;color:#6b6074}
.item{break-inside:avoid;margin-bottom:3mm}ul{margin:1mm 0 0;padding-left:5mm}.score{font:600 30pt/1 Georgia,serif;color:#7a1f1f}`

const page = (title: string, body: string, lang: Lang = 'en'): string =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`

const table = (head: string[], rows: unknown[][], numeric: number[] = []) => {
  const c = (i: number) => (numeric.includes(i) ? ' class="n"' : '')
  return `<table><thead><tr>${head.map((h, i) => `<th${c(i)}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v, i) => `<td${c(i)}>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

function chart(style: ChartStyle, asc: number | null, items: ChartItem[], caption: string, lang: Lang = 'en'): string {
  const d = chartDrawing(style, asc, items, lang)
  const lines = d.lines.map(([a, b, c, e]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${e}"/>`).join('')
  const labels = d.labels.map((l) => `<text x="${l.x}" y="${l.y}" font-size="${l.kind === 'planet' ? 17 : 12}" fill="${l.kind === 'planet' ? '#231a2e' : '#a06a1c'}"${l.kind === 'planet' ? ' font-weight="600"' : ''}>${esc(l.text)}</text>`).join('')
  return `<figure><svg viewBox="-2 -2 404 404" width="100%"><g stroke="#a06a1c" stroke-width="1.5">${lines}</g><g text-anchor="middle" dominant-baseline="central">${labels}</g></svg><figcaption>${esc(caption)}</figcaption></figure>`
}

const person = (p: Person, lang: Lang = 'en') => `<p class="sub">${lang === 'en' ? `Born ${esc(p.birthDate)} at ${esc(p.birthTime)}` : `${esc(labels(lang)('born'))}: ${esc(p.birthDate)}, ${esc(p.birthTime)}`} (${esc(p.timezone)})<br>${esc(p.placeName)}, ${esc(p.latitude.toFixed(4))}, ${esc(p.longitude.toFixed(4))}</p>`
const findings = (list: Finding[], lang: Lang = 'en') => {
  const t = labels(lang)
  return '<div class="k">' + table(['', t('status'), t('detail')], list.map((f) => [f.name, f.present ? t('present') : t('notPresent'), [f.detail, ...f.mitigations.map((m) => (lang === 'en' ? `${m} (mitigating).` : `${m} (${t('mitigating')}).`))].join(' ')])) + '</div>'
}
const note = (lang: Lang) => `<p class="note">${esc(labels(lang)('reportNote'))}</p>`
const NOTE = note('en')

export function kundaliReport(d: {
  profile: Person; raw: RawChart; ayanamsa: AyanamsaId; nodeType: string; dashas: DashaPeriod[]; birthPanchang: BirthPanchang; birthCalendar: BirthCalendar; analysis: VedicAnalysis; sadeSati: SadeSatiPhase[]; style: ChartStyle; lang: Lang
}): ReportDocument {
  const { lang } = d
  const [n, t] = [NAMES[lang], labels(lang)]
  const k = buildKundali(d.raw)
  const tz = d.profile.timezone
  const rashi = k.planets.map((p) => ({ graha: p.graha, house: p.house, retrograde: p.retrograde }))
  const navAsc = vargaSign(k.ascendant, 9)
  const navamsha = k.planets.map((p) => ({ graha: p.graha, house: ((vargaSign(p.longitude, 9) - navAsc + 12) % 12) + 1, retrograde: p.retrograde }))
  const day = (ms: number) => formatDate(ms, tz)
  const title = `${d.profile.name} - ${t('reportTitle')}`
  const { index } = d.birthPanchang
  const c = d.birthCalendar
  // Hindi and Telugu put "from" and "to" after the date, so a plain dash is used there.
  const span = (a: number, b: number) => (lang === 'en' ? `${day(a)} to ${day(b)}` : `${day(a)} – ${day(b)}`)
  return {
    title,
    html: page(title, `<h1>${esc(d.profile.name)}</h1>${person(d.profile, lang)}
<p class="sub">${lang === 'en' ? `${esc(ayanamsaLabel(d.ayanamsa))} ayanamsa ${formatDms(k.ayanamsaValue)}, ${esc(d.nodeType)} lunar node` : `${esc(t('ayanamsa'))}: ${esc(ayanamsaLabel(d.ayanamsa))} ${formatDms(k.ayanamsaValue)}. ${esc(t('node'))}: ${esc(t(d.nodeType === 'mean' ? 'mean' : 'true'))}`}</p>
<div class="charts">${chart(d.style, k.ascendantSign, rashi, `${vargaName(lang, 1).name} (D1)`, lang)}${chart(d.style, navAsc, navamsha, `${vargaName(lang, 9).name} (D9)`, lang)}</div>
<h2>${esc(t('birthPanchang'))}</h2>${table([t('lagna'), t('tithi'), t('nakshatra'), t('yoga'), t('karana')], [[`${n.signs[k.ascendantSign]} ${formatDms(k.ascendant % 30)}`, n.tithis[index.tithi], n.nakshatras[index.nakshatra], n.yogas[index.yoga], n.karana(index.karana)]])}
${table([t('vara'), t('month'), t('paksha'), t('samvatsara'), t('vikram'), t('shaka')], [[n.weekdays[c.weekday], monthName(n, c.month, c.isAdhika), n.paksha[index.tithi < 15 ? 0 : 1], n.samvatsaras[c.samvatsara], c.vikram, c.shaka]])}
<h2>${esc(t('positions'))}</h2>${table([t('graha'), t('rashi'), t('degree'), t('house'), t('nakshatra'), t('pada'), t('state')], k.planets.map((p) => [n.grahas[p.graha], n.signs[p.sign], formatDms(p.degree), p.house, n.nakshatras[nakshatraOf(p.longitude)], p.pada, [p.dignity && dignityName(lang, p.dignity), p.retrograde && retrogradeName(lang), p.combust && combustName(lang)].filter(Boolean).join(', ') || '-']), [3, 5])}
<h2>${esc(t('byPlanet'))}</h2>${d.analysis.readings.map((r) => `<div class="item"><h3>${esc(n.grahas[r.graha])}</h3><p>${esc(r.text)}</p></div>`).join('')}
<h2>${esc(t('yogas'))}</h2>${findings(d.analysis.yogas, lang)}<h2>${esc(t('doshas'))}</h2>${findings(d.analysis.doshas, lang)}
<h2>${esc(t('dasha'))}</h2>${d.dashas.map((m) => `<div class="item"><h3>${esc(n.grahas[m.lord])} ${esc(t('mahadasha'))}, ${span(m.start, m.end)}</h3><p>${subPeriods(m).map((a) => `${esc(n.grahas[a.lord])}${lang === 'en' ? ' from' : ':'} <span class="d">${day(a.start)}</span>`).join('; ')}</p></div>`).join('')}
<h2>${esc(t('sadeSati'))}</h2>${d.sadeSati.length ? table([t('phase'), t('from'), t('to')], d.sadeSati.map((s) => [phaseName(lang, s.phase), day(s.start), day(s.end)])) : `<p>${esc(t('noSadeSati'))}</p>`}${note(lang)}`, lang),
  }
}

export function lalKitabReport(d: {
  profile: Person; ruleSet: { name: string; edition: string; version: string; source: string }; analysis: LalKitabAnalysis; placements: { graha: keyof typeof GRAHA_NAMES; house: number; effect: string; remedies: string[] }[]
}): ReportDocument {
  const title = `${d.profile.name} - Lal Kitab`
  const a = d.analysis
  return {
    title,
    html: page(title, `<h1>${esc(d.profile.name)}</h1>${person(d.profile)}<p class="sub">Rules: ${esc(d.ruleSet.name)} ${esc(d.ruleSet.version)} (${esc(d.ruleSet.edition)})</p>
<div class="charts">${chart('north', null, a.planets.map((p) => ({ graha: p.graha, house: p.house })), 'Lal Kitab Kundali (Aries is always the first house)')}<div style="flex:1"><h3>Chart type</h3>${a.chartTypes.length ? a.chartTypes.map((t) => `<p><b>${esc(t.name)}.</b> ${esc(t.detail)}</p>`).join('') : '<p>No special chart type applies.</p>'}</div></div>
<h2>Planets and remedies</h2>${d.placements.map((p) => {
      const info = a.planets.find((x) => x.graha === p.graha)!
      const state = [...info.status.map((s) => (s === 'pakka' ? 'in its fixed house' : s === 'own' ? 'in its own house' : s)), info.asleep && 'asleep', info.condition].filter(Boolean).join(', ')
      return `<div class="item"><h3>${esc(GRAHA_NAMES[p.graha])} in house ${p.house}</h3><p class="sub">${esc(state)}</p><p>${esc(p.effect)}</p><ul>${p.remedies.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>`
    }).join('')}
<h2>Planetary debts</h2>${a.debts.length ? a.debts.map((x) => `<div class="item"><h3>${esc(x.name)}</h3><p class="sub">Caused by ${x.causedBy.map((c) => `${esc(GRAHA_NAMES[c.graha])} in house ${c.house}`).join(', ')}</p><p>${esc(x.indication)}</p><p><b>Remedy:</b> ${esc(x.remedy)}</p></div>`).join('') : '<p>No planetary debt is indicated.</p>'}
<p class="note">${esc(d.ruleSet.source)}</p>${NOTE}`),
  }
}

export function varshphalReport(d: { profile: Person; year: TajikaYear; style: ChartStyle }): ReportDocument {
  const k = buildKundali(d.year.chart)
  const tz = d.profile.timezone
  const title = `${d.profile.name} - Varshphal, age ${d.year.age}`
  return {
    title,
    html: page(title, `<h1>${esc(d.profile.name)}</h1>${person(d.profile)}<p>Solar year from ${formatDate(k.utc, tz)} ${formatTime(k.utc, tz)} to ${formatDate(d.year.end, tz)}, after ${d.year.age} completed years. Cast for the birthplace.</p>
<div class="charts">${chart(d.style, k.ascendantSign, k.planets.map((p) => ({ graha: p.graha, house: p.house, retrograde: p.retrograde })), 'Tajika annual chart')}<div style="flex:1"><h3>Muntha</h3><p>${esc(SIGNS[d.year.munthaSign])}, house ${d.year.munthaHouse}. Lord: ${esc(GRAHA_NAMES[d.year.munthaLord])}.</p><h3>Annual Lagna</h3><p>${esc(SIGNS[k.ascendantSign])}. Lord: ${esc(GRAHA_NAMES[SIGN_LORDS[k.ascendantSign]!])}.</p></div></div>
<h2>Planetary positions</h2>${table(['Graha', 'Rashi', 'Degree', 'House', 'Nakshatra'], k.planets.map((p) => [GRAHA_NAMES[p.graha], SIGNS[p.sign], formatDms(p.degree), p.house, p.nakshatra]), [3])}
<h2>Mudda Dasha</h2>${table(['Lord', 'From', 'To'], d.year.mudda.map((m) => [GRAHA_NAMES[m.lord], formatDate(m.start, tz), formatDate(m.end, tz)]))}${NOTE}`),
  }
}

const GRADE = { 1: 'Good', 0.5: 'Satisfactory', 0: 'Not satisfactory' }
function southern(r: KundaliMatch): string {
  if (!r.south) return ''
  const { tamil, kerala } = r.south
  const warnings = [...new Set([...tamil.warnings, ...kerala.warnings])]
  return `<h2>Ten poruthams</h2><p>Telugu, Tamil and Kannada method: ${tamil.rating}%, ${esc(tamil.verdict.toLowerCase())}. Kerala method: ${kerala.rating}%, ${esc(kerala.verdict.toLowerCase())}.</p>${table(['Porutham', 'Concerns', 'Telugu, Tamil, Kannada', 'Kerala'], tamil.list.map((p, i) => [p.name, p.about, GRADE[p.grade], GRADE[kerala.list[i]!.grade]]))}${warnings.map((w) => `<p>${esc(w)}</p>`).join('')}`
}
function chartChecks(r: KundaliMatch, groomTz: string, brideTz: string): string {
  if (!r.checks) return ''
  const { kuja, papa, dasa } = r.checks
  const mars = (p: (typeof kuja)[number]['groom']) => `House ${p.house}, ${!p.dosha ? 'no dosha' : p.cancelled ? `cancelled: ${p.cancelled}` : 'dosha'}`
  return `<h2>Mangal (Kuja) Dosha</h2>${table(['Mars from', 'Groom', 'Bride', 'Result'], kuja.map((k) => [k.from, mars(k.groom), mars(k.bride), k.balanced ? 'Balanced' : 'Not balanced']))}
<h2>Papasamya</h2>${table(['Papa points', 'From Lagna', 'From Moon', 'From Venus', 'Total'], ([['Groom', papa.groom], ['Bride', papa.bride]] as const).map(([who, p]) => [who, p.from.Lagna, p.from.Moon, p.from.Venus, p.total]), [1, 2, 3, 4])}<p>${papa.balanced ? 'Balanced.' : 'Not balanced.'}</p>
<h2>Dasa Sandhi</h2><p>Groom: ${esc(GRAHA_NAMES[dasa.groom.lord])} dasha ends ${formatDate(dasa.groom.end, groomTz)}. Bride: ${esc(GRAHA_NAMES[dasa.bride.lord])} dasha ends ${formatDate(dasa.bride.end, brideTz)}. ${dasa.clear ? 'They end more than a year apart, so there is no dasa sandhi.' : 'They end within a year of each other, which is dasa sandhi.'}</p>`
}

export function matchingReport(d: { groom: Person; bride: Person; result: KundaliMatch }): ReportDocument {
  const r = d.result
  const title = `${d.groom.name} and ${d.bride.name} - Kundali Matching`
  return {
    title,
    html: page(title, `<h1>${esc(d.groom.name)} and ${esc(d.bride.name)}</h1><div class="charts"><div style="flex:1"><h3>Groom</h3>${person(d.groom)}</div><div style="flex:1"><h3>Bride</h3>${person(d.bride)}</div></div>
<p><span class="score">${r.total}</span> of ${r.max}</p><p>${esc(r.verdict)}</p>
<h2>Eight kootas</h2>${table(['Koota', 'Concerns', 'Groom', 'Bride', 'Points', 'Of'], r.kootas.map((k) => [k.name, k.about, k.groom, k.bride, k.score, k.max]), [4, 5])}
${r.notes.length ? `<h2>Traditional exceptions</h2><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul><p class="sub">Exceptions are listed for information and do not change the score.</p>` : ''}
${southern(r)}${chartChecks(r, d.groom.timezone, d.bride.timezone)}${r.checks ? '' : `<h2>Mangal Dosha</h2><p>${esc(r.mangal.summary)}</p>${findings([{ ...r.mangal.groom, name: 'Groom' }, { ...r.mangal.bride, name: 'Bride' }])}`}${NOTE}`),
  }
}
