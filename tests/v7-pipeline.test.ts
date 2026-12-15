import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleanTitle, expiredOffer, missingCarryovers } from '../lib/cleanup'
import { applyGate, rejection, uniqueOffers } from '../lib/interest'
import { categorize } from '../lib/categorize'
import { normalizeSource } from '../lib/normalize'
import { TAGS, tagById, tagsOf } from '../lib/tags'
import { configuredSources } from '../scripts/sources'
import { collect } from '../scripts/pipeline'
import { deal } from './helpers'

const now = new Date('2026-12-15T20:23:35Z')
const sample = JSON.parse(readFileSync(new URL('./fixtures/v7-tags.json', import.meta.url), 'utf8')) as [string, string, string[]][]
const rss = { name: 'Techbargains', kind: 'rss' as const, url: 'https://techbargains.com/rss.xml' }
const item = (title: string, text = '', id = 'a') =>
  '<item><title>' + title + '</title><link>https://shop.test/' + id + '</link><description>' + text + '</description></item>'
const feed = (items: string) => '<rss><channel>' + items + '</channel></rss>'

it('keeps the proven DealNews feeds within the live request budget', () => {
  const pages = configuredSources({}).find(s => s.name === 'DealNews')!.pages!
  expect(pages).toHaveLength(20)
  expect(pages.map(p => p.url)).toEqual(expect.arrayContaining([
    'https://www.dealnews.com/c49/Computers/Laptops/?rss=1',
    'https://www.dealnews.com/c159/Electronics/TVs/?rss=1',
  ]))
  expect(pages.some(p => /Kohls|Macys|Dell/.test(p.url))).toBe(false)
})

describe('v7 tags', () => {
  it('keeps a bilingual, bounded vocabulary and checks precision on manually labeled real titles', () => {
    const ids = new Set(TAGS.map(t => t.id))
    expect(ids.size).toBe(TAGS.length)
    expect(ids.size).toBeGreaterThanOrEqual(80)
    expect(ids.size).toBeLessThanOrEqual(150)
    expect(TAGS.every(t => /^[a-z0-9-]+$/.test(t.id) && t.es && t.en && tagById(t.id) === t)).toBe(true)
    expect(new Set(sample.map(([, t]) => t)).size).toBeGreaterThanOrEqual(150)
    let correct = 0, predictions = 0, covered = 0
    for (const [category, title, expected] of sample) {
      const got = tagsOf({ category, title })
      expect(got.length).toBeLessThanOrEqual(4)
      expect([...expected, ...got].every(id => ids.has(id))).toBe(true)
      predictions += got.length
      correct += got.filter(id => expected.includes(id)).length
      if (got.length) covered++
    }
    expect(correct / predictions).toBeGreaterThanOrEqual(.95)
    expect(covered / sample.length).toBeGreaterThan(.70)
  })
  it.each([
    ['Gaming Laptop with 2TB SSD', 'informatica', ['gaming-laptop', 'laptop']],
    ['Laptop stand for MacBook Pro', 'informatica', ['laptop-stand']],
    ['Headphone ear pads', 'electronica', []],
    ['Replacement pads for Bose headphones', 'electronica', []],
    ['Case for iPhone 16 Pro', 'electronica', ['phone-case']],
    ['Samsung 2TB SSD', 'informatica', ['ssd']],
    ['Monitor arm mount', 'informatica', []],
    ['LG OLED TV', 'electronica', ['oled-tv', 'tv']],
    ['LEGO ice cream truck', 'juguetes', ['lego']],
    ['LEGO the videogame', 'videojuegos', []],
    ['Keyboardist', 'informatica', []],
    ['Robot vacuum filter kit', 'hogar', []],
    ['Portable power station', 'electronica', ['power-station']],
    ['Dreame Z1 robotic pool cleaner', 'jardin', ['pool-robot']],
  ] as const)('distinguishes %s', (title, category, expected) => {
    expect(tagsOf({ title, category })).toEqual(expected)
  })
})

