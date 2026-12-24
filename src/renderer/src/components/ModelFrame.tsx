import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Maximize2, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react'
import type { Model } from '../lib/stage3d'
import { WindowControls } from './TitleBar'

/** Stage with a 3D model and its controls. `run` builds the model again whenever `id` changes. */
export function ModelFrame<M extends Model>({ id, run, model, label, onFail, onEnlarge, children }: { id: string; run: (host: HTMLElement, still: boolean) => M; model: RefObject<M | null>; label: string; onFail: () => void; onEnlarge?: () => void; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null)
  const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [turning, setTurning] = useState(!still)
  const now = useRef({ turning, run, onFail })
  useEffect(() => { now.current = { turning, run, onFail } })
  useEffect(() => {
    try {
      const m = now.current.run(host.current!, still)
      m.turn(now.current.turning)
      model.current = m
      return () => { m.stop(); model.current = null }
    } catch (e) {
      console.warn(e)
      now.current.onFail()
      return undefined
    }
  }, [id, still, model])
  const key = (name: string, icon: ReactNode, act: () => void) => <button type="button" className="hud-key" aria-label={name} title={name} onClick={act}>{icon}</button>
  return (
    <div className="holo relative size-full">
      <div ref={host} role="img" aria-label={label} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      <p role="status" className="pointer-events-none absolute inset-x-3 top-3 font-display text-sm">{children}</p>
      <div className="absolute right-3 bottom-3 flex gap-1.5">
        {!still && key(turning ? 'Stop turning' : 'Turn slowly', turning ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />, () => { model.current?.turn(!turning); setTurning(!turning) })}
        {key('Zoom out', <Minus size={16} aria-hidden />, () => model.current?.zoom(false))}
        {key('Zoom in', <Plus size={16} aria-hidden />, () => model.current?.zoom(true))}
        {key('Reset view', <RotateCcw size={16} aria-hidden />, () => model.current?.reset())}
        {onEnlarge && key('Enlarge', <Maximize2 size={16} aria-hidden />, onEnlarge)}
      </div>
    </div>
  )
}

/** A model over the whole window. Esc closes it. */
export function LargeModel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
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

/** Two buttons over a picture that can also be seen as a model. */
export function ViewKeys({ label, flat, model, onChange }: { label: string; flat: string; model: boolean; onChange: (model: boolean) => void }) {
  return (
    <div role="group" aria-label={label} className="mb-2 flex justify-end gap-1.5">
      {([[false, flat], [true, '3D model']] as const).map(([on, name]) => <button key={name} type="button" aria-pressed={model === on} onClick={() => onChange(on)} className="view-key">{name}</button>)}
    </div>
  )
}
