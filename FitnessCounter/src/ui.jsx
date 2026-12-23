import { useEffect, useRef, useState } from 'preact/hooks'
import { NUTRIENTS, MASS, VOLUME, dayKey, parseDay, addDays } from './nutrition.js'
import { state, subscribe } from './store.js'

/* ---- navigation: a tab plus a stack of pages; every page stays mounted so half-filled forms survive ---- */
export const nav = { tab: 'today', stack: [], date: dayKey() }
let toastState = null, busyText = null, askState = null
const listeners = new Set()
export const ping = () => listeners.forEach(f => f())
let pageId = 0
export const push = (Comp, props = {}) => { document.activeElement?.blur?.(); nav.stack = [...nav.stack, { id: ++pageId, Comp, props }]; ping() }
export const pop = (n = 1) => { nav.stack = nav.stack.slice(0, Math.max(0, nav.stack.length - n)); ping() }
export const popTo = depth => { nav.stack = nav.stack.slice(0, depth); ping() }
export const setTab = t => { nav.tab = t; nav.stack = []; ping(); window.scrollTo(0, 0) }
export const setDate = d => { nav.date = d; ping() }
export const toast = (text, action) => { const t = (toastState = { text, action }); ping(); setTimeout(() => { if (toastState === t) { toastState = null; ping() } }, action ? 6000 : 3200) }
export const busy = t => { busyText = t; ping() }
export const ask = (text, yes, danger) => new Promise(ok => { askState = { text, yes, danger, done: v => { askState = null; ping(); ok(v) } }; ping() })
/** Hardware back button. Returns false when there is nothing left to close. */
export function back() {
  if (askState) { askState.done(false); return true }
  if (busyText) return true
  if (nav.stack.length) { pop(); return true }
  if (nav.tab !== 'today') { setTab('today'); return true }
  return false
}
export function useApp() {
  const [, set] = useState(0)
  useEffect(() => { const f = () => set(n => n + 1); listeners.add(f); const un = subscribe(f); return () => { listeners.delete(f); un() } }, [])
}

export function Overlays() {
  return <>
    {toastState && <div class="toast" role="status"><span>{toastState.text}</span>
      {toastState.action && <button onClick={() => { const a = toastState.action; toastState = null; ping(); a.run() }}>{toastState.action.label}</button>}</div>}
    {busyText && <div class="scrim" role="status"><div class="dialog"><div class="spin" /><p>{busyText}</p></div></div>}
    {askState && <div class="scrim" onClick={e => e.target === e.currentTarget && askState.done(false)}>
      <div class="dialog" role="alertdialog" aria-modal="true"><p>{askState.text}</p>
        <div class="row end"><button class="btn quiet" onClick={() => askState.done(false)}>Cancel</button>
          <button class={'btn ' + (askState.danger ? 'danger' : '')} onClick={() => askState.done(true)}>{askState.yes}</button></div></div></div>}
  </>
}