describe('v7 display title', () => {
  it.each([
    ['ASUS ProArt Display PA32UCX-PK...ible with Laptop & Mac Monitor', 'ASUS ProArt Display PA32UCX-PK'],
    ['Dell Dell Laptop 16GB$23.9829.97', 'Dell Laptop 16GB'],
    ['HOT DEAL! SAMSUNG GAMING MONITOR $199!!!', 'Samsung Gaming Monitor'],
    ['Leica SL3-S Mirrorless Camera (Black) #10643', 'Leica SL3-S Mirrorless Camera (Black)'],
    ['Sony WH-1000XM5 $249 w/ coupon', 'Sony WH-1000XM5'],
    ['Ninja Air Fryer 10Qt — SKU: ABC-1234', 'Ninja Air Fryer 10Qt'],
    ['Apple iPhone 16 (Open Box) 128GB $499', 'Apple iPhone 16 (Open Box) 128GB'],
    ['2-Pack Headphones (Members Only) for $80 + free shipping', '2-Pack Headphones (Members Only)'],
    ['Oura Ring 4 Smart Ring - Ceramic Midnight - Size 11', 'Oura Ring 4 Smart Ring - Ceramic Midnight - Size 11'],
    ['Apple Watch 42mm $299 | 46mm $399', 'Apple Watch 42mm $299 | 46mm $399'],
    ['Sony Camera...ble with Lens, Refurbished, 64GB, 2-Pack', 'Sony Camera · Refurbished · 64GB · 2-Pack'],
    ['HP Laptop for $399 + free shipping w/ $500', 'HP Laptop + free shipping w/ $500'],
  ])('%s', (raw, expected) => expect(cleanTitle(raw)).toBe(expected))
})

describe('false negatives and price evidence', () => {
  it.each([
    ['LG FlushFit Top Control Built-In Dishwasher w/ Third Rack', 'cocina'],
    ['LG TurboWash 360 Stackable Front-Load Washer w/ Steam Cycle', 'hogar'],
    ['Klein Tools 1025 Multi-Purpose Wire Stripper', 'herramientas'],
    ['Klein Tools Voltage Tester Pen', 'herramientas'],
    ['Meta Adventurer Smart AI Glasses w/ $50 Amazon Gift Card for $194', 'electronica'],
    ['Redragon K689 Wired 108-Key Gasket RGB Mechanical Gaming Keyboard', 'informatica'],
    ['Dreame Z1 Pro Robotic Pool Cleaner - Free Gift Sunglasses', 'jardin'],
    ['Slyuexu 8-Mode Solar String Lights (2-Pack) $25', 'jardin'],
    ['Rubbermaid Brilliance Airtight Food Storage Container', 'cocina'],
    ['Vigrue M3 Socket Head Hex Cap Screw Bolts Assortment Kit', 'herramientas'],
    ['SNAP CIRCUITS Breakaway Hockey STEM Tabletop Game', 'juguetes'],
    ['Smart Robot Dog Toy w/ Retractable Leash', 'juguetes'],
    ['HONEY JOY Tricycle, 5-in-1', 'juguetes'],
    ['The First Berserker: Khazan - Play Station 5', 'videojuegos'],
    ['Apple Watch SE 3 GPS 40mm Smartwatch W/ Heart Rate Monitor', 'electronica'],
    ['Android 4K Streaming Box', 'electronica'],
    ['1,300W Smoothie Blender & Grinder', 'cocina'],
  ])('files %s correctly without waiving the price floor', (title, category) => {
    expect(categorize(title, null, 'Shop')).toBe(category)
    const d = deal({ title, category, direct: true, price: 50, discountPct: 50, interest: 65 })
    expect(rejection(d)).toBeUndefined()
    if (category !== 'videojuegos') expect(rejection({ ...d, price: 12 })).toBe('low-value')
  })
  it('distinguishes bundles from decorations and spare parts, keeping the ledger rule', () => {
    for (const title of ['Saturn 4 Ultra Christmas Bundle', 'Opus 2 + Espresso Accessories Kit', 'The Series 1 + Accessories Kit']) {
      const d = deal({ title, source: 'ELEGOO', direct: true, interest: 60, sourceUrl: deal().url, reference: { price: 20, kind: 'ledger', note: '' }, referenceDiscountPct: 0 })
      expect(rejection(d)).toBe('catalog-price')
    }
    expect(rejection(deal({ title: 'Christmas Bundle of ornaments' }))).toBe('seasonal-decor')
    expect(rejection(deal({ title: 'Samsung Gasket-Door' }))).toBe('replacement-part')
    expect(rejection(deal({ title: 'Adidas $100 Digital eGift Card $75' }))).toBe('gift-card')
  })
  it.each(['Leica SL3-S Mirrorless Camera', 'Sigma fp Mirrorless Full-Frame Digital Camera', 'RØDE Wireless GO (Gen 3)'])('recognizes %s on unedited drops', title => {
    expect(applyGate([deal({ title, price: 100, source: 'CamelCamelCamel', direct: true, category: 'electronica' })]).kept).toHaveLength(1)
  })
  it('keeps the actual price instead of the face value of a bonus', () => {
    const title = 'Meta Glasses Gen 3 Adventurer AI Glasses + $50 Amazon Gift Card $254'
    expect(normalizeSource(rss, feed(item(title)), now)[0]?.price).toBe(254)
  })
  it('takes an unambiguous description price and excludes unrelated amounts', () => {
    const normalize = (text: string) => normalizeSource(rss, feed(item('Sony WH-1000XM5 Headphones', text)), now)
    expect(normalize('Now $189.99 (was $349)')[0]).toMatchObject({ price: 189.99, listPrice: 349 })
    for (const text of ['Save $40', 'Only $10 off', 'Now $20 to $70', 'Shipping for $20', 'Orders over $50', 'Was $150', 'Now $20/month', 'Only $23.9829.97']) expect(normalize(text), text).toEqual([])
  })
})

