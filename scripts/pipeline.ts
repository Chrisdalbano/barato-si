import { cleanTitle, expiredOffer, missingCarryovers } from '../lib/cleanup.ts'
import { tagsOf } from '../lib/tags.ts'
import { topicsOf } from '../lib/topics.ts'
import { categorize } from '../lib/categorize.ts'
import { productKey, brandOf, isDirect } from '../lib/identity.ts'
import { emptyLedger, mergeLedger, ledgerHistory } from '../lib/ledger.ts'
import { resolveReference, type CuratedPrice } from '../lib/reference.ts'
import { applyGate, diversify, isGame, rankValue, shallowLedgerCut } from '../lib/interest.ts'
import type { Deal, DealsFile, SourceOutcome, PriceLedger } from '../lib/types.ts'
import { normalizeSource, type Source } from '../lib/normalize.ts'
import { dedupe } from '../lib/dedupe.ts'
import { scoreDeal } from '../lib/rank.ts'
import { bounded } from '../lib/budget.ts'
import { classify, type ClassifyCache } from '../lib/classify.ts'
import type { RequestContext } from './network.ts'
import { retainCollected } from './outputs.ts'
import { verifyCandidates } from './verify.ts'
export { readPrevious } from './history.ts'
export { writeOutputs, rss } from './outputs.ts'

