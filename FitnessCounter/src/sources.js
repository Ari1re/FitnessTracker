import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { expandUpcE, fromOFF, searchFoods } from './nutrition.js'

const native = Capacitor.isNativePlatform()
export const REPO = 'Ari1re/FitnessTracker'
const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,serving_quantity_unit,product_quantity_unit,nutriments'
const UA = `FitnessCounter/0.1 (https://github.com/${REPO})`

async function getJson(url) {
  const r = await CapacitorHttp.get({ url, headers: native ? { 'User-Agent': UA, Accept: 'application/json' } : {}, connectTimeout: 12000, readTimeout: 15000 })
  const data = typeof r.data === 'string' ? (() => { try { return JSON.parse(r.data) } catch { return null } })() : r.data
  return { status: r.status, data }
}

/** Food for a barcode, null when nobody has added it, or throws when offline / the service is down. */
export async function lookupBarcode(code) {
  const { status, data } = await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)
  if (data?.product) return { ...fromOFF(data.product), barcode: code }
  if (status === 404 || data?.status === 0) return null
  throw new Error('Open Food Facts is not answering')
}
export async function searchOnline(q) {
  const e = encodeURIComponent(q)
  const tries = [
    `https://search.openfoodfacts.org/search?q=${e}&page_size=25&fields=${FIELDS}`,
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&search_simple=1&action=process&json=1&page_size=25&fields=${FIELDS}`,
  ]
  for (const url of tries) {
    try {
      const { data } = await getJson(url)
      const list = data?.hits || data?.products
      if (Array.isArray(list)) return list.map(fromOFF).filter(f => f.name && f.per100.kcal != null)
    } catch { /* try the next address */ }
  }
  throw new Error('Open Food Facts is not answering')
}

let rows
export async function searchBuiltIn(q) {
  rows ||= await (await fetch('./foods.json')).json()
  return searchFoods(rows, q).map(([name, kcal, protein, carbs, fat, fiber, sugar, sat, sodium]) =>
    ({ name, brand: '', source: 'USDA', base: 'g', per100: { kcal, protein, carbs, fat, fiber, sugar, sat, sodium }, servings: [] }))
}

/** Opens the phone's scanner. Returns the code, or null if it was closed. Throws with a plain message otherwise. */
export const scanner = { open: false }
export async function scanBarcode(onStatus = () => {}) {
  if (!native) throw new Error('The camera scanner works in the Android app. Type the number instead.')
  const { BarcodeScanner, BarcodeFormat: F } = await import('@capacitor-mlkit/barcode-scanning')
  const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()
  if (!available) {
    onStatus('Setting up the scanner. This happens once.')
    await new Promise(async (ok, fail) => {
      const timer = setTimeout(() => fail(new Error('The scanner is still downloading. Try again in a minute.')), 60000)
      const l = await BarcodeScanner.addListener('googleBarcodeScannerModuleInstallProgress', ev => {
        if (ev.state === 4) { clearTimeout(timer); l.remove(); ok() }                       // completed
        if (ev.state === 3 || ev.state === 5) { clearTimeout(timer); l.remove(); fail(new Error('The scanner could not be downloaded. Check your connection.')) }
      })
      BarcodeScanner.installGoogleBarcodeScannerModule().catch(e => { clearTimeout(timer); l.remove(); /already/i.test(e?.message || '') ? ok() : fail(e) })
    })
  }
  scanner.open = true
  try {
    const { barcodes } = await BarcodeScanner.scan({ formats: [F.Ean13, F.Ean8, F.UpcA, F.UpcE], autoZoom: true })
    const b = barcodes[0]
    return b?.rawValue ? (b.format === F.UpcE ? expandUpcE(b.rawValue) : b.rawValue) : null
  } catch (e) {
    if (/cancel/i.test(e?.message || '')) return null
    throw e
  } finally { scanner.open = false }
}

export async function checkUpdate(currentBuild) {
  const { status, data } = await getJson(`https://api.github.com/repos/${REPO}/releases/tags/latest`)
  if (status !== 200) throw new Error('GitHub is not answering')
  const code = +(/versionCode: (\d+)/.exec(data.body || '')?.[1] || 0)
  const apk = (data.assets || []).find(a => a.name.endsWith('.apk'))
  return { newer: code > currentBuild, build: code, url: apk?.browser_download_url, name: data.name }
}
