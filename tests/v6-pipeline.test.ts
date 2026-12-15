import { describe, expect, it } from 'vitest'
import { decodeLedger, dropImpossibleHighs, emptyLedger, encodeLedger, pruneLedger } from '../lib/ledger'
import { recoverLedger } from '../scripts/ledger-backfill'
import { parsePrices } from '../lib/prices'
import { TOPICS, topicsOf } from '../lib/topics'
import { topicPages, topicPaths } from '../lib/landing'
import { buildPayload } from '../scripts/indexnow'
import { balanceRanking, collect, rss } from '../scripts/pipeline'
import { sitemap, weekRss } from '../scripts/outputs'
import { buildWeek } from '../lib/digest'
import { scoreDeal } from '../lib/rank'
import { rankValue, evidenceOf, rejection } from '../lib/interest'
import { configuredSources } from '../scripts/sources'
import { deal } from './helpers'

const now = new Date('2026-12-15T12:00:00Z')
const day = (ago: number) => new Date(now.getTime() - ago * 86400000).toISOString().slice(0, 10)
const row = (ago: number, p = 100, s = 'Shop') => ({ d: day(ago), p, s })
const entry = (...ages: number[]) => ({ title: 'Café', currency: 'USD', firstSeen: day(ages[0]), series: ages.map(a => row(a)) })
const ledger = emptyLedger(now)

describe('ledger recovery and storage', () => {
  it('reads v1 and compresses only consecutive observations with the same price and source', () => {
    const item = { ...entry(7), series: [row(7), row(6), row(4), row(3, 100, 'B'), row(2, 0, 'B')] }
    const source = { ...ledger, products: { a: item } }
    const encoded = encodeLedger(source)
    expect(decodeLedger(JSON.stringify(source))).toEqual(source)
    expect(decodeLedger(encoded)).toEqual(source)
    expect(JSON.parse(encoded).products.a.slice(3).map((run: number[]) => run[1])).toEqual([2, 1, 1, 1])
    expect(encoded.endsWith('\r\n')).toBe(true)
    expect(() => decodeLedger(encoded.replace(',2,100,', ',121,100,'))).toThrow()
  })

  it('removes stale singletons first, then least recently seen products, retaining complete active series', () => {
    const active = entry(55, 20, 10, 0), older = entry(60, 59), recent = entry(29), stale = entry(30)
    const source = { ...ledger, products: { active, older, recent, stale } }
    for (const products of [{ active, older, recent }, { active, recent }, { active }]) {
      const cap = Buffer.byteLength(encodeLedger({ ...ledger, products }))
      expect(pruneLedger(source, now, cap).products).toEqual(products)
    }
    expect(active.series).toHaveLength(4)
  })

  it('unions by day with the cheaper source, rejecting other currencies and Shopify configurations', () => {
    const a = { ...ledger, products: { a: entry(2, 1), 'shopify:x': entry(0) } }
    const b = { ...ledger, products: {
      a: { ...entry(3), title: 'Other', series: [row(3), row(2, 10, 'B'), row(1, 120)] },
      'shopify:x': { ...entry(3), title: 'Different' }, lost: entry(4),
    } }
    const c = { ...ledger, products: { a: { ...entry(4), currency: 'EUR' } } }
    expect(recoverLedger([a, b, c]).products).toEqual({
      a: { ...entry(3), series: [row(3), row(2, 10, 'B'), row(1)] }, 'shopify:x': entry(0), lost: entry(4),
    })
  })
})

