import type { CSSProperties } from 'react'
import { SCREEN_MENU, SCREEN_NAMES, useApp } from '../lib/store'
import { Assistant } from './Assistant'
import { Hex, LabelsGlyph, NavIcon } from './HudIcons'

const SLOTS = 14
/** Drop of a slot below the top of the orbit, from 0 in the middle to 1 at the ends. The drawn line has the same curve. */
const drop = (slot: number) => (((slot + 0.5) / SLOTS) * 2 - 1) ** 2

/** Main menu: every screen on one orbit around the assistant's core. It hovers over the page and touches no edge. */
export function OrbitMenu({ compact }: { compact: boolean }) {
  const { route, go, saveSettings } = useApp()
  // The core takes the two middle slots. The last slot shows or hides the labels.
  const place = (i: number) => {
    const slot = i < 6 ? i : i + 2
    return { gridColumn: slot + 1, '--drop': drop(slot), '--late': `${Math.abs(slot - 6.5) * 45}ms` } as CSSProperties
  }
  return (
    <div className="orbit" data-compact={compact || undefined}>
      <svg viewBox="0 0 1400 100" preserveAspectRatio="none" aria-hidden className="orbit-line">
        <path d="M0 100Q700-100 1400 100" vectorEffect="non-scaling-stroke" />
        <path d="M0 100Q700-100 1400 100" vectorEffect="non-scaling-stroke" strokeWidth="9" strokeDasharray="1 11" opacity=".5" />
      </svg>
      <nav aria-label="Main">
        <ul className="orbit-slots">
          {SCREEN_MENU.map((s, i) => (
            <li key={s} style={place(i)}>
              <button type="button" className="orbit-node" aria-current={route === s ? 'page' : undefined} onClick={() => go(s)}>
                <NavIcon id={s} active={route === s} /><span className="orbit-label">{SCREEN_NAMES[s]}</span>
              </button>
            </li>
          ))}
          <li style={place(SCREEN_MENU.length)}>
            <button type="button" className="orbit-node orbit-minor" onClick={() => void saveSettings({ navCollapsed: !compact })}>
              <Hex active={false}><LabelsGlyph off={compact} /></Hex><span className="orbit-label">{compact ? 'Show labels' : 'Hide labels'}</span>
            </button>
          </li>
        </ul>
      </nav>
      <Assistant />
    </div>
  )
}
