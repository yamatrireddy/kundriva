import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { create } from 'zustand'
import { chartDrawing, type ChartItem, type ChartStyle } from '@engine/report/chartGeometry'
import { GRAHA_NAMES } from '@engine/names'
import { useApp } from '../lib/store'
import { WindowControls } from './TitleBar'
import { Loading } from './ui'

const ChartModel = lazy(() => import('./ChartModel'))
/** The choice holds for every chart. It is kept apart from the settings, which would calculate the chart again. */
const KEY = 'chart3d'
const useMode = create<{ model: boolean }>(() => ({ model: localStorage.getItem(KEY) === '1' }))
const setModel = (model: boolean) => { localStorage.setItem(KEY, model ? '1' : '0'); useMode.setState({ model }) }

interface Chart { style: ChartStyle; ascSign: number | null; items: ChartItem[]; caption: string }
export function ChartView(chart: Chart) {
  const { caption, items } = chart
  const { model } = useMode()
  const [large, setLarge] = useState(false)
  const notify = useApp((s) => s.notify)
  const spoken = `${caption}. ${items.map((i) => `${GRAHA_NAMES[i.graha]} in house ${i.house}`).join(', ')}`
  const stage = (enlarge?: () => void) => (
    <Suspense fallback={<div className="holo grid size-full place-content-center"><Loading label="Building the model" /></div>}>
      <ChartModel {...chart} label={`3D model. ${spoken}`} onEnlarge={enlarge} onFail={() => { setLarge(false); setModel(false); notify('This computer cannot show the 3D model, so the flat chart is shown.', 'error') }} />
    </Suspense>
  )
  return (
    <figure className="w-full max-w-md">
      <div role="group" aria-label="Chart view" className="mb-2 flex justify-end gap-1.5">
        {([[false, '2D chart'], [true, '3D model']] as const).map(([on, name]) => <button key={name} type="button" aria-pressed={model === on} onClick={() => setModel(on)} className="view-key">{name}</button>)}
      </div>
      {model ? <div className="aspect-square w-full">{!large && stage(() => setLarge(true))}</div> : <Flat {...chart} spoken={spoken} />}
      <figcaption className="mt-2 text-center text-sm text-muted">{caption}</figcaption>
      {large && <Large title={caption} onClose={() => setLarge(false)}>{stage()}</Large>}
    </figure>
  )
}

function Flat({ style, ascSign, items, spoken }: Chart & { spoken: string }) {
  const d = chartDrawing(style, ascSign, items)
  return (
    <svg viewBox="-2 -2 404 404" role="img" aria-label={spoken} className="chart-glass w-full">
      <g className="stroke-accent" strokeWidth="1.5">{d.lines.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}</g>
      <g textAnchor="middle" dominantBaseline="central">
        {d.labels.map((l, i) => (
          <text key={i} x={l.x} y={l.y} fontSize={l.kind === 'planet' ? 17 : 12} fontWeight={l.kind === 'planet' ? 600 : 400} className={l.kind === 'planet' ? 'fill-ink' : 'fill-gold'}>
            {l.graha && <title>{GRAHA_NAMES[l.graha]}</title>}{l.text}
          </text>
        ))}
      </g>
    </svg>
  )
}

/** The model over the whole window. Esc closes it. */
function Large({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className="holo-window">
      {children}
      <p className="glow pointer-events-none absolute inset-x-0 top-3 text-center font-display text-lg text-accent">{title}</p>
      <button type="button" className="hud-key absolute bottom-3 left-3 w-auto gap-2 px-3 font-display" onClick={() => ref.current?.close()}><X size={16} aria-hidden />Close 3D view</button>
      <WindowControls className="absolute top-0 right-0" />
    </dialog>
  )
}
