import { LANGUAGE_LABELS, LANGUAGES, type Lang } from '@engine/i18n/names'
import { useApp } from '../lib/store'
import { Select } from './ui'

/** The language of Kundali details, their PDF and the Panchang. */
export function LanguageSelect() {
  const { settings, saveSettings } = useApp()
  return (
    <Select aria-label="Language" className="w-44!" value={settings.language} onChange={(e) => void saveSettings({ language: e.target.value as Lang })}>
      {LANGUAGES.map((l) => <option key={l} value={l} lang={l}>{LANGUAGE_LABELS[l]}</option>)}
    </Select>
  )
}
