import { useEffect, useState } from 'react'
import { AYANAMSA_IDS, ayanamsaLabel } from '@engine/astro/ayanamsa'
import { PROVIDER_IDS, PROVIDERS } from '@engine/astro/sidereal'
import { REGIONAL_PRESETS } from '@engine/config'
import { LANGUAGE_LABELS, LANGUAGES } from '@engine/i18n/names'
import { AI_MODEL } from '@shared/ai'
import { placeSchema, type Place, type Settings as S } from '@shared/contracts'
import { PlaceFields } from '../components/PlaceFields'
import { Badge, Button, ConfirmDialog, Dialog, Field, Input, PageHeader, Panel, Select, Table } from '../components/ui'
import { ApiError, call } from '../lib/api'
import { bytes, when } from '../lib/format'
import { useApp } from '../lib/store'
import { chooseVoice, isIndian, refreshVoices, say, useVoice } from '../lib/voice'
import { useQuery } from '../lib/useQuery'

type Prompt = 'backup' | 'restore' | 'delete' | null

export default function Settings() {
  const { settings: s, saveSettings, attempt, notify, load, locate, locating } = useApp()
  const [place, setPlace] = useState<Place>(s.place)
  const [prompt, setPrompt] = useState<Prompt>(null)
  const info = useQuery('info', () => call('app:info'))
  const auto = useQuery('auto', () => call('backup:listAuto'))
  const rules = useQuery('rules', () => call('rulesets:list'))
  const model = useQuery('model', () => call('ai:status'))
  const [checking, setChecking] = useState(false)
  const history = useQuery('history', () => call('history:list'))
  const pick = <K extends keyof S>(label: string, key: K, options: [S[K], string][], hint?: string) => (
    <Field label={label} hint={hint}>{(p) => <Select {...p} value={String(s[key])} onChange={(e) => void saveSettings({ [key]: options.find(([v]) => String(v) === e.target.value)![0] })}>{options.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}</Select>}</Field>
  )
  const voices = useVoice((v) => v.voices)
  useEffect(refreshVoices, [])
  const autoVoice = chooseVoice(voices, '')
  const preset = Object.entries(REGIONAL_PRESETS).find(([, r]) => r.monthSystem === s.monthSystem && r.yearStart === s.yearStart)?.[0] ?? 'custom'
  const saved = (r: { path: string | null } | undefined, what: string) => { if (r?.path) notify(`${what} saved to ${r.path}`) }
  // The current location can arrive while this screen is open.
  useEffect(() => setPlace(s.place), [s.place])
  const parsedPlace = placeSchema.safeParse(place)

  return (
    <>
      <PageHeader title="Settings" lead="Changes to calculation options apply to every chart the next time it opens." />
      <div className="space-y-5">
        <Panel title="Appearance"><div className="grid gap-4 sm:grid-cols-2">{pick('Theme', 'theme', [['system', 'Match the system'], ['light', 'Light'], ['dark', 'Dark, deep space']])}{pick('Chart style', 'chartStyle', [['north', 'North Indian'], ['south', 'South Indian']], 'Lal Kitab always uses the North Indian form.')}</div></Panel>
        <Panel title="Assistant" actions={<Button disabled={!s.voice} onClick={() => say('Kundriva is ready.', 'screen')}>Test voice</Button>}><div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" hint="Used when Kundriva welcomes you.">{(p) => <Input {...p} key={s.userName} defaultValue={s.userName} maxLength={60} onBlur={(e) => { const userName = e.target.value.trim(); if (userName !== s.userName) void saveSettings({ userName }) }} />}</Field>
          {pick('Speech', 'voice', [[true, 'On, with captions'], [false, 'Off']])}
          {pick('Voice', 'voiceName', [['', autoVoice ? `Automatic (${autoVoice.name})` : 'Automatic'], ...voices.map((v): [string, string] => [v.name, v.name])], voices.length ? 'Voices come from this computer and work offline. Add more in your system’s speech settings.' : 'No voice is installed, so only captions appear. Add one in your system’s speech settings.')}
          {pick('Speaking speed', 'voiceRate', [[0.9, 'Slower'], [1, 'Normal'], [1.15, 'Faster']])}
          {pick('Voice commands', 'listen', [['button', 'When I press the core or Ctrl+J'], ['wake', 'Always, after “Jarvis” or “Computer”'], ['off', 'Off']], 'Understood on this computer. Sound is never saved or sent. “Always” keeps the microphone on while Kundriva is open.')}
          {pick('Interface sounds', 'sounds', [[true, 'On'], [false, 'Off']])}
          {pick('Start-up screen', 'startScreen', [[true, 'Show'], [false, 'Skip']])}
        </div>
        {!voices.some(isIndian) && (
          <div className="plain mt-5"><div><h3 className="hud-title mb-1">Add an Indian voice</h3>
            <p className="text-sm">Kundriva prefers Microsoft Ravi or Heera, the English (India) voices, but neither is installed. In Windows, open Settings, Time &amp; language, Speech. Under Manage voices choose Add voices, then English (India). When it has finished, restart Kundriva: the voice is used by itself while Voice is set to Automatic.</p></div></div>
        )}</Panel>
        <Panel title="Ask Kundriva" actions={<Button disabled={checking} aria-busy={checking} onClick={() => { setChecking(true); void attempt(async () => { if ((await call('ai:choose')).chosen) notify('The model file is ready.') }).then(() => { setChecking(false); model.reload() }) }}>{checking ? 'Checking…' : 'Choose model file'}</Button>}>
          <div className="grid gap-4 sm:grid-cols-2">{pick('Typed questions (trial)', 'ask', [[false, 'Off'], [true, 'On']], 'In English. The button is in the bar at the top.')}
            <div><p className="hud-label">Model file</p><p role="status">{model.data?.model === 'ready' ? <Badge tone="good">Ready</Badge> : model.data?.model === 'missing' ? <Badge tone="warn">Moved, changed or deleted</Badge> : <Badge>Not chosen</Badge>}</p></div></div>
          <p className="mt-4 max-w-[75ch] text-sm text-muted">An AI model on this computer reads your question and words the answer. All results come from Kundriva’s own calculations. Kundriva does not download the model: get <b className="break-all">{AI_MODEL.file}</b> ({(AI_MODEL.size / 1e9).toFixed(1)} GB) from <span className="break-all">{AI_MODEL.page}</span> with your browser, then choose it here. While in use it needs about 3 GB of memory. Questions are not saved or sent.</p>
        </Panel>
        <Panel title="Calculation"><div className="grid gap-4 sm:grid-cols-2">
          {pick('Ayanamsa', 'ayanamsa', AYANAMSA_IDS.map((i) => [i, ayanamsaLabel(i)]))}
          {pick('Rahu and Ketu', 'nodeType', [['mean', 'Mean node'], ['true', 'True node']])}
          {pick('Dasha year', 'dashaYearDays', [[365.25, '365.25 days'], [360, '360 days (Savana)']])}
        </div></Panel>
        <Panel title="Panchang"><div className="grid gap-4 sm:grid-cols-2">
          {pick('Kundali and Panchang language', 'language', LANGUAGES.map((l) => [l, LANGUAGE_LABELS[l]]), 'Hindi uses purnimanta months and Telugu amanta months for birth details.')}
          {pick('Calendar', 'calendar', [['hindu', 'Hindu (Vikram Samvat)'], ['telugu', 'Telugu (from Ugadi)'], ['national', 'Indian national (Saka)']])}
          <Field label="Regional convention">{(p) => <Select {...p} value={preset} onChange={(e) => { const r = REGIONAL_PRESETS[e.target.value]; if (r) void saveSettings({ monthSystem: r.monthSystem, yearStart: r.yearStart }) }}>{Object.entries(REGIONAL_PRESETS).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}<option value="custom" disabled>Custom</option></Select>}</Field>
          {pick('Lunar month', 'monthSystem', [['purnimanta', 'Purnimanta (ends at full moon)'], ['amanta', 'Amanta (ends at new moon)']])}
          {pick('Vikram year begins', 'yearStart', [['chaitra', 'Chaitra'], ['kartika', 'Kartika']])}
          {pick('Sunrise', 'sunrise', [['upperLimb', 'Upper edge, with refraction'], ['discCentre', 'Centre of the disc, no refraction']])}
          {pick('Calculation source', 'panchangProvider', PROVIDER_IDS.map((i) => [i, PROVIDERS[i].label]), 'Both run on this computer.')}
        </div></Panel>
        <Panel title="Default place" actions={<Button disabled={locating} aria-busy={locating} onClick={() => void locate()}>{locating ? 'Finding…' : 'Use my current location'}</Button>}>
          <div className="mb-4">{pick('When Kundriva starts', 'followLocation', [[true, 'Find my current location'], [false, 'Keep the place below']], 'Windows finds the location and may use Microsoft’s online service for it. Kundriva stores only the nearest town.')}</div>
          <PlaceFields value={place} onChange={setPlace} /><Button className="mt-4" disabled={!parsedPlace.success} onClick={() => { if (parsedPlace.success) void saveSettings({ place: parsedPlace.data, followLocation: false }).then(() => notify('Default place saved.')) }}>Save place</Button></Panel>

        <Panel title="Lal Kitab rules" actions={<Button onClick={() => void attempt(async () => { const r = await call('rulesets:import'); if (r.imported) { notify(`${r.imported} was imported.`); rules.reload() } })}>Import edition</Button>}>
          <p className="mb-3 max-w-[75ch] text-sm text-muted">To adapt the rules to your teacher or edition, export the built-in set, edit the file with a new “id”, and import it.</p>
          {rules.data && <Table head={['Rule set', 'Edition', 'Version', '']} rows={rules.data.map((r) => ({ key: r.id, cells: [<><b>{r.name}</b> {r.active && <Badge tone="good">In use</Badge>}</>, r.edition, r.version, <span className="flex justify-end gap-1">
            {!r.active && <Button variant="quiet" onClick={() => void attempt(async () => { await call('rulesets:activate', { id: r.id }); await load(); rules.reload() })}>Use</Button>}
            <Button variant="quiet" onClick={() => void attempt(async () => saved(await call('rulesets:exportTemplate', { id: r.id }), 'Rule set'))}>Export</Button>
            {!r.builtin && <Button variant="quiet" onClick={() => void attempt(async () => { await call('rulesets:delete', { id: r.id }); await load(); rules.reload() })}>Delete</Button>}</span>] }))} />}
        </Panel>

        <Panel title="Backup and restore">
          <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => setPrompt('backup')}>Back up now</Button><Button onClick={() => setPrompt('restore')}>Restore from backup</Button></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">{pick('Automatic daily backup', 'autoBackup', [[true, 'On, when the app starts'], [false, 'Off']])}{pick('Keep', 'autoBackupKeep', [[3, '3 copies'], [7, '7 copies'], [14, '14 copies'], [30, '30 copies']])}</div>
          <p className="mt-3 text-sm text-muted">Automatic copies stay on this computer and are not encrypted. For protection against disk failure, save a manual backup to another drive.</p>
          {!!auto.data?.length && <details className="mt-3 text-sm"><summary>{auto.data.length} local copies</summary><ul className="mt-2 space-y-1">{auto.data.map((b) => <li key={b.name} className="flex justify-between gap-4"><span className="break-all">{b.name}</span><span className="shrink-0 text-muted">{bytes(b.size)}, {when(b.createdAt)}</span></li>)}</ul></details>}
        </Panel>

        <Panel title="Your data">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void attempt(async () => saved(await call('data:exportAll'), 'Export'))}>Export all data</Button>
            <Button onClick={() => void attempt(async () => { const r = await call('data:import'); if (r) { await load(); notify(`${r.imported} profiles imported, ${r.skipped} already present.`) } })}>Import data</Button>
            <Button onClick={() => void attempt(async () => { const r = await call('app:integrity'); notify(r.problems.length ? `Problems found: ${r.problems.join('; ')}. Restore a recent backup.` : 'The database is healthy.', r.problems.length ? 'error' : 'info') })}>Check database</Button>
            <Button variant="danger" onClick={() => setPrompt('delete')}>Delete all data</Button>
          </div>
          {info.data && <dl className="mt-4 space-y-1 text-sm"><div><dt className="inline text-muted">Stored at </dt><dd className="inline break-all">{info.data.databasePath}</dd></div><div><dt className="inline text-muted">Database size </dt><dd className="inline">{bytes(info.data.databaseSize)}</dd></div><div><dt className="inline text-muted">Encryption </dt><dd className="inline">The database is not encrypted. Manual backups can be, with a passphrase.</dd></div><div><dt className="inline text-muted">Version </dt><dd className="inline">{info.data.version}, calculation engine {info.data.engineVersion}</dd></div><div><dt className="inline text-muted">Place data </dt><dd className="inline">GeoNames (geonames.org), adapted, licensed under CC BY 4.0</dd></div><div><dt className="inline text-muted">Speech recognition </dt><dd className="inline">Vosk and its small Indian English model by Alpha Cephei, vosk-browser, Apache License 2.0</dd></div></dl>}
        </Panel>

        <Panel title="Calculation history" actions={!!history.data?.length && <Button variant="quiet" onClick={() => void attempt(async () => { await call('history:clear'); history.reload() })}>Clear</Button>}>
          {history.data?.length ? <Table numeric={[3]} head={['Calculation', 'Profile', 'Detail', 'Time', 'When']} rows={history.data.slice(0, 15).map((h) => ({ key: String(h.id), cells: [h.kind, h.profileName ?? '-', h.detail, `${h.durationMs.toFixed(0)} ms`, when(h.createdAt)] }))} /> : <p className="text-muted">Nothing calculated yet.</p>}
        </Panel>
      </div>
      {prompt === 'delete' && <ConfirmDialog title="Delete all data?" typed="DELETE" action="Delete everything" onClose={() => setPrompt(null)} text="Every profile, Kundali, match, report, setting and automatic backup on this computer will be deleted. Backups and exports you saved elsewhere are not touched."
        onConfirm={() => void attempt(async () => { await call('data:deleteAll', { confirm: 'DELETE' }); await load(); for (const q of [info, auto, rules, history, model]) q.reload(); notify('All local data was deleted.') })} />}
      {(prompt === 'backup' || prompt === 'restore') && <PassphraseDialog mode={prompt} onClose={() => setPrompt(null)} onDone={() => { auto.reload(); info.reload(); rules.reload(); history.reload(); model.reload() }} />}
    </>
  )
}

