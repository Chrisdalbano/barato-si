// Search: matching, autocomplete and plain-language queries ("laptop under 800", "apple 30% off").
// Pure and local: it reads today's deals and the tag vocabulary, nothing leaves the browser.
import { TAGS } from '../../lib/tags'
import type { Tag } from '../../lib/tags'
import type { DealView } from '../composables/useDeals'
import { categoryLabel } from './deal'
import type { Locale } from './locale'

/** Lowercase, no accents. */
export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')
const words = (s: string): string[] => fold(s).split(/[^\p{L}\p{N}.]+/u).map(w => w.replace(/^\.+|\.+$/g, '')).filter(Boolean)
const tagNames = (t: Tag): string[] => [t.en, t.es, ...((t as Tag & { alt?: string[] }).alt ?? [])]
const tagMap = new Map(TAGS.map(t => [t.id, t]))
export const tagLabel = (id: string, loc: Locale = 'es'): string => tagMap.get(id)?.[loc] ?? id.replace(/-/g, ' ')

const hays = new WeakMap<DealView, { text: string; words: string[] }>()
function hay(d: DealView) {
  let h = hays.get(d)
  if (!h) {
    const text = fold([d.title, d.brand ?? '', d.store, d.category ? `${categoryLabel(d.category)} ${categoryLabel(d.category, 'en')}` : '',
      ...(d.tags ?? []).flatMap((id) => { const t = tagMap.get(id); return t ? tagNames(t) : [] })].join(' '))
    h = { text, words: [...new Set(words(text))] }
    hays.set(d, h)
  }
  return h
}

/** Edit distance with swapped neighbours, given up above `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2]! + 1)
      row.push(v)
    }
    if (Math.min(...row) > max) return max + 1
    before = prev
    prev = row
  }
  return prev[b.length]!
}
/** A typo, not another word: one slip from 4 letters, two from 8. Numbers never match loosely. */
export function near(typed: string, word: string): boolean {
  if (typed.length < 4 || /\d/.test(typed) || typed[0] !== word[0]) return false
  const max = typed.length >= 8 ? 2 : 1
  return distance(typed, word, max) <= max || (word.length > typed.length && distance(typed, word.slice(0, typed.length), max) <= max)
}

/** Every word must appear. Only when nothing matches exactly are typos allowed. */
export function matchText(list: readonly DealView[], text: string): DealView[] {
  const tokens = words(text)
  if (!tokens.length) return [...list]
  const exact = list.filter((d) => { const h = hay(d); return tokens.every(w => h.text.includes(w)) })
  if (exact.length) return exact
  return list.filter((d) => { const h = hay(d); return tokens.every(w => h.text.includes(w) || h.words.some(x => near(w, x))) })
}

export type FacetKey = 'etiqueta' | 'cat' | 'marca' | 'tienda'
export interface Term { key: FacetKey; value: string; label: string; names: string[]; count: number }