describe('reader topics and ranking', () => {
  const prior = [row(8, 105), row(4), row(1)]
  const reference = { kind: 'source-previous' as const, price: 40, note: 'Anterior' }
  it('applies the ordered rules at their exact boundaries', () => {
    const d = deal({ errorScore: 40, sourceText: 'Open-box', reference, referenceDiscountPct: 50 })
    expect(topicsOf(d, prior)).toEqual(['errores', 'liquidacion', 'minimos', 'mitad', 'menos-de-25'])
    expect(topicsOf(deal({ price: 0, category: 'videojuegos' }), [])).toEqual(['gratis'])
    expect(topicsOf(deal({ errorScore: 39, price: 25, reference: { ...reference, kind: 'list' }, referenceDiscountPct: 75 }), prior.slice(1))).toEqual([])
    expect(topicsOf(deal({ currency: 'EUR', reference, referenceDiscountPct: 49 }), [row(3, 104.99), row(2), row(1)])).toEqual([])
    expect(topicsOf(deal({ price: 100 }), prior)).toEqual(['minimos'])
    expect(topicsOf(deal({ price: 101 }), prior)).toEqual([])
    for (const title of ['Clearance', 'open box', 'Closeout', 'Last chance', 'Final sale']) expect(topicsOf(deal({ title }), [])).toContain('liquidacion')
    expect(TOPICS.map(t => t.slug)).toEqual(TOPICS.map(t => t.id))
    expect(TOPICS.map(t => t.enSlug)).toEqual(['price-errors', 'clearance', 'recorded-lows', 'half-off', 'under-25', 'free'])
  })

  it('only publishes active topic routes and keeps saved lists private', () => {
    const deals = [deal({ topics: ['mitad', 'gratis'] }), deal({ topics: ['mitad'] })]
    expect(topicPages(deals).map(t => t.count)).toEqual([2, 1])
    expect(topicPages([])).toEqual([])
    const map = sitemap(now.toISOString(), deals), payload = buildPayload(deals)
    for (const path of [...topicPages(deals).flatMap(t => Object.values(topicPaths(t))), '/en/price-errors', '/en/archive', '/en/stores', '/tiendas']) {
      expect(map).toContain(`<loc>https://barato.si${path}/</loc>`)
      expect(payload.urlList).toContain(`https://barato.si${path}/`)
    }
    expect(map + JSON.stringify(payload)).not.toMatch(/guardadas|\/saved|\/en\/errores|\/en\/archivo|topic\/clearance/)
  })

  it.each([0, 5])('cannot boost a %i percent observed cut with a steep list discount', pct => {
    const flat = deal({ id: 'flat', title: 'Dreame Z1 pool cleaner', interest: 100, direct: true, price: 299 * (1 - pct / 100),
      discountPct: 90, reference: { price: 299, kind: 'ledger', note: 'Mediana' }, referenceDiscountPct: pct })
    const find = deal({ id: 'find', direct: false, interest: 45, reference, referenceDiscountPct: 50 })
    expect(evidenceOf(flat)).toBeLessThanOrEqual(7.5)
    expect(rankValue(flat, now)).toBeLessThan(rankValue(find, now))
    expect(balanceRanking([flat, find], now)).toEqual([find, flat])
    expect(rejection({ ...flat, sourceUrl: flat.url })).toBe('catalog-price')
  })

  it('includes the daily low for today and never counts it as a prior observation', async () => {
    const source = { name: 'Publisher', kind: 'rss' as const, url: 'https://feed.test/rss' }
    const xml = '<rss><channel><item><title>Lenovo laptop $99 (was $1199)</title><link>https://shop.test/item</link></item></channel></rss>'
    const first = await collect([source], async () => xml, now)
    const key = first.deals[0].productKey!
    expect(first.deals[0].series).toBeUndefined()
    const history = { ...ledger, products: { [key]: { ...entry(7), series: [row(7), row(3, 120), row(0, 95)] } } }
    const next = await collect([source], async () => xml, now, [], { ledger: history })
    expect(next.deals[0].series).toEqual([{ d: day(7), p: 100 }, { d: day(3), p: 120 }, { d: day(0), p: 95 }])
    expect(next.deals[0].topics).not.toContain('minimos')
    expect(next.deals[0].history?.days).toBe(2)
  })

  it('publishes only the last 30 real daily lows, rebuilding stale fields even on carry-over', async () => {
    const source = { name: 'Techbargains', kind: 'rss' as const, url: 'https://feed.test/' }
    const carried = deal({ source: source.name, title: 'Lenovo laptop', price: 99, publishedAt: now.toISOString(), series: [{ d: day(0), p: 1 }], topics: ['gratis'] })
    const latest = { deals: [carried], sources: [], generatedAt: now.toISOString() }
    const read = async () => { throw new Error('offline') }
    const ages = Array.from({ length: 31 }, (_, i) => 31 - i)
    const input = { ...ledger, products: { 'url:a': entry(...ages) } }
    const file = await collect([source], read, now, [], { latest, ledger: input })
    expect(file.deals[0].series).toEqual(ages.slice(1).map(a => ({ d: day(a), p: 100 })))
    expect(file.deals[0].topics).toBeUndefined()
    expect((await collect([source], read, now, [], { latest, ledger })).deals[0].series).toBeUndefined()
  })
})