function PassphraseDialog({ mode, onClose, onDone }: { mode: 'backup' | 'restore'; onClose: () => void; onDone: () => void }) {
  const { notify, load } = useApp()
  const [pass, setPass] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (mode === 'backup' && pass && pass.length < 8) return setError('Use at least 8 characters.')
    if (mode === 'backup' && pass !== again) return setError('The two passphrases do not match.')
    setBusy(true)
    setError('')
    try {
      if (mode === 'backup') {
        const r = await call('backup:create', pass ? { passphrase: pass } : {})
        if (r.path) notify(`${pass ? 'Encrypted backup' : 'Backup'} saved to ${r.path}`)
      } else {
        const r = await call('backup:restore', pass ? { passphrase: pass } : {})
        if (r.restored) { await load(); notify(`Backup restored. Your previous data was kept as ${r.safetyCopy}.`) }
      }
      onDone()
      onClose()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e))
      setBusy(false)
    }
  }
  return (
    <Dialog title={mode === 'backup' ? 'Back up your data' : 'Restore from backup'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="space-y-4">
        <p>{mode === 'backup' ? 'Add a passphrase to encrypt the file, or leave it empty for a plain backup. A lost passphrase cannot be recovered.' : 'This replaces the current data with the backup. A safety copy of the current data is kept first.'}</p>
        <Field label={mode === 'backup' ? 'Passphrase (optional)' : 'Passphrase, if the backup has one'} error={error || undefined}>{(p) => <Input {...p} type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} />}</Field>
        {mode === 'backup' && pass && <Field label="Repeat passphrase">{(p) => <Input {...p} type="password" autoComplete="off" value={again} onChange={(e) => setAgain(e.target.value)} />}</Field>}
        <div className="flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={busy}>{mode === 'backup' ? 'Choose location' : 'Choose backup file'}</Button></div>
      </form>
    </Dialog>
  )
}