/** What can be picked today, from the rows the page shows first, then from the rest. */
export function vocabulary(visible: readonly DealView[], all: readonly DealView[], loc: Locale): Term[] {
  const count = (list: readonly DealView[]) => {
    const m = new Map<string, number>()
    const add = (key: FacetKey, v: string | null | undefined) => { if (v) m.set(`${key}|${v}`, (m.get(`${key}|${v}`) ?? 0) + 1) }
    for (const d of list) { for (const t of d.tags ?? []) add('etiqueta', t); add('cat', d.category); add('marca', d.brand); add('tienda', d.store) }
    return m
  }
  const seen = count(visible)
  for (const [k, n] of count(all)) if (!seen.has(k)) seen.set(k, n)
  return [...seen].map(([id, n]) => {
    const at = id.indexOf('|')
    const key = id.slice(0, at) as FacetKey
    const value = id.slice(at + 1)
    const tag = key === 'etiqueta' ? tagMap.get(value) : undefined
    const label = key === 'etiqueta' ? tagLabel(value, loc) : key === 'cat' ? categoryLabel(value, loc) : value
    const names = tag ? tagNames(tag) : key === 'cat' ? [categoryLabel(value), categoryLabel(value, 'en')] : [value]
    return { key, value, label, names: names.map(n2 => words(n2).join(' ')), count: n }
  }).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export type SearchPatch = Record<string, string | string[] | null>
/** Keys a new search replaces. Sort, view and the two scope switches stay as the reader left them. */
const SEARCH_KEYS = ['q', 'cat', 'marca', 'tienda', 'etiqueta', 'tema', 'desde', 'max', 'min']
export const clearedSearch = (): SearchPatch => Object.fromEntries(SEARCH_KEYS.map(k => [k, null]))

const UNIT = String.raw`(?!\s*(?:%|"|''|inch|in\b|pulg|gb|tb|hz|qt|oz|lb|mah|w\b|mm|cm|ft|piec|pack|count|[\d.,]))`
const NUM = String.raw`\$?\s*(\d[\d,]*(?:\.\d+)?k?)\b\s*(?:usd|dollars?|dolares|bucks|\$)?` + UNIT
const toNumber = (s: string): number => Number(s.replace(/[,k]/g, '')) * (s.endsWith('k') ? 1000 : 1)
const TOPIC_WORDS: [RegExp, string][] = [
  [/\b(?:half[\s-]+off|half[\s-]+price|(?:a\s+)?mitad de precio)\b/, 'mitad'],
  [/\b(?:clearance|open[\s-]+box|liquidacion(?:es)?)\b/, 'liquidacion'],
  [/\b(?:(?:all[\s-]+time|record(?:ed)?)\s+lows?|lowest(?: price)?|minimos? (?:historicos?|registrados?)|precio mas bajo)\b/, 'minimos'],
  [/^\s*(?:free|gratis)\b(?!\s+ship)/, 'gratis'],
]
const STOP = new Set('a an the for with in at on of and or from to deals deal sale cheap best de la el los las un una para con en y o por del oferta ofertas barato barata baratos baratas mejor mejores off'.split(' '))
const singular = (s: string) => s.replace(/(?<=\w{3})(?:es|s)$/, '')
const PRIORITY: Record<FacetKey, number> = { marca: 0, etiqueta: 1, tienda: 2, cat: 3 }

/**
 * Reads a sentence into filters. Anything it does not understand stays as search words,
 * so a query is never silently dropped.
 */
export function understand(text: string, terms: readonly Term[], topics: readonly string[]): { patch: SearchPatch; structured: boolean } {
  const patch = clearedSearch()
  let s = ` ${fold(text)} `
  let structured = false
  const take = (re: RegExp, fn: (m: RegExpExecArray) => boolean | void) => {
    const m = re.exec(s)
    if (m && fn(m) !== false) { s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`; structured = true }
  }
  take(new RegExp(String.raw`\b(?:between|entre)\s+${NUM}\s+(?:and|y)\s+${NUM}`), (m) => { patch.desde = String(toNumber(m[1]!)); patch.max = String(toNumber(m[2]!)) })
  take(/\$(\d[\d,]*)\s*(?:-|to|a)\s*\$?(\d[\d,]*)\b/, (m) => { patch.desde = String(toNumber(m[1]!)); patch.max = String(toNumber(m[2]!)) })
  take(/(?:\b(?:at least|over|more than|mas de|al menos)\s+)?\b(\d{1,2})\s*%(?:\s*(?:off|or more|o mas|de descuento|discount|de rebaja|menos)\b)?/, (m) => { patch.min = m[1]! })
  take(new RegExp(String.raw`(?:\b(?:under|below|less than|cheaper than|up to|max|menos de|por debajo de|hasta|bajo)|<)\s*${NUM}`), (m) => { patch.max = String(toNumber(m[1]!)) })
  take(new RegExp(String.raw`(?:\b(?:over|above|more than|at least|mas de|desde)|>)\s*${NUM}`), (m) => { patch.desde = String(toNumber(m[1]!)) })
  for (const [re, id] of TOPIC_WORDS) if (!patch.tema) take(re, () => { if (!topics.includes(id)) return false; patch.tema = id })

  const tokens = words(s)
  const rest: string[] = []
  const ranked = [...terms].sort((a, b) => PRIORITY[a.key] - PRIORITY[b.key] || b.count - a.count)
  const find = (gram: string): Term | undefined => ranked.find(t => t.names.includes(gram))
    ?? ranked.find(t => t.names.some(n => singular(n) === singular(gram)))
    ?? (gram.length >= 5 ? ranked.find(t => t.names.some(n => Math.abs(n.length - gram.length) <= 2 && near(gram, n))) : undefined)
  for (let i = 0; i < tokens.length;) {
    let hit: Term | undefined
    let size = Math.min(3, tokens.length - i)
    for (; size > 0; size--) { if ((hit = find(tokens.slice(i, i + size).join(' ')))) break }
    if (hit && !(hit.key === 'cat' && patch.cat)) {
      if (hit.key === 'cat') patch.cat = hit.value
      else patch[hit.key] = [...new Set([...(patch[hit.key] as string[] | null ?? []), hit.value])]
      structured = true
      i += size
    } else {
      rest.push(tokens[i]!)
      i++
    }
  }
  const left = rest.filter(w => !STOP.has(w))
  patch.q = (structured ? left.join(' ') : text.trim()) || null
  return { patch, structured }
}

/** Facets that complete what is typed, best match first. An empty box offers today's most common products. */
export function suggestTerms(text: string, terms: readonly Term[], limit = 6): Term[] {
  const typed = words(text).join(' ')
  if (!typed) return terms.filter(t => t.key === 'etiqueta').slice(0, limit)
  const score = (t: Term): number => Math.min(...t.names.map((n) => {
    if (n === typed) return 0
    if (n.startsWith(typed)) return 1
    if (typed.length >= 2 && n.split(' ').some(w => w.startsWith(typed))) return 2
    return near(typed, n) || n.split(' ').some(w => near(typed, w)) ? 4 : 9
  }))
  const seen = new Set<string>()
  return terms.map(t => ({ t, s: score(t) })).filter(x => x.s < 9)
    .sort((a, b) => a.s - b.s || PRIORITY[a.t.key] - PRIORITY[b.t.key] || b.t.count - a.t.count)
    // A brand that is also a store (Dreame) is offered once.
    .filter(({ t }) => { const k = fold(t.label); if (seen.has(k)) return false; seen.add(k); return true })
    .slice(0, limit).map(x => x.t)
}
