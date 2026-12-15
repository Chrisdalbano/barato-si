import type { Deal, DealsFile, ErrorsFile, GateReport, SourceOutcome } from '~~/lib/types'

/**
 * What the UI actually renders. Syndicated XML/HTML, raw source text and
 * internal timestamps stay in the API, never in the page payload. Every v2 and
 * v3 field is normalized here with a default, so v1 and v2 archives render the
 * same way: this is the one place a missing field is decided.
 */
export interface DealView extends Omit<Deal, 'syndication' | 'sourceSignal' | 'sourceText' | 'foundAt' | 'ai' | 'productKey' | 'direct'> {
  /** Trimmed model note (only what the page shows). */
  ai?: { verdict: NonNullable<Deal['ai']>['verdict']; confidence: number; note: string; noteEn?: string }
  /** Linked straight to the merchant. v3 files say so; older ones: a storeUrl, or a first-party source (Steam, GOG, Epic). */
  direct: boolean
}
export interface DayView extends Omit<DealsFile, 'deals' | 'sources' | 'gate'> { sources: SourceOutcome[]; deals: DealView[]; gate?: GateReport }
export interface ErrorsView {
  date: string; generatedAt: string; deals: DealView[]
  /** Past candidates (last 30 days), newest first. Empty when the file has none. */
  recent: { date: string; deal: DealView }[]
  /** Today's closest offers below the threshold. Never errors; labelled as such. */
  nearest: DealView[]
}
export interface ArchiveIndex { latest: string; days: string[] }

/**
 * The evidence lines in the page's language. English pages never fall back to
 * Spanish: an archived row without English lines shows none.
 */
export function signalsOf(d: Pick<DealView, 'errorSignals' | 'errorSignalsEn'>, loc: 'es' | 'en'): string[] {
  return loc === 'en' ? d.errorSignalsEn ?? [] : d.errorSignals
}
export function aiNoteOf(d: Pick<DealView, 'ai'>, loc: 'es' | 'en'): string {
  return (loc === 'en' ? d.ai?.noteEn : d.ai?.note)?.trim() ?? ''
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)

export function toDealView(d: Deal, directSources: ReadonlySet<string> = new Set()): DealView {
  const storeUrl = str(d.storeUrl)
  const ai = d.ai && typeof d.ai.note === 'string'
    ? { verdict: d.ai.verdict, confidence: num(d.ai.confidence, 0), note: d.ai.note, ...(str(d.ai.noteEn) ? { noteEn: d.ai.noteEn } : {}) }
    : undefined
  const h = d.history
  const history = h && typeof h.firstSeen === 'string'
    ? { days: num(h.days, 0), minPrice: num(h.minPrice, NaN), maxPrice: num(h.maxPrice, NaN), firstSeen: h.firstSeen }
    : undefined
  const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && !!s.trim()) : [])
  const { reference, referenceDiscountPct } = normalizeReference(d)
  const interestSignals = texts(d.interestSignals)
  const seenIn = texts(d.seenIn)
  const signalsEn = texts(d.errorSignalsEn)
  const series = (Array.isArray(d.series) ? d.series : [])
    .filter(r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && typeof r.p === 'number' && Number.isFinite(r.p) && r.p >= 0)
    .map(r => ({ d: r.d, p: r.p }))
  const tags = texts(d.tags)
  const topics = texts(d.topics) as NonNullable<Deal['topics']>
  return {
    id: d.id, title: str(d.cleanTitle) ?? d.title, url: d.url, storeUrl, store: d.store, storeDomain: str(d.storeDomain),
    source: d.source, sourceUrl: d.sourceUrl,
    currency: d.currency, price: d.price, listPrice: d.listPrice ?? null, discountPct: d.discountPct ?? null,
    image: str(d.image) && /^https?:\/\//.test(d.image!) ? d.image : null,
    imageFallback: str(d.imageFallback) && /^https?:\/\//.test(d.imageFallback!) ? d.imageFallback : null,
    category: d.category ?? null, publishedAt: d.publishedAt, score: num(d.score, 0),
    errorScore: Math.max(0, Math.min(100, num(d.errorScore, 0))),
    errorSignals: texts(d.errorSignals),
    ...(signalsEn.length ? { errorSignalsEn: signalsEn } : {}),
    ...(series.length >= 2 ? { series } : {}),
    ...(topics.length ? { topics } : {}),
    ...(tags.length ? { tags } : {}),
    flag: d.flag, reasons: d.reasons ?? [],
    ...(history ? { history } : {}),
    ...(ai ? { ai } : {}),
    brand: str(d.brand),
    ...(reference ? { reference } : {}),
    referenceDiscountPct,
    ...(typeof d.interest === 'number' && Number.isFinite(d.interest) ? { interest: Math.max(0, Math.min(100, d.interest)) } : {}),
    ...(interestSignals.length ? { interestSignals } : {}),
    ...(seenIn.length ? { seenIn } : {}),
    ...(d.staffPick ? { staffPick: true } : {}),
    direct: typeof d.direct === 'boolean' ? d.direct : !!storeUrl || directSources.has(d.source.toLocaleLowerCase('en')),
  }
}

/** First-party sources (direct: true) by lowercase name. */
function directOf(sources: SourceOutcome[] | undefined): Set<string> {
  return new Set((sources ?? []).filter(s => s?.direct).map(s => s.name.toLocaleLowerCase('en')))
}

