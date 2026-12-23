import { render } from 'preact'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as Native } from '@capacitor/app'
import '@fontsource-variable/archivo/wdth.css'
import './style.css'
import { dayKey } from './nutrition.js'
import { load, saveError, state } from './store.js'
import { Icon, Overlays, back, nav, setDate, setTab, useApp } from './ui.jsx'
import { Meals, Pantry, logFood, startScan } from './food.jsx'
import { startUpdates } from './update.jsx'
import { Today } from './today.jsx'
import { Progress } from './progress.jsx'

const TABS = [['today', 'Today', Today], ['pantry', 'Pantry', Pantry], ['scan', 'Scan'], ['meals', 'Meals', Meals], ['progress', 'Progress', Progress]]
let shown
function theme() {
  const t = state.settings.theme
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t
  if (shown !== t && Capacitor.isNativePlatform()) SystemBars.setStyle({ style: { auto: SystemBarsStyle.Default, light: SystemBarsStyle.Light, dark: SystemBarsStyle.Dark }[t] }).catch(() => {})
  shown = t
}
function Root() {
  useApp(); theme()
  const Tab = TABS.find(t => t[0] === nav.tab)[2]
  return <>
    {saveError && <p class="alarm" role="alert">Your last change could not be saved ({saveError}). Free up space on your phone, then change anything to try again.</p>}
    <div class="tab" inert={nav.stack.length > 0}><Tab key={nav.tab} /></div>
    <nav inert={nav.stack.length > 0}>{TABS.map(([k, t]) => <button class={k} aria-current={k === nav.tab ? 'page' : undefined} onClick={() => k === 'scan' ? startScan(f => logFood(f)) : setTab(k)}><Icon n={k} /><span>{t}</span></button>)}</nav>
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
