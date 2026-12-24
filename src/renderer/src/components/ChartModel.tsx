import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import { GRAHA_NAMES, SIGNS } from '@engine/names'
import type { ChartItem, ChartStyle } from '@engine/report/chartGeometry'
import { runChart3d, type Model } from '../lib/chart3d'

/** Stage with the chart as a 3D model and its controls. Loaded only when someone asks for it. */
export default function ChartModel({ style, ascSign, items, label, onFail, onEnlarge }: { style: ChartStyle; ascSign: number | null; items: ChartItem[]; label: string; onFail: () => void; onEnlarge?: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const model = useRef<Model | null>(null)
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [turning, setTurning] = useState(!still)
  const [house, setHouse] = useState<number | null>(null)
  const turningNow = useRef(turning)
  const fail = useRef(onFail)
  useEffect(() => { fail.current = onFail })
  // The items are a new list at every render, so compare what they hold.
  const chart = JSON.stringify({ style, ascSign, items: items.map(({ graha, house: h, retrograde }) => ({ graha, house: h, retrograde })) })
  useEffect(() => {
    setHouse(null)
    try {
      const m = runChart3d(host.current!, { ...(JSON.parse(chart) as { style: ChartStyle; ascSign: number | null; items: ChartItem[] }), showSigns: JSON.parse(chart).ascSign !== null, still, onPick: setHouse })
      m.turn(turningNow.current)
      model.current = m
      return () => { m.stop(); model.current = null }
    } catch (e) {
      console.warn(e)
      fail.current()
      return undefined
    }
  }, [chart, still])
  useEffect(() => { model.current?.select(house) }, [house])
  const inside = items.filter((i) => i.house === house).map((i) => GRAHA_NAMES[i.graha]).join(', ')
  const key = (name: string, icon: React.ReactNode, act: () => void) => <button type="button" className="hud-key" aria-label={name} title={name} onClick={act}>{icon}</button>
  return (
    <div className="holo relative size-full">
      <div ref={host} role="img" aria-label={label} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <p role="status" className="pointer-events-none absolute inset-x-3 top-3 font-display text-sm">
        {house ? <><b className="text-accent">House {house}{ascSign !== null && `, ${SIGNS[(ascSign + house - 1) % 12]}`}</b><br />{inside || 'No graha here'}</> : <span className="opacity-70">Drag to turn. Click a house to read it.</span>}
      </p>
      <div className="absolute right-3 bottom-3 flex gap-1.5">
        {!still && key(turning ? 'Stop turning' : 'Turn slowly', turning ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />, () => { turningNow.current = !turning; model.current?.turn(!turning); setTurning(!turning) })}
        {key('Zoom out', <Minus size={16} aria-hidden />, () => model.current?.zoom(false))}
        {key('Zoom in', <Plus size={16} aria-hidden />, () => model.current?.zoom(true))}
        {key('Reset view', <RotateCcw size={16} aria-hidden />, () => model.current?.reset())}
        {onEnlarge && key('Enlarge', <Maximize2 size={16} aria-hidden />, onEnlarge)}
      </div>
    </div>
  )
}