interface CollectOptions {
  sourceTimeout?: number; runTimeout?: number; signal?: AbortSignal
  env?: Record<string, string | undefined>; cache?: ClassifyCache; fetcher?: typeof fetch
  ledger?: PriceLedger; curated?: CuratedPrice[]
  onLedger?: (ledger: PriceLedger) => void
  onCollected?: (offers: Deal[]) => void
  onCache?: (cache: ClassifyCache) => void
  /** The currently published file, so a source blocked this run can carry its recent offers over. */
  latest?: Pick<DealsFile, 'generatedAt' | 'sources' | 'deals'>
  /** Max age of `latest` for carry-over, ms. Default 14 h. */
  reuseWindow?: number
}
const clock = (iso: string) => new Date(iso).toISOString().slice(11, 16) + ' UTC'
// A publisher that challenges the CI runner's IP (Cloudflare) but answers the
// owner's machine would otherwise vanish twice a day. Carry its offers from the
// published file when that run is recent, and say so in the outcome. The age is
// measured from the ORIGINAL fetch, so carry-overs cannot chain past the window.
function carryOver(outcomes: SourceOutcome[], deals: Deal[], latest: CollectOptions['latest'], now: Date, window: number): void {
  if (!latest) return
  for (const o of outcomes) {
    if (o.ok || o.count > 0) continue
    const origin = latest.sources.find(s => s.name === o.name)?.reusedFrom || latest.generatedAt
    const age = now.getTime() - Date.parse(origin)
    if (!(age >= 0 && age <= window)) continue
    const kept = latest.deals.filter(d => d.source === o.name)
    if (!kept.length) continue
    deals.push(...kept.map(d => ({ ...d, errorSignals: [...d.errorSignals], reasons: [...d.reasons] })))
    o.ok = true; o.count = kept.length; o.reusedFrom = origin
    o.errorEs = `Ofertas reutilizadas de la actualización de las ${clock(origin)}: la fuente no respondió esta vez.`
  }
}
function failure(source: Source, e: unknown, timedOut: boolean): string {
  if (timedOut) return 'Se agotó el tiempo disponible para esta fuente.'
  if (source.apiKey) return 'No se pudo consultar la API protegida.'
  if (source.disabled) return 'Fuente desactivada; pendiente de revisión.'
  const message = e instanceof Error ? e.message : ''
  if (/Blocked by robots/.test(message)) return 'La fuente no permite la consulta automática.'
  if (/robots.txt/.test(message)) return 'No se pudo comprobar el permiso de consulta.'
  if (/Redirect refused/.test(message)) return 'La fuente redirige a otra dirección; pendiente de revisión.'
  if (/schema|XML|JSON/i.test(message)) return 'La fuente devolvió datos que no se pudieron interpretar.'
  return 'No se pudieron obtener las ofertas de esta fuente.'
}
// English diagnostic for operators (published in `error`, printed by the CLI).
// Keyed sources never expose their message: a provider may echo the credential.
function diagnostic(source: Source, e: unknown, timedOut: boolean): string {
  if (timedOut) return 'Source deadline exceeded'
  if (source.apiKey) return 'Protected API failure'
  const message = e instanceof Error ? e.message : 'Unknown source failure'
  return message.replace(/\s+/g, ' ').slice(0, 200)
}
export async function collect(sources: Source[], read: (source: Source, context?: RequestContext) => Promise<string>, now: Date, previous: Deal[] = [], options: CollectOptions = {}): Promise<DealsFile> {
  const run = new AbortController()
  const runTimer = setTimeout(() => run.abort(), options.runTimeout ?? 240000)
  const runSignal = options.signal ? AbortSignal.any([run.signal, options.signal]) : run.signal
  try {
    const settled = await Promise.allSettled(sources.map(async source => {
      const start = Date.now()
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), options.sourceTimeout ?? 45000)
      const signal = AbortSignal.any([runSignal, controller.signal])
      const found: Deal[] = []
      let requests = 0, error: string | undefined, errorEs: string | undefined
      try {
        for (const page of source.pages || [{ url: source.url }]) {
          signal.throwIfAborted()
          const current = { ...source, ...page, pages: undefined }
          let counted = false
          const context = { signal, onRequest: () => { requests++; counted = true } }
          try {
            const raw = await bounded(read(current, context), signal)
            signal.throwIfAborted()
            const offers = normalizeSource(current, raw, now, previous)
            // Reject a credential-bearing page as a unit, even if an API echoes it.
            if (source.apiKey && JSON.stringify(offers).includes(source.apiKey)) throw new Error('Protected API response')
            found.push(...offers)
          } finally { if (!counted && !(read as typeof read & { tracksRequests?: boolean }).tracksRequests) requests++ }
        }
      } catch (e) { errorEs = failure(source, e, signal.aborted); error = diagnostic(source, e, signal.aborted) }
      finally { clearTimeout(timer) }
      const outcome: SourceOutcome = { name: source.name, ok: !error, count: found.length, requests, ms: Date.now() - start, direct: !!source.direct, ...(error ? { error, errorEs } : {}) }
      return { deals: found, outcome }
    }))
    const deals: Deal[] = [], outcomes: SourceOutcome[] = []
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled') { deals.push(...r.value.deals); outcomes.push(r.value.outcome) }
      else outcomes.push({ name: sources[i]!.name, ok: false, count: 0, requests: 0, ms: 0, direct: !!sources[i]!.direct, error: 'Source task rejected', errorEs: 'No se pudo consultar la fuente.' })
    })
    const removed = missingCarryovers(options.latest, outcomes, deals)
    const fresh = deals.filter(d => !expiredOffer(d, now))
    const ledger = options.ledger || emptyLedger(now)
    const merged = mergeLedger(ledger, fresh, now)
    options.onLedger?.(merged)
    carryOver(outcomes, deals, options.latest, now, options.reuseWindow ?? 14 * 3600000)
    const active = deals.filter(d => !expiredOffer(d, now))
    const old = new Map(previous.map(d => [d.id, d]))
    const seenIn = new Map<string, Set<string>>()
    for (const d of active) {
      d.productKey = productKey(d)
      const key = d.productKey + ':' + d.currency
      if (!seenIn.has(key)) seenIn.set(key, new Set())
      seenIn.get(key)!.add(d.source)
    }
    for (const d of active) {
      d.category = categorize(d.title, d.category, d.store)
      d.productKey = productKey(d)
      d.brand = brandOf(d.title)
      d.direct = isDirect(d)
      d.seenIn = [...seenIn.get(d.productKey + ':' + d.currency)!]
      d.reference = resolveReference(d, active, ledger, options.curated || [], now)
      d.referenceDiscountPct = d.reference ? Math.max(0, Math.round((1-d.price/d.reference.price)*10000)/100) : null
      const history = options.ledger ? ledgerHistory(d, ledger, now) : old.get(d.id)?.history
      delete d.history
      if (history) d.history = history
      Object.assign(d, scoreDeal(d, now, history))
    }
    // Preserve competing consumer offers until the gate can compare evidence.
    // Repeated pages of one feed should only occupy one classifier slot per id.
    const distinct = new Map<string, Deal>()
    for (const d of active) {
      const key = d.source + ':' + d.currency + ':' + d.id
      if (!distinct.has(key) || distinct.get(key)!.score < d.score) distinct.set(key, d)
    }
    const unique = [...distinct.values()]
    const inputs = [...dedupe(unique.filter(isGame)), ...unique.filter(d => !isGame(d))]
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    const classified = await classify(inputs, options.env || {}, now, options.cache, options.fetcher, runSignal)
    options.onCache?.(classified.cache)
    const all = await verifyCandidates(classified.deals.map(d => ({ ...d, ...scoreDeal(d, now) })), read, now, runSignal)
    options.onCollected?.(fresh)
    const { kept, gate } = applyGate(all, now)
    // Include eliminations before the gate in both sides of its accounting.
    for (const [reason, count] of [
      ['expired-offer', deals.length - active.length],
      ['source-removed', removed.length],
      ['product-duplicate', active.length - inputs.length],
      ['price-unavailable', inputs.length - all.length],
    ] as const) if (count) {
      gate.considered += count
      gate.rejected += count
      gate.byReason[reason] = (gate.byReason[reason] || 0) + count
    }
    const today = now.toISOString().slice(0, 10)
    for (const d of kept) {
      // Rebuild even on carry-over. Only the fresh collection entered today's ledger.
      delete d.tags
      delete d.cleanTitle
      const tags = tagsOf(d)
      if (tags.length) d.tags = tags
      const title = cleanTitle(d.title)
      if (title !== d.title) d.cleanTitle = title
      delete d.series
      delete d.topics
      const key = d.productKey!, entry = merged.products[key]
      const rows = entry?.currency === d.currency && (!key.startsWith('shopify:') || entry.title === d.title) ? entry.series : []
      if (rows.length >= 2) d.series = rows.slice(-30).map(({ d, p }) => ({ d, p }))
      const topics = topicsOf(d, rows.filter(row => row.d < today))
      if (topics.length) d.topics = topics
    }
    const ordered = balanceRanking(kept, now)
    const games = ordered.filter(isGame).slice(0, GAMES_CAP)
    const ranked = [...ordered.filter(d => !isGame(d)).slice(0, PUBLICATION_CAP - games.length), ...games]
    const capped = kept.length - ranked.length
    gate.rejected += capped
    if (capped) gate.byReason['publication-cap'] = capped
    gate.published = ranked.length
    const file: DealsFile = { version: 3, gate, date: now.toISOString().slice(0, 10), generatedAt: now.toISOString(), count: ranked.length, sources: outcomes, deals: ranked, ...(classified.classifier ? { classifier: classified.classifier } : {}) }
    retainCollected(file, kept)
    return file
  } finally { clearTimeout(runTimer) }
}

