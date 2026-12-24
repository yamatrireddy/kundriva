import { useEffect, useRef, useState } from 'react'
import { GRAHA_NAMES, SIGNS } from '@engine/names'
import type { ChartItem, ChartStyle } from '@engine/report/chartGeometry'
import { runChart3d, type ChartHologram } from '../lib/chart3d'
import { ModelFrame } from './ModelFrame'

/** The chart as a 3D model. Loaded only when someone asks for it. */
export default function ChartModel({ style, ascSign, items, label, onFail, onEnlarge }: { style: ChartStyle; ascSign: number | null; items: ChartItem[]; label: string; onFail: () => void; onEnlarge?: () => void }) {
  const model = useRef<ChartHologram | null>(null)
  const [house, setHouse] = useState<number | null>(null)
  // The items are a new list at every render, so compare what they hold.
  const id = JSON.stringify({ style, ascSign, items: items.map(({ graha, house: h, retrograde }) => ({ graha, house: h, retrograde })) })
  useEffect(() => { model.current?.select(house) }, [house])
  const inside = items.filter((i) => i.house === house).map((i) => GRAHA_NAMES[i.graha]).join(', ')
  return (
    <ModelFrame id={id} model={model} label={label} onFail={onFail} onEnlarge={onEnlarge} run={(host, still) => { setHouse(null); return runChart3d(host, { style, ascSign, items, showSigns: ascSign !== null, still, onPick: setHouse }) }}>
      {house ? <><b className="text-accent">House {house}{ascSign !== null && `, ${SIGNS[(ascSign + house - 1) % 12]}`}</b><br />{inside || 'No graha here'}</> : <span className="opacity-70">Drag to turn. Click a house to read it.</span>}
    </ModelFrame>
  )
}