it('emits aligned English evidence in both RSS lists and the week, leaving old fields absent', () => {
  const d = deal({ title: 'Lenovo laptop', price: 99, listPrice: 1199, ai: { product: 'Laptop', category: 'informatica',
    confidence: .9, verdict: 'error', note: 'En español', noteEn: 'In English', model: 'fixture' } })
  const scored = { ...d, ...scoreDeal(d, now) }
  expect(scored.errorSignalsEn).toHaveLength(scored.errorSignals.length)
  expect(scored.errorSignalsEn![scored.errorSignals.indexOf('En español')]).toBe('In English')
  const file = { date: day(0), generatedAt: now.toISOString(), count: 1, sources: [], deals: [scored] }
  const week = buildWeek({ archives: [file], now, ledger })
  expect(week.errors[0].signalsEn).toEqual(scored.errorSignalsEn!.slice(0, 3))
  for (const xml of [rss(file, false, 'en'), rss(file, true, 'en'), weekRss(week, 'en')]) {
    expect(xml).toContain('<language>en</language>')
    expect(xml).toContain('In English')
    expect(xml).not.toContain('En español')
  }
  const old = { ...scored, errorSignalsEn: undefined, ai: { ...d.ai!, noteEn: undefined } }
  const past = buildWeek({ archives: [{ date: day(1), deals: [old] }], now, ledger })
  expect(past.errors[0]).not.toHaveProperty('signalsEn')
  expect(past.errors[0]).not.toHaveProperty('noteEn')
  expect(weekRss(past, 'en')).not.toContain('En español')
})

it('adds only the six confirmed store feeds to the DealNews queue', () => {
  const pages = configuredSources({}).find(s => s.name === 'DealNews')!.pages!
  expect(pages).toHaveLength(21)
  expect(pages.slice(-6).map(p => new URL(p.url).pathname.split('/')[2])).toEqual(['Target', 'Home-Depot', 'Lowes', 'Costco', 'Best-Buy', 'Kohls'])
})

describe('misread feed prices', () => {
  it('refuses two prices glued together and keeps ordinary ones', () => {
    expect(parsePrices('Office Professional 2021 $23.9829.97').price).toBeNull()
    expect(parsePrices('Office Professional 2021 $23.98').price).toBe(23.98)
    expect(parsePrices('Laptop $1,299.99 (was $1,999.00).')).toMatchObject({ price: 1299.99, listPrice: 1999 })
    expect(parsePrices('Desk for $200. Free shipping').price).toBe(200)
  })
  it('drops impossible highs from a series and never a low', () => {
    const p = (...v: number[]) => v.map(p => ({ p }))
    expect(dropImpossibleHighs(p(29.97, 29.97, 23982, 23982, 23.98, 23.98, 23.98))).toEqual(p(29.97, 29.97, 23.98, 23.98, 23.98))
    expect(dropImpossibleHighs(p(1000, 1000, 1000, 1000, 1))).toHaveLength(5)
  })
})
