import { chartDrawing, type ChartItem, type ChartStyle } from '@engine/report/chartGeometry'
import { GRAHA_NAMES } from '@engine/names'

export function ChartView({ style, ascSign, items, caption }: { style: ChartStyle; ascSign: number | null; items: ChartItem[]; caption: string }) {
  const d = chartDrawing(style, ascSign, items)
  const spoken = items.map((i) => `${GRAHA_NAMES[i.graha]} in house ${i.house}`).join(', ')
  return (
    <figure className="w-full max-w-md">
      <svg viewBox="-2 -2 404 404" role="img" aria-label={`${caption}. ${spoken}`} className="chart-glass w-full">
        <g className="stroke-accent" strokeWidth="1.5">{d.lines.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}</g>
        <g textAnchor="middle" dominantBaseline="central">
          {d.labels.map((l, i) => (
            <text key={i} x={l.x} y={l.y} fontSize={l.kind === 'planet' ? 17 : 12} fontWeight={l.kind === 'planet' ? 600 : 400} className={l.kind === 'planet' ? 'fill-ink' : 'fill-gold'}>
              {l.graha && <title>{GRAHA_NAMES[l.graha]}</title>}{l.text}
            </text>
          ))}
        </g>
      </svg>
      <figcaption className="mt-2 text-center text-sm text-muted">{caption}</figcaption>
    </figure>
  )
}
