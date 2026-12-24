import type { CSSProperties } from 'react'
import { SCREEN_MENU, SCREEN_NAMES, useApp, type Route } from '../lib/store'
import { Assistant } from './Assistant'
import { Glyph, LabelsGlyph, NavIcon } from './HudIcons'

const SLOTS = 6
/** How far a slot bends in from the window's edge, from 0 in the middle to 1 at the ends. The drawn line has the same curve. */
const place = (slot: number) => ({ '--bend': (((slot + 0.5) / SLOTS) * 2 - 1) ** 2, '--late': `${slot * 55}ms` }) as CSSProperties
const LINE = 'M100 0Q-100 500 100 1000'

/** Main menu: the screens on two arcs, left and right of the page, with the assistant's core between them at the bottom. */
export function OrbitMenu({ compact }: { compact: boolean }) {
  const { route, go, saveSettings } = useApp()
  const items = (screens: Route[]) => screens.map((s, i) => (
    <li key={s} style={place(i)}>
      <button type="button" className="orbit-node" aria-current={route === s ? 'page' : undefined} onClick={() => go(s)}>
        <NavIcon id={s} /><span className="orbit-label">{SCREEN_NAMES[s]}</span>
      </button>
    </li>
  ))
  const line = (
    <svg viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden className="arc-line">
      <path d={LINE} vectorEffect="non-scaling-stroke" />
      <path d={LINE} vectorEffect="non-scaling-stroke" strokeWidth="9" strokeDasharray="1 11" opacity=".5" />
    </svg>
  )
  return (
    <div className="orbit" data-compact={compact || undefined}>
      <nav aria-label="Main">
        <div className="arc arc-left">{line}<ul>{items(SCREEN_MENU.slice(0, SLOTS))}</ul></div>
        <div className="arc arc-right">{line}
          <ul>
            {items(SCREEN_MENU.slice(SLOTS))}
            {/* The last slot shows or hides the labels. */}
            <li style={place(SLOTS - 1)}>
              <button type="button" className="orbit-node" onClick={() => void saveSettings({ navCollapsed: !compact })}>
                <Glyph><LabelsGlyph off={compact} /></Glyph><span className="orbit-label">{compact ? 'Show labels' : 'Hide labels'}</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>
      <Assistant />
    </div>
  )
}