/* ---- icons ---- */
const P = {
  today: 'M5 3h14v18H5zM8 7h8M8 11h8M8 15h5', pantry: 'M7 3h10v4H7zM6 7h12v14H6zM6 12h12M6 17h12', meals: 'M3 11h18a9 9 0 0 1-6 8.5V21H9v-1.500A9 9 0 0 1 3 11zM9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4',
  progress: 'M4 20V10M10 20V4M16 20v-7M21 20H3', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M12 8v8M16 8v8', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 20l1-4L16 5l3 3L8 19z', copy: 'M8 8h12v12H8zM4 16V4h12',
}
export const Icon = ({ n, fill }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d={P[n]} /></svg>
export const IconBtn = ({ n, label, onClick, fill, cls = '' }) => <button class={'iconbtn ' + cls} aria-label={label} onClick={onClick}><Icon n={n} fill={fill} /></button>

/* ---- layout ---- */
export const Page = ({ title, actions, foot, children }) => <div class="page">
  <header class="bar"><IconBtn n="back" label="Back" onClick={() => pop()} /><h1>{title}</h1>{actions}</header>
  <main>{children}</main>{foot && <footer class="foot">{foot}</footer>}</div>
export const Field = ({ label, hint, suffix, onValue, ...p }) => <label class="field"><span>{label}</span>
  <div class="inp"><input {...p} onInput={e => onValue(e.currentTarget.value)} />{suffix && <i>{suffix}</i>}</div>{hint && <small>{hint}</small>}</label>
export const NumField = p => <Field inputMode="decimal" autocomplete="off" {...p} />
export const Choice = ({ label, value, options, onValue }) => <div class="field"><span>{label}</span><div class="chips" role="group" aria-label={label}>
  {options.map(([v, t]) => <button type="button" aria-pressed={v === value} onClick={() => onValue(v)}>{t}</button>)}</div></div>
export const Tabs = ({ value, options, onValue }) => <div class="tabs" role="group">{options.map(([v, t]) => <button type="button" aria-pressed={v === value} onClick={() => onValue(v)}>{t}</button>)}</div>
export const Switch = ({ label, hint, on, onValue }) => <label class="switch"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={e => onValue(e.currentTarget.checked)} /></label>
export const Empty = ({ children }) => <div class="empty">{children}</div>
export const UnitSelect = ({ food, value, onValue, label = 'Unit' }) => <select aria-label={label} value={value} onChange={e => onValue(e.currentTarget.value)}>
  {!!food.servings?.length && <optgroup label="This food">{food.servings.map(s => <option value={s.label}>{s.label} ({fmt(s.amt)} {food.base})</option>)}</optgroup>}
  <optgroup label="Weight">{Object.keys(MASS).map(u => <option value={u}>{u}</option>)}</optgroup>
  <optgroup label="Volume">{Object.keys(VOLUME).map(u => <option value={u}>{u}</option>)}</optgroup></select>

/* ---- numbers ---- */
export const fmt = (n, d = 1) => n == null ? '–' : (+n.toFixed(Math.abs(n) >= 100 ? 0 : d)).toLocaleString('en-US')
export const kc = n => n == null ? '–' : Math.round(n).toLocaleString('en-US')
export const amountText = (qty, unit) => { const q = fmt(qty, 2); return `${q} ${qty > 1 && ['serving', 'cup'].includes(unit) ? unit + 's' : unit}` }
export const us = () => state.settings.units === 'us'
export const weightOut = kg => us() ? kg / 0.45359237 : kg
export const weightIn = v => us() ? v * 0.45359237 : v
export const lenOut = cm => us() ? cm / 2.54 : cm
export const lenIn = v => us() ? v * 2.54 : v
export const waterText = ml => us() ? `${fmt(ml / 29.5735)} fl oz` : `${fmt(ml)} ml`
export const dateText = (k, long) => {
  const t = dayKey()
  if (!long && k === t) return 'Today'
  if (!long && k === addDays(t, -1)) return 'Yesterday'
  if (!long && k === addDays(t, 1)) return 'Tomorrow'
  return parseDay(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

/** A nutrition facts panel for any amount of anything. */
export const Label = ({ n, amount, goals }) => <section class="label" aria-label="Nutrition facts">
  {amount && <div class="lamount">{amount}</div>}
  <div class="lkcal"><b>Calories</b><b class="num">{kc(n?.kcal)}</b></div>
  {NUTRIENTS.slice(1).map(x => <div class={'lrow' + (x.sub ? ' sub' : '')}><span>{x.name}</span><span class="num">{n?.[x.k] == null ? '–' : `${fmt(n[x.k])} ${x.unit}`}{goals?.[x.k] ? <em> / {fmt(goals[x.k])}</em> : null}</span></div>)}
</section>

export const Meter = ({ value, goal, color }) => <div class="meter" style={{ '--c': `var(--${color})` }}><i style={{ width: Math.min(100, goal ? value / goal * 100 : 0) + '%' }} /></div>

export function useField(init) { const [v, set] = useState(init); return [v, set] }
export const useOnce = f => { const r = useRef(); if (!r.current) r.current = { v: f() }; return r.current.v }