export function toView(file: DealsFile): DayView {
  const sources = file.sources ?? []
  const direct = directOf(sources)
  const gate = normalizeGate(file.gate)
  return {
    date: file.date,
    generatedAt: file.generatedAt,
    count: file.count,
    sources,
    ...(file.classifier ? { classifier: file.classifier } : {}),
    ...(file.version ? { version: file.version } : {}),
    ...(gate ? { gate } : {}),
    deals: (file.deals ?? []).map(d => toDealView(d, direct)),
  }
}

/** Price-error candidates from a day file, for when errors.json is not there (yet). */
export function errorsFromDay(day: DayView, min = 40): ErrorsView {
  return {
    date: day.date,
    generatedAt: day.generatedAt,
    deals: byEvidence(day.deals.filter(d => d.errorScore >= min)),
    recent: [],
    nearest: [],
  }
}

const isDeal = (d: unknown): d is Deal => !!d && typeof (d as Deal).id === 'string' && typeof (d as Deal).title === 'string' && typeof (d as Deal).price === 'number'
function toErrorsView(file: ErrorsFile, direct: Set<string>): ErrorsView {
  const recent = (Array.isArray(file.recent) ? file.recent : [])
    .filter(r => r && typeof r.date === 'string' && isDeal(r.deal))
    .map(r => ({ date: r.date, deal: toDealView(r.deal, direct) }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.deal.errorScore - a.deal.errorScore)
  const nearest = (Array.isArray(file.nearest) ? file.nearest : []).filter(isDeal).map(d => toDealView(d, direct)).slice(0, 5)
  return {
    date: file.date,
    generatedAt: file.generatedAt,
    deals: byEvidence((file.deals ?? []).map(d => toDealView(d, direct))),
    recent,
    nearest,
  }
}

/**
 * Today's file. During `nuxt generate` the JSON written by the pipeline is
 * bundled into the server build, so the prerendered HTML carries real deals.
 * After hydration the browser asks /api/deals.json for anything newer.
 */
export async function useToday() {
  // Lifecycle hooks must be registered before the first await: after it the
  // component instance is no longer current and onMounted would be dropped.
  const fresh = shallowRef<DayView | null>(null)
  onMounted(async () => {
    try {
      const file = await $fetch<DealsFile>('/api/deals.json', { cache: 'no-cache' })
      if (file?.generatedAt) fresh.value = toView(file)
    } catch {
      // Keep the prerendered copy; it is the same file as of the last build.
    }
  })

  const { data } = await useAsyncData('today', async () => {
    if (import.meta.server) {
      const mod = await import('../../public/api/deals.json')
      return toView(mod.default as unknown as DealsFile)
    }
    return toView(await $fetch<DealsFile>('/api/deals.json'))
  })

  watch(fresh, (f) => {
    if (f && f.generatedAt !== data.value?.generatedAt) data.value = f
  })

  return data
}

export async function useArchiveIndex() {
  const fresh = shallowRef<ArchiveIndex | null>(null)
  onMounted(async () => {
    try { fresh.value = await $fetch<ArchiveIndex>('/api/index.json', { cache: 'no-cache' }) } catch { /* keep build copy */ }
  })
  const { data } = await useAsyncData('archive-index', async () => {
    if (import.meta.server) {
      const mod = await import('../../public/api/index.json')
      return mod.default as ArchiveIndex
    }
    return await $fetch<ArchiveIndex>('/api/index.json')
  })
  watch(fresh, (f) => { if (f) data.value = f })
  return data
}

export const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

export async function fetchDay(date: string): Promise<DayView> {
  if (!isDay(date)) throw new Error('Fecha no válida')
  return toView(await $fetch<DealsFile>(`/api/deals/${date}.json`))
}

/**
 * The price-error file. errors.json is written by the pipeline from v2 on; when
 * it is missing (older pipeline, or a build that ran first) the page falls back
 * to today's deals.json filtered to errorScore >= 40. During `nuxt generate`
 * the file is pulled in with import.meta.glob, which resolves to nothing rather
 * than failing the build when the file does not exist.
 */
export async function useErrors() {
  const fresh = shallowRef<ErrorsView | null>(null)
  onMounted(async () => {
    try { fresh.value = await fetchErrors({ cache: 'no-cache' }) } catch { /* keep the build copy */ }
  })

  const { data } = await useAsyncData('errors', async () => {
    if (import.meta.server) {
      const today = toView((await import('../../public/api/deals.json')).default as unknown as DealsFile)
      try {
        const files = import.meta.glob<ErrorsFile>('../../public/api/errors.json', { import: 'default' })
        const load = Object.values(files)[0]
        if (load) {
          const file = await load()
          if (Array.isArray(file?.deals)) return toErrorsView(file, directOf(today.sources))
        }
      } catch { /* fall through to the day file */ }
      return errorsFromDay(today)
    }
    return await fetchErrors()
  })

  watch(fresh, (f) => {
    if (f && (f.generatedAt !== data.value?.generatedAt || f.deals.length !== data.value?.deals.length || f.recent.length !== data.value?.recent.length)) data.value = f
  })
  return data
}

async function fetchErrors(opts: { cache?: RequestCache } = {}): Promise<ErrorsView> {
  // The day file is needed either way: for the direct-source list, and as the fallback.
  const day = toView(await $fetch<DealsFile>('/api/deals.json', opts))
  try {
    const file = await $fetch<ErrorsFile>('/api/errors.json', opts)
    if (Array.isArray(file?.deals)) return toErrorsView(file, directOf(day.sources))
  } catch { /* not published yet */ }
  return errorsFromDay(day)
}
