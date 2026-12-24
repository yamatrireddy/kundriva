import { useEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { addDays } from '@engine/astro/time'
import { addMonths, clampDate, daysIn, iso, isDate, MAX_DATE, MIN_DATE, MONTHS, tidyDate, tidyTime } from '../lib/dates'
import { todayIn } from '../lib/format'
import { Anchored } from './Popover'
import { Input } from './ui'

interface Common { value: string; onChange: (v: string) => void; inputRef?: Ref<HTMLInputElement>; id?: string; 'aria-label'?: string; 'aria-invalid'?: true; 'aria-describedby'?: string }
const here = () => todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone)
const FIRST = Number(MIN_DATE.slice(0, 4)), LAST = Number(MAX_DATE.slice(0, 4))
const SPAN = 20
/** Down opens the panel and Escape closes it, without also closing a dialog around it. */
const inputKeys = (e: KeyboardEvent, open: boolean, setOpen: (o: boolean) => void) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) }
  else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false) }
}

/** Text box for a date with a calendar. `complete` reports whole dates only and puts back the last one when the text is left unfinished. */
export function DatePicker({ value, onChange, complete, inputRef, ...p }: Common & { complete?: boolean }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const text = draft ?? value
  const put = (s: string) => {
    if (!complete) return onChange(s)
    if (isDate(s)) { setDraft(null); onChange(s) } else setDraft(s)
  }
  const tidy = () => { const t = tidyDate(text); if (t !== text) put(t) }
  const shut = () => { setOpen(false); box.current?.querySelector('input')?.focus() }
  return (
    <div ref={box}>
      <Anchored open={open} onClose={() => setOpen(false)} role="dialog" aria-label="Calendar" className="w-76 p-3"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut() } }}
        trigger={
          <div className="relative">
            <Input {...p} ref={inputRef} value={text} placeholder="YYYY-MM-DD" autoComplete="off" maxLength={12} className="pr-11 tabular-nums" onChange={(e) => put(e.target.value)}
              onBlur={() => { tidy(); if (complete && !isDate(tidyDate(text))) setDraft(null) }}
              onKeyDown={(e) => { if (e.key === 'Enter') tidy(); else inputKeys(e, open, setOpen) }} />
            <button type="button" aria-label="Open calendar" aria-expanded={open} className="slot-button" onClick={() => setOpen(!open)}><CalendarDays size={17} aria-hidden /></button>
          </div>
        }>
        <Calendar value={isDate(text) ? text : null} onPick={(d) => { put(d); shut() }} />
      </Anchored>
    </div>
  )
}

function Calendar({ value, onPick }: { value: string | null; onPick: (d: string) => void }) {
  const today = here()
  const [at, setAt] = useState(value ?? today)
  /** Day grid, or a step out to months and years: birth dates are often decades away. */
  const [view, setView] = useState<'days' | 'months' | 'years'>(value ? 'days' : 'years')
  const grid = useRef<HTMLDivElement>(null)
  /** Set when the keyboard or a change of view should carry the focus along. */
  const grab = useRef(true)
  const [y, m] = at.split('-').map(Number) as [number, number]
  const from = Math.floor(y / SPAN) * SPAN
  useEffect(() => { if (grab.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); grab.current = false }, [at, view])
  const zoom = (v: typeof view) => { grab.current = true; setView(v) }
  const months = view === 'days' ? 1 : view === 'months' ? 12 : 12 * SPAN
  const cells = view === 'days' ? 7 : 4
  const step = (n: number) => setAt(view === 'days' ? clampDate(addDays(at, n)) : addMonths(at, view === 'months' ? n : n * 12))
  const onKeyDown = (e: KeyboardEvent) => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cells, ArrowDown: cells }[e.key]
    grab.current = true
    if (n) step(n)
    else if (e.key === 'PageUp' || e.key === 'PageDown') setAt(addMonths(at, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1) * months))
    else return
    e.preventDefault()
  }
  const title = view === 'days' ? `${MONTHS[m - 1]} ${y}` : view === 'months' ? String(y) : `${Math.max(from, FIRST)} to ${Math.min(from + SPAN - 1, LAST)}`
  const cell = (key: string, label: string, on: { focus: boolean; chosen: boolean; now: boolean }, pick: () => void, name = label) => (
    <button key={key} type="button" tabIndex={on.focus ? 0 : -1} aria-label={name} aria-pressed={on.chosen} aria-current={on.now ? 'date' : undefined} onClick={pick} className={`cal-cell ${view === 'days' ? 'aspect-square' : 'py-2.5'}`}>{label}</button>
  )
  const move = 'bevel grid size-8 place-content-center border border-line text-accent hover:border-accent hover:bg-accent-soft'
  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <button type="button" aria-label="Earlier" className={move} onClick={() => setAt(addMonths(at, -months))}><ChevronLeft size={16} aria-hidden /></button>
        <button type="button" aria-live="polite" disabled={view === 'years'} title={view === 'years' ? undefined : 'Choose a month or year'} onClick={() => zoom(view === 'days' ? 'months' : 'years')} className="h-8 flex-1 font-display font-semibold tracking-[0.05em] text-accent enabled:hover:bg-accent-soft">{title}</button>
        <button type="button" aria-label="Later" className={move} onClick={() => setAt(addMonths(at, months))}><ChevronRight size={16} aria-hidden /></button>
      </div>
      <div ref={grid} role="group" aria-label={title} onKeyDown={onKeyDown} className={`grid gap-0.5 text-sm ${view === 'days' ? 'grid-cols-7' : 'grid-cols-4'}`}>
        {view === 'days' && <>
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d} aria-hidden className="py-1 text-center font-display text-xs text-muted">{d}</span>)}
          {Array.from({ length: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: daysIn(y, m) }, (_, i) => { const d = iso(y, m, i + 1); return cell(d, String(i + 1), { focus: d === at, chosen: d === value, now: d === today }, () => onPick(d), `${i + 1} ${MONTHS[m - 1]} ${y}`) })}
        </>}
        {view === 'months' && MONTHS.map((name, i) => cell(name, name.slice(0, 3), { focus: i === m - 1, chosen: !!value?.startsWith(iso(y, i + 1, 1).slice(0, 7)), now: today.startsWith(iso(y, i + 1, 1).slice(0, 7)) }, () => { setAt(addMonths(at, i + 1 - m)); zoom('days') }, name))}
        {view === 'years' && Array.from({ length: SPAN }, (_, i) => from + i).filter((n) => n >= FIRST && n <= LAST).map((n) => cell(String(n), String(n), { focus: n === y, chosen: !!value?.startsWith(String(n)), now: today.startsWith(String(n)) }, () => { setAt(addMonths(at, (n - y) * 12)); zoom('months') }))}
      </div>
      <div className="mt-2 flex justify-end border-t border-line pt-2"><button type="button" className="px-2 py-1 font-display text-sm text-accent hover:bg-accent-soft" onClick={() => onPick(today)}>Today</button></div>
    </>
  )
}