// v5 (2026-11-15): the list holds 400 again; games (hidden on the home page by default) keep at most 60 places.
export const PUBLICATION_CAP = 400
export const GAMES_CAP = 60
// Candidates first; direct merchant links before intermediaries; games always last.
export const ERROR_CANDIDATE = 40
export function balanceRanking(ranked: Deal[], now = new Date()): Deal[] {
  const value = new Map(ranked.map(d => [d.id, rankValue(d, now)]))
  const candidate = (d: Deal) => !isGame(d) && d.errorScore >= ERROR_CANDIDATE
  const lead = ranked.filter(candidate).sort((a, b) => b.errorScore - a.errorScore || value.get(b.id)! - value.get(a.id)! || a.id.localeCompare(b.id))
  const byValue = (a: Deal, b: Deal) => Number(!!b.direct) - Number(!!a.direct) || value.get(b.id)! - value.get(a.id)! || b.score - a.score || a.id.localeCompare(b.id)
  const rest = ranked.filter(d => !candidate(d) && !isGame(d)).sort(byValue)
  const games = ranked.filter(isGame).sort(byValue)
  // Keep shallow observed cuts out of the lead even after direct-link and variety boosts.
  return [...lead, ...diversify(rest.filter(d => !shallowLedgerCut(d))), ...rest.filter(shallowLedgerCut), ...games]
}
