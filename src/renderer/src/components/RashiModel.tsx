import { useEffect, useRef, useState } from 'react'
import { runRashi3d } from '../lib/rashi3d'
import type { Model } from '../lib/stage3d'
import { ModelFrame } from './ModelFrame'

/** One rashi as a 3D model. Loaded only when it is shown. */
export default function RashiModel({ sign, label, onFail, onEnlarge }: { sign: number; label: string; onFail: () => void; onEnlarge?: () => void }) {
  const model = useRef<Model | null>(null)
  const [ready, setReady] = useState<number | null>(null)
  const fail = useRef(onFail)
  useEffect(() => { fail.current = onFail })
  return (
    <ModelFrame id={String(sign)} model={model} label={label} onFail={onFail} onEnlarge={onEnlarge} run={(host, still) => runRashi3d(host, { sign, still, onReady: () => setReady(sign), onFail: () => fail.current() })}>
      <span className="opacity-70">{ready === sign ? 'Drag to turn.' : 'Sculpting the figure…'}</span>
    </ModelFrame>
  )
}