/** Text box for a clock time with hour, minute and second columns. */
export function TimePicker({ value, onChange, inputRef, ...p }: Common) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const tidy = () => { const t = tidyTime(value); if (t !== value) onChange(t) }
  const shut = () => { setOpen(false); box.current?.querySelector('input')?.focus() }
  const [h, m, s] = /^\d\d:\d\d(:\d\d)?$/.test(value) ? value.split(':').map(Number) as [number, number, number?] : [null, null]
  const set = (i: number, v: number) => {
    const t = [h ?? 0, m ?? 0, s ?? 0]
    t[i] = v
    onChange(t.slice(0, t[2] ? 3 : 2).map((n) => String(n).padStart(2, '0')).join(':'))
  }
  return (
    <div ref={box}>
      <Anchored open={open} onClose={() => setOpen(false)} role="dialog" aria-label="Clock" className="w-64 p-3"
        onKeyDown={(e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !e.ctrlKey && (e.target as HTMLElement).role === 'listbox')) { e.preventDefault(); e.stopPropagation(); shut() } }}
        trigger={
          <div className="relative">
            <Input {...p} ref={inputRef} value={value} placeholder="HH:MM" autoComplete="off" maxLength={12} className="pr-11 tabular-nums" onChange={(e) => onChange(e.target.value)} onBlur={tidy}
              onKeyDown={(e) => { if (e.key === 'Enter') tidy(); else inputKeys(e, open, setOpen) }} />
            <button type="button" aria-label="Open clock" aria-expanded={open} className="slot-button" onClick={() => setOpen(!open)}><Clock size={17} aria-hidden /></button>
          </div>
        }>
        <div className="grid grid-cols-3 gap-2">
          <Wheel label="Hour" count={24} value={h} onChange={(v) => set(0, v)} first /><Wheel label="Minute" count={60} value={m} onChange={(v) => set(1, v)} /><Wheel label="Second" count={60} value={h === null ? null : (s ?? 0)} onChange={(v) => set(2, v)} />
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm"><span className="text-muted">24-hour clock</span><button type="button" className="px-2 py-1 font-display text-accent hover:bg-accent-soft" onClick={shut}>Done</button></div>
      </Anchored>
    </div>
  )
}

function Wheel({ label, count, value, onChange, first }: { label: string; count: number; value: number | null; onChange: (v: number) => void; first?: boolean }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { if (first) list.current?.focus() }, [first])
  useEffect(() => { const el = list.current?.children[value ?? 0] as HTMLElement | undefined; if (el) list.current!.scrollTop = el.offsetTop - list.current!.clientHeight / 2 + el.offsetHeight / 2 }, [value])
  const onKeyDown = (e: KeyboardEvent) => {
    const at = value ?? 0
    const to = { ArrowDown: value === null ? 0 : (at + 1) % count, ArrowUp: (at - 1 + count) % count, Home: 0, End: count - 1 }[e.key]
    if (to !== undefined) { e.preventDefault(); onChange(to) }
    const side = e.key === 'ArrowRight' ? 'nextElementSibling' : e.key === 'ArrowLeft' ? 'previousElementSibling' : null
    if (side) { e.preventDefault(); list.current?.parentElement?.[side]?.querySelector<HTMLElement>('[role=listbox]')?.focus() }
  }
  return (
    <div>
      <p aria-hidden className="mb-1 text-center font-display text-xs text-muted">{label}</p>
      <div ref={list} role="listbox" aria-label={label} tabIndex={0} aria-activedescendant={value === null ? undefined : `${label}-${value}`} onKeyDown={onKeyDown} className="bevel relative h-44 overflow-y-auto border border-line text-center text-sm tabular-nums [scrollbar-width:none]">
        {Array.from({ length: count }, (_, i) => <div key={i} id={`${label}-${i}`} role="option" aria-selected={i === value} onClick={() => onChange(i)} className="cal-cell cursor-pointer py-1">{String(i).padStart(2, '0')}</div>)}
      </div>
    </div>
  )
}
