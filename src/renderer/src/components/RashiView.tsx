import { lazy, Suspense, useState } from 'react'
import { SIGNS, SIGNS_EN } from '@engine/names'
import { useApp } from '../lib/store'
import { LargeModel, ViewKeys } from './ModelFrame'
import { RashiIcon } from './RashiIcon'
import { Loading } from './ui'

const RashiModel = lazy(() => import('./RashiModel'))
const KEY = 'rashi3d'

/** A rashi, large, as a 3D model or as a picture. The choice is remembered. */
export function RashiView({ sign }: { sign: number }) {
  const [model, setModel] = useState(() => localStorage.getItem(KEY) !== '0')
  const [large, setLarge] = useState(false)
  const notify = useApp((s) => s.notify)
  const choose = (on: boolean) => { localStorage.setItem(KEY, on ? '1' : '0'); setModel(on) }
  const name = `${SIGNS[sign]}, ${SIGNS_EN[sign]}`
  const stage = (enlarge?: () => void) => (
    <Suspense fallback={<div className="holo grid size-full place-content-center"><Loading label="Building the model" /></div>}>
      <RashiModel sign={sign} label={`3D model of ${name}`} onEnlarge={enlarge} onFail={() => { setLarge(false); choose(false); notify('This computer cannot show the 3D model, so the picture is shown.', 'error') }} />
    </Suspense>
  )
  return (
    <div className="w-full">
      <ViewKeys label="Rashi view" flat="Picture" model={model} onChange={choose} />
      <div className="aspect-square w-full">
        {!model ? <div role="img" aria-label={`Picture of ${name}`} className="holo grid size-full place-items-center"><RashiIcon sign={sign} detail className="size-[84%]" /></div> : !large && stage(() => setLarge(true))}
      </div>
      {large && <LargeModel title={name} onClose={() => setLarge(false)}>{stage()}</LargeModel>}
    </div>
  )
}
