// Keeps the app current with the "latest" GitHub release.
// A new build is downloaded in the background. Once Android allows silent updates it is installed when you
// leave the app; until then (before you allow it once, or on Android 11 and older) Today shows an Install button.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { App } from '@capacitor/app'
import { flush, state } from './store.js'
import { checkUpdate, scanner } from './sources.js'
import { ask, nav, ping, toast } from './ui.jsx'

const native = Capacitor.isNativePlatform()
const Updater = registerPlugin('Updater')
export const upd = { phase: 'idle', build: 0, name: '', url: '', pct: 0, silent: false }
const set = p => { Object.assign(upd, p); ping() }
const mem = { get: k => { try { return +localStorage.getItem(k) || 0 } catch { return 0 } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* only a convenience */ } } }
const HOUR = 3600e3
let checking = false, lastTry = 0

async function download() {
  set({ phase: 'downloading', pct: 0 })
  try { await Updater.download({ url: upd.url }); set({ phase: 'ready' }); return true } catch (e) { set({ phase: 'available' }); throw e }
}
async function install() {
  let { allowed } = await Updater.status()
  if (!allowed) {
    if (!await ask('Android needs your OK before FitnessCounter can update itself. Turn on “Allow from this source” on the next screen, then come back.', 'Open settings')) return
    allowed = (await Updater.askPermission()).allowed
    if (!allowed) return toast('Updates stay off until that switch is on.')
  }
  await flush()
  set({ phase: 'installing' })
  try { await Updater.install() } catch (e) { set({ phase: 'available' }); toast(`Update failed: ${e.message}`) }
}
export async function updateNow() {
  try { if (upd.phase !== 'ready') await download(); await install() } catch (e) { toast(`Update failed: ${e.message}`) }
}
export async function check(byHand) {
  if (!native || checking || ['downloading', 'installing'].includes(upd.phase)) return
  if (!byHand && (!state.settings.autoUpdate || Date.now() - mem.get('update-checked') < HOUR || Date.now() - lastTry < HOUR / 12)) return
  checking = true; lastTry = Date.now()
  if (byHand) set({ phase: 'checking' })
  try {
    const mine = +(await App.getInfo()).build, r = await checkUpdate(mine)
    // Only "nothing new" is remembered across restarts, so a download that was cut off is picked up on the next open.
    if (!r.newer || !r.url) { mem.set('update-checked', Date.now()); return set({ phase: 'current' }) }
    const s = await Updater.status()
    set({ build: r.build, name: r.name, url: r.url, silent: s.silent, phase: s.downloaded >= r.build ? 'ready' : 'available' })
    if (upd.phase === 'available' && state.settings.autoUpdate && !s.metered) await download().catch(() => {})
  } catch { if (byHand) { set({ phase: 'idle' }); toast('Could not reach GitHub.') } } finally { checking = false }
}
export async function startUpdates() {
  if (!native) return
  Updater.addListener('progress', p => set({ pct: p.percent }))
  Updater.addListener('installed', r => { if (!r.ok) { set({ phase: 'ready' }); toast(r.cancelled ? 'Update cancelled. You can install it later from Today or Settings.' : `Update failed: ${r.message || 'Android refused it'}`) } })
  App.addListener('appStateChange', ({ isActive }) => isActive ? check() : installQuietly())
  try {
    const s = await Updater.status()
    if (s.downloaded) set({ phase: 'ready', build: s.downloaded, name: `build ${s.downloaded}`, silent: s.silent })
  } catch { /* the check below still runs */ }
  check()
}
/** Runs when the app leaves the screen. Skipped while a page or the scanner is open, so nothing half-typed is lost. */
async function installQuietly() {
  if (upd.phase !== 'ready' || !upd.silent || !state.settings.autoUpdate || nav.stack.length || scanner.open || mem.get('update-tried') === upd.build) return
  mem.set('update-tried', upd.build) // one quiet try per build
  try { await flush(); await Updater.install({ quiet: true }) } catch { /* the Install button is still there */ }
}

export function UpdateNote() {
  if (!['available', 'downloading', 'ready', 'installing'].includes(upd.phase)) return null
  const busy = upd.phase === 'downloading' || upd.phase === 'installing'
  return <div class="note hot" role="status"><p><b>{{ available: 'Update available', downloading: `Downloading update, ${upd.pct}%`, ready: 'Update ready', installing: 'Installing update' }[upd.phase]}</b></p>
    <p>{upd.phase === 'installing' ? 'The app closes when it is done. Open it again to use the new version.' : upd.phase === 'ready' && upd.silent && state.settings.autoUpdate ? 'It installs by itself after you leave the app.' : 'Your diary, pantry and meals are kept.'}</p>
    {!busy && <button class="btn wide" onClick={updateNow}>{upd.phase === 'ready' ? 'Install now' : 'Download and install'}</button>}</div>
}
