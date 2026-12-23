import { useEffect, useState } from 'preact/hooks'
import { NUTRIENTS, MASS, VOLUME, dayKey, parseDay, addDays } from './nutrition.js'
import { state, subscribe } from './store.js'

/* ---- navigation: a tab plus a stack of pages; every page stays mounted so half-filled forms survive ---- */
export const nav = { tab: 'today', stack: [], date: dayKey(), sub: { today: 'food', food: 'pantry', progress: 'overview', you: 'goals' } }
export const setSub = (tab, v) => { nav.sub = { ...nav.sub, [tab]: v }; ping() }
let toastState = null, busyText = null, askState = null, sheetState = null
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
/** A menu that slides up. items: [{ icon, label, hint, run, danger }] */
export const sheet = (title, items, grid) => { toastState = null; sheetState = { title, items, grid }; ping() }
const closeSheet = () => { sheetState = null; ping() }
/** Hardware back button. Returns false when there is nothing left to close. */
export function back() {
  if (askState) { askState.done(false); return true }
  if (busyText) return true
  if (sheetState) { closeSheet(); return true }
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
    {sheetState && <div class="scrim low" onClick={e => e.target === e.currentTarget && closeSheet()}><div class="actions" role="dialog" aria-modal="true" aria-label={sheetState.title}>
      <h2>{sheetState.title}</h2><div class={sheetState.grid ? 'tiles' : 'menu'}>{sheetState.items.filter(Boolean).map(i => <button class={i.danger ? 'bad' : ''} onClick={() => { closeSheet(); i.run() }}><span class="blob"><Icon n={i.icon} /></span><span>{i.label}{i.hint && <small>{i.hint}</small>}</span></button>)}</div>
      <button class="btn quiet wide" onClick={closeSheet}>Close</button></div></div>}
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
  today: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8.500 3v4M15.500 3v4', food: 'M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 1-4 4-4 7v3h4', progress: 'M4 20h16M7 16v-4M12 16V6M17 16V9', you: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500',
  scan: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9v6M12 9v6M16 9v6', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500',
  star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 20l1-4L16 5l3 3L8 19z', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', more: 'M5 12h.01M12 12h.01M19 12h.01', search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', drop: 'M12 3.500c3.500 4 6 7 6 10.200A6 6 0 0 1 6 13.700C6 10.500 8.500 7.500 12 3.500z', move: 'M3 12h3M18 12h3M6 8v8M18 8v8M9 6v12M15 6v12M9 12h6', scale: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 9c2.500-2 5.500-2 8 0l-2 3h-4z', cart: 'M3 4h2.500l2 11h10l2-8H6.500M9 19.500h.01M16 19.500h.01', bowl: 'M3 11h18a9 9 0 0 1-18 0zM9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4',
}
export const Icon = ({ n, fill }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width={n === 'more' ? 3 : 2} stroke-linecap="round" stroke-linejoin="round"><path d={P[n]} /></svg>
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
export const Tabs = ({ value, options, onValue }) => { const at = options.findIndex(o => o[0] === value)
  return <div class="tabs" role="group" style={{ '--n': options.length, '--at': at }}><i />{options.map(([v, t]) => <button type="button" aria-pressed={v === value} onClick={() => onValue(v)}>{t}</button>)}</div> }
export const Card = ({ title, side, children, cls = '' }) => <section class={'card ' + cls}>{(title || side) && <div class="chead"><h2>{title}</h2>{side}</div>}{children}</section>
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

/** Nutrition for any amount of anything: calories, where they come from, then every nutrient we have a value for. */
export const Label = ({ n, amount }) => {
  const parts = [['protein', 'Protein', 4, 's1'], ['carbs', 'Carbs', 4, 's2'], ['fat', 'Fat', 9, 's3']].map(([k, t, f, c]) => ({ t, c, g: n?.[k], e: (n?.[k] || 0) * f })), all = parts.reduce((a, p) => a + p.e, 0)
  return <section class="card facts" aria-label="Nutrition">
    <div class="fhead"><b class="num">{kc(n?.kcal)}</b><span>calories{amount && <small>{amount}</small>}</span></div>
    <div class="split" aria-hidden="true">{parts.map(p => <i style={{ flex: all ? p.e / all : 1, background: `var(--${p.c})`, opacity: all ? 1 : .25 }} />)}</div>
    <div class="trio">{parts.map(p => <div><span><i class="key" style={{ background: `var(--${p.c})` }} />{p.t}</span><b class="num">{p.g == null ? '–' : fmt(p.g) + ' g'}</b><small>{all ? Math.round(p.e / all * 100) + '%' : ' '}</small></div>)}</div>
    {NUTRIENTS.filter(x => !['kcal', 'protein', 'carbs', 'fat'].includes(x.k) && (x.extra ? n?.[x.k] != null : !n || x.k in n)).map(x => <div class="lrow"><span>{x.name}</span><span class="num">{n?.[x.k] == null ? '–' : `${fmt(n[x.k])} ${x.unit}`}</span></div>)}
  </section>
}

/** Progress ring. parts: amounts drawn one after another with a small gap between them. */
export function Ring({ parts, goal, size = 168, width = 15, children, color = 'accent' }) {
  const r = (size - width) / 2, C = 2 * Math.PI * r, total = parts.reduce((a, b) => a + b, 0), max = Math.max(goal, total) || 1, gap = 3, live = parts.filter(p => p > 0)
  let at = 0
  return <div class="ring" style={{ width: size + 'px', height: size + 'px' }}><svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><g transform={`rotate(-90 ${size / 2} ${size / 2})`} fill="none" stroke-width={width}>
    <circle class="track" cx={size / 2} cy={size / 2} r={r} />
    {live.map((p, i) => { const len = p / max * C, el = <circle key={i} class="arc" cx={size / 2} cy={size / 2} r={r} stroke={`var(--${color})`} stroke-dasharray={`${Math.max(1, len - (live.length > 1 ? gap : 0))} ${C}`} stroke-dashoffset={-at} />; at += len; return el })}</g></svg><div>{children}</div></div>
}

export const Meter = ({ value, goal, color }) => <div class="meter" style={{ '--c': `var(--${color})` }}><i style={{ width: Math.min(100, goal ? value / goal * 100 : 0) + '%' }} /></div>

