import { render } from 'preact'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as Native } from '@capacitor/app'
import '@fontsource-variable/figtree/wght.css'
import './style.css'
import { dayKey } from './nutrition.js'
import { load, saveError, state } from './store.js'
import { Icon, Overlays, back, nav, push, setDate, setTab, sheet, toast, us, useApp } from './ui.jsx'
import { Food, QuickAdd, logFood, openAdd, slotNow, startScan } from './food.jsx'
import { startUpdates } from './update.jsx'
import { Exercise, Today, Weigh, addWater } from './today.jsx'
import { Progress } from './progress.jsx'
import { You } from './settings.jsx'

const TABS = [['today', 'Today', Today], ['food', 'Food', Food], ['add', 'Add'], ['progress', 'Progress', Progress], ['you', 'You', You]]
const addMenu = () => sheet('Add to your day', [
  { icon: 'scan', label: 'Scan food', run: () => startScan(f => logFood(f)) },
  { icon: 'search', label: 'Find food', run: () => openAdd(slotNow()) },
  { icon: 'bolt', label: 'Calories', run: () => push(QuickAdd, { slot: slotNow(), date: nav.date }) },
  { icon: 'drop', label: 'Water', run: () => { addWater(us() ? 236.588 : 250); toast(`${us() ? '8 fl oz' : '250 ml'} of water added`, { label: 'Undo', run: () => addWater(us() ? -236.588 : -250) }) } },
  { icon: 'move', label: 'Exercise', run: () => push(Exercise, { date: nav.date }) },
  { icon: 'scale', label: 'Weight', run: () => push(Weigh, { date: nav.date }) }], true)

let shown
function theme() {
  const t = state.settings.theme, root = document.documentElement.dataset
  root.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t
  root.accent = state.settings.accent
  if (shown !== t && Capacitor.isNativePlatform()) SystemBars.setStyle({ style: { auto: SystemBarsStyle.Default, light: SystemBarsStyle.Light, dark: SystemBarsStyle.Dark }[t] }).catch(() => {})
  shown = t
}
function Root() {
  useApp(); theme()
  const Tab = TABS.find(t => t[0] === nav.tab)[2], covered = nav.stack.length > 0
  return <>
    {saveError && <p class="alarm" role="alert">Your last change could not be saved ({saveError}). Free up space on your phone, then change anything to try again.</p>}
    <div class="tab" inert={covered}><Tab key={nav.tab} /></div>
    <nav inert={covered}>{TABS.map(([k, t]) => k === 'add' ? <button class="add" aria-label="Add" onClick={addMenu}><Icon n="plus" /></button> : <button aria-current={k === nav.tab ? 'page' : undefined} onClick={() => setTab(k)}><Icon n={k} /><span>{t}</span></button>)}</nav>
    {nav.stack.map((p, i) => <div class="layer" key={p.id} inert={i < nav.stack.length - 1}><p.Comp {...p.props} /></div>)}
    <Overlays /></>
}
await load()
render(<Root />, document.getElementById('app'))
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme)
startUpdates()
if (Capacitor.isNativePlatform()) {
  Native.addListener('backButton', () => { if (!back()) Native.minimizeApp() })
  let last = dayKey()
  Native.addListener('resume', () => { const t = dayKey(); if (t !== last) { if (nav.date === last) setDate(t); last = t } })
}
