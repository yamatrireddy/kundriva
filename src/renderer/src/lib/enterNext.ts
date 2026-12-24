import type { KeyboardEvent } from 'react'

/** Enter moves to the next field, and from the last one submits. Ctrl+Enter submits from anywhere. Text areas keep Enter for new lines. */
export function enterNext(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing) return
  const form = e.currentTarget
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); form.requestSubmit(); return }
  const from = e.target as HTMLElement
  if (!(from instanceof HTMLInputElement || from instanceof HTMLSelectElement)) return
  e.preventDefault()
  const fields = [...form.elements].filter((x): x is HTMLElement => /^(INPUT|SELECT|TEXTAREA)$/.test(x.tagName) && !(x as HTMLInputElement).disabled)
  const next = fields[fields.indexOf(from) + 1]
  if (!next) return form.requestSubmit()
  next.focus()
  if (next instanceof HTMLInputElement && next.type !== 'date' && next.type !== 'time') next.select()
}
