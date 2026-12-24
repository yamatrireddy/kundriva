import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { AppError } from '../errors'

export interface Position { latitude: number; longitude: number }

/**
 * Asks the Windows location service. Kundriva itself opens no connection: Windows finds the position,
 * and may use its own online service to do so. The text is fixed, so nothing from the page can reach it.
 */
const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Device
$w = New-Object System.Device.Location.GeoCoordinateWatcher ([System.Device.Location.GeoPositionAccuracy]::Default)
$null = $w.TryStart($false, [TimeSpan]::FromSeconds(5))
$end = (Get-Date).AddSeconds(15)
while ($w.Position.Location.IsUnknown -and $w.Permission -ne 'Denied' -and (Get-Date) -lt $end) { Start-Sleep -Milliseconds 200 }
$p = $w.Position.Location
$c = [Globalization.CultureInfo]::InvariantCulture
if ($w.Permission -eq 'Denied') { 'denied' } elseif ($p.IsUnknown) { 'unknown' } else { $p.Latitude.ToString($c) + ',' + $p.Longitude.ToString($c) }
$w.Stop()
`

export function parsePosition(text: string): Position | null {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text.trim())
  if (!m) return null
  const [latitude, longitude] = [Number(m[1]), Number(m[2])]
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null
}

const HOW = 'In Windows, open Settings, Privacy & security, Location, and allow location for this device and for desktop apps. You can also choose the place yourself in Settings.'

/** `fixed` replaces the location service: "latitude,longitude", or anything else to switch it off. */
export async function currentPosition(fixed = process.env['KUNDRIVA_LOCATION']): Promise<Position> {
  if (fixed !== undefined) {
    const p = parsePosition(fixed)
    if (!p) throw new AppError('LOCATION', 'Finding the current location is switched off.')
    return p
  }
  if (process.platform !== 'win32') throw new AppError('LOCATION', 'The current location is available on Windows only. Please choose the place in Settings.')
  const exe = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe')
  const out = await new Promise<string>((resolve, reject) =>
    execFile(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', SCRIPT], { timeout: 30_000, windowsHide: true }, (e, stdout) => (e ? reject(e) : resolve(stdout))),
  ).catch((e: unknown) => {
    console.error('Location failed', e)
    throw new AppError('LOCATION', `The current location could not be read. ${HOW}`)
  })
  const p = parsePosition(out)
  if (!p) throw new AppError('LOCATION', `${out.trim() === 'denied' ? 'Windows does not allow Kundriva to see the location.' : 'Windows could not find the current location.'} ${HOW}`)
  return p
}
