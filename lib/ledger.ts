import type { Deal, PriceLedger } from './types.ts'
import { productKey } from './identity.ts'
import { categorize } from './categorize.ts'

export const LEDGER_LIMIT = 6_000_000
const dayNumber = (date: string) => Date.parse(date.slice(0, 10)) / 86400000
const isoDay = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10)

// v2 on disk only. Absolute UTC epoch days keep unchanged records stable.
// Each run is [first day, consecutive observations, price, source index].
type Run = [number, number, number, number]
type Product = [string, string, number, ...Run[]]
interface CompactLedger { version: 2; updatedAt: string; sources: string[]; products: Record<string, Product> }

export function encodeLedger(ledger: PriceLedger): string {
  const sources = new Map<string, number>()
  const products: CompactLedger['products'] = Object.create(null)
  for (const [key, entry] of Object.entries(ledger.products)) {
    const runs: Run[] = []
    for (const { d, p, s } of entry.series) {
      if (!sources.has(s)) sources.set(s, sources.size)
      const day = dayNumber(d), source = sources.get(s)!
      const last = runs.at(-1)
      if (last && last[0] + last[1] === day && last[2] === p && last[3] === source) last[1]++
      else runs.push([day, 1, p, source])
    }
    products[key] = [entry.title, entry.currency, dayNumber(entry.firstSeen), ...runs]
  }
  return JSON.stringify({ version: 2, updatedAt: ledger.updatedAt, sources: [...sources.keys()], products }) + '\r\n'
}

export function decodeLedger(json: string): PriceLedger {
  const data: PriceLedger | CompactLedger = JSON.parse(json)
  if (!data?.products || ![1, 2].includes(data.version)) throw new Error('Invalid price ledger')
  if (data.version === 1) return data
  const products: PriceLedger['products'] = {}
  for (const [key, [title, currency, first, ...runs]] of Object.entries(data.products)) {
    const series: PriceLedger['products'][string]['series'] = []
    for (const [start, count, p, source] of runs) {
      const s = data.sources[source]
      if (!Number.isInteger(start) || !Number.isInteger(count) || count < 1 || count > 120 ||
          !Number.isFinite(p) || p < 0 || typeof s !== 'string') throw new Error('Invalid ledger run')
      for (let i = 0; i < count; i++) series.push({ d: isoDay(start + i), p, s })
    }
    products[key] = { title, currency, firstSeen: isoDay(first), series }
  }
  return { version: 1, updatedAt: data.updatedAt, products }
}

export const emptyLedger = (now: Date): PriceLedger => ({ version: 1, updatedAt: now.toISOString(), products: {} })
/**
 * A row 50 times the product's median is a misread feed, never a price. Only highs go:
 * a very low row may be the pricing mistake this index exists to find.
 */
export function dropImpossibleHighs<T extends { p: number }>(series: T[]): T[] {
  if (series.length < 5) return series
  const sorted = series.map(r => r.p).sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]!
  return median > 0 ? series.filter(r => r.p < median * 50) : series
}
export function pruneLedger(ledger: PriceLedger, now: Date, maxBytes = LEDGER_LIMIT): PriceLedger {
  const today = now.toISOString().slice(0, 10)
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 119 * 86400000).toISOString().slice(0, 10)
  const products: PriceLedger['products'] = {}
  for (const [key, value] of Object.entries(ledger.products)) {
    const days = new Map<string, { d: string; p: number; s: string }>()
    for (const row of value.series) if (row.d >= cutoff && row.d <= today && Number.isFinite(row.p) && row.p >= 0) {
      if (!days.has(row.d) || days.get(row.d)!.p > row.p) days.set(row.d, { ...row })
    }
    const series = dropImpossibleHighs([...days.values()].sort((a,b) => a.d.localeCompare(b.d)))
    if (series.length) products[key] = { ...value, series }
  }
  const result: PriceLedger = { version: 1, updatedAt: now.toISOString(), products }
  const bytes = () => new TextEncoder().encode(encodeLedger(result)).length
  if (bytes() <= maxBytes) return result

  // Evict whole products. Binary search the eviction order using actual encoded
  // sizes, including UTF-8 titles and the changing source dictionary.
  const stale = isoDay(dayNumber(today) - 30)
  const order = Object.entries(products).map(([key, entry]) => {
    const last = entry.series.at(-1)!.d
    return { key, last, idle: entry.series.length === 1 && last <= stale }
  }).sort((a, b) => Number(b.idle) - Number(a.idle) || a.last.localeCompare(b.last) || a.key.localeCompare(b.key))
  let lo = 0, hi = order.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    const remove = new Set(order.slice(0, mid).map(item => item.key))
    result.products = Object.fromEntries(Object.entries(products).filter(([key]) => !remove.has(key)))
    if (bytes() <= maxBytes) hi = mid
    else lo = mid + 1
  }
  for (const { key } of order.slice(0, lo)) delete products[key]
  result.products = products
  return result
}
export function mergeLedger(ledger: PriceLedger, offers: Deal[], now: Date): PriceLedger {
  const next: PriceLedger = { ...ledger, products: Object.fromEntries(Object.entries(ledger.products).map(([k,v]) => [k, { ...v, series: v.series.map(r => ({ ...r })) }])) }
  const day = now.toISOString().slice(0, 10)
  for (const d of offers) {
    if (categorize(d.title, d.category, d.store) === 'videojuegos' || !Number.isFinite(d.price) || d.price < 0) continue
    const key = productKey(d)
    let existing: PriceLedger['products'][string] | undefined = next.products[key]
    // A Shopify handle can switch its cheapest available configuration. Reset rather than compare unlike variants.
    if (existing && key.startsWith('shopify:') && existing.title !== d.title) { delete next.products[key]; existing = undefined }
    // Contract has one currency per product: never mix monetary units.
    if (existing && existing.currency !== d.currency) continue
    const entry = existing || (next.products[key] = { title: d.title, currency: d.currency, firstSeen: day, series: [] })
    entry.firstSeen = entry.firstSeen < day ? entry.firstSeen : day
    const row = entry.series.find(r => r.d === day)
    if (!row) entry.series.push({ d: day, p: d.price, s: d.source })
    else if (d.price < row.p) { row.p = d.price; row.s = d.source }
  }
  return pruneLedger(next, now)
}
export function seedLedger(archives: { date: string; deals: Deal[] }[], now: Date): PriceLedger {
  let ledger = emptyLedger(now)
  for (const file of [...archives].sort((a,b) => a.date.localeCompare(b.date))) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(file.date) && file.date < now.toISOString().slice(0,10)) ledger = mergeLedger(ledger, file.deals, new Date(file.date + 'T00:00:00Z'))
  }
  return pruneLedger(ledger, now)
}
export function ledgerHistory(d: Deal, ledger: PriceLedger, now: Date): Deal['history'] {
  const entry = ledger.products[productKey(d)]
  if (!entry || entry.currency !== d.currency || (productKey(d).startsWith('shopify:') && entry.title !== d.title)) return undefined
  const rows = entry.series.filter(r => r.d < now.toISOString().slice(0, 10))
  if (!rows.length) return undefined
  return { days: rows.length, minPrice: Math.min(...rows.map(r => r.p)), maxPrice: Math.max(...rows.map(r => r.p)), firstSeen: entry.firstSeen }
}