describe('v7 automatic removal', () => {
  it('prefers observed evidence across prices and colors without collapsing capacity or condition', () => {
    const a = deal({ title: 'Samsung 990 Pro SSD 1TB - Black $75', category: 'informatica', source: 'A', price: 75, direct: true })
    const b = { ...a, id: 'b', title: 'Samsung 990 Pro SSD 1TB — White for $79 + free shipping', source: 'B', price: 79,
      url: 'https://other.test/b', reference: { price: 100, kind: 'ledger' as const, note: '' }, referenceDiscountPct: 21 }
    const input = [a, b, { ...b, id: 'c', title: 'Samsung 990 Pro SSD 2TB' }, { ...b, id: 'd', title: 'Samsung 990 Pro SSD 1TB refurbished' }]
    const before = structuredClone(input)
    const { kept, rejected } = uniqueOffers(input)
    expect(kept.map(d => d.id)).toEqual(['b', 'c', 'd'])
    expect(kept[0]).toMatchObject({ price: 79, seenIn: ['A', 'B'] })
    expect(rejected).toEqual(['product-duplicate'])
    expect(input).toEqual(before)
  })
  it('keeps distinct models with shared opening words and never credits stale corroboration', () => {
    const a = deal({ title: 'Lenovo ThinkPad X1 Carbon 16GB', price: 899, direct: true, category: 'informatica', publishedAt: now.toISOString() })
    const b = { ...a, id: 'b', title: 'Lenovo ThinkPad X1 Carbon 32GB' }
    const c = { ...a, id: 'c', source: 'Old', publishedAt: '2026-11-10' }
    const { kept, rejected } = uniqueOffers([a, b, c], now)
    expect(kept.map(d => d.seenIn)).toEqual([['test'], ['test']])
    expect(rejected).toEqual(['stale-price'])
  })
  it('uses publication year, calendar validity and the end of the Pacific day', () => {
    const ended = (sourceText: string, publishedAt = '2026-12-12', at = now) => expiredOffer({ title: '', sourceText, publishedAt }, at)
    for (const s of ['Deal ends December 11th.', 'Expires on 12/14/26', 'Valid through 2026-12-14', 'Offer ends Dec. 14, 2026']) expect(ended(s), s).toBe(true)
    for (const s of ['Ships December 11', 'Ends 2/31/26', 'Ends Jan 2', 'Offer ends December 15', 'Ends in 3 hours']) expect(ended(s), s).toBe(false)
    expect(ended('Ends Dec 31', '2027-01-02', new Date('2027-01-02'))).toBe(true)
    expect(ended('Ends Dec 14', undefined, new Date('2026-12-15T06:00Z'))).toBe(false)
  })
  it('counts an expired input once and keeps it out of history', async () => {
    const raw = feed(item('LG Monitor $199', 'Deal ends December 10.') + item('LG Monitor $209', '', 'b'))
    let count = 0
    const file = await collect([rss], async () => raw, now, [], { onCollected: rows => { count = rows.length } })
    expect(file.gate).toMatchObject({ considered: 2, published: 1, byReason: { 'expired-offer': 1 } })
    expect(file.deals[0]).toMatchObject({ title: 'LG Monitor $209', cleanTitle: 'LG Monitor', tags: ['monitor'] })
    expect(count).toBe(1)
  })
  it('counts only missing reused offers after a complete refresh of that source', async () => {
    const good = { name: rss.name, ok: true, count: 0 }
    const prior = deal({ source: rss.name })
    const latest = { generatedAt: now.toISOString(), sources: [{ ...good, reusedFrom: '2026-12-15T18:00Z' }], deals: [prior] }
    expect(missingCarryovers(latest, [good], [prior])).toEqual([])
    expect(missingCarryovers(latest, [{ ...good, ok: false }], [])).toEqual([])
    expect(missingCarryovers(latest, [good], [{ ...prior, source: 'Another' }])).toEqual([prior])
    const file = await collect([rss], async () => feed(''), now, [], { latest })
    expect(file.gate).toEqual({ considered: 1, published: 0, rejected: 1, byReason: { 'source-removed': 1 } })
  })
})

it('drops a single letter left by a publisher cut', () => {
  expect(cleanTitle('Seymour Duncan Vintage Stack T...Black - Electric Guitar Pickup')).toBe('Seymour Duncan Vintage Stack')
})
