import { describe, expect, it } from 'vitest'
import type { DealView } from '../app/composables/useDeals'
import { applyFilters, filterOptions, filtersFromQuery } from '../app/utils/filters'
import { fold, matchText, near, suggestTerms, understand, vocabulary } from '../app/utils/search'
import type { Term } from '../app/utils/search'

const deal = (id: string, title: string, patch: Partial<DealView> = {}): DealView => ({
  id, title, store: 'Amazon', category: 'informatica', currency: 'USD', price: 500, listPrice: null, discountPct: null,
  score: 1, errorScore: 0, errorSignals: [], flag: 'normal', publishedAt: '2026-12-15T00:00:00Z', direct: true,
  url: 'https://example.com/', storeUrl: null, storeDomain: null, source: 'DealNews', sourceUrl: '', image: null, reasons: [], ...patch,
})
const deals = [
  deal('a', 'MacBook Air M4', { brand: 'Apple', price: 749 }),
  deal('b', 'Ninja Air Fryer XL', { brand: 'Ninja', category: 'cocina', price: 89, topics: ['minimos'] }),
  deal('c', 'Roborock Qrevo', { brand: 'Roborock', store: 'Roborock', category: 'hogar', price: 449, topics: ['mitad'] }),
]
const term = (key: Term['key'], value: string, ...names: string[]): Term => ({ key, value, label: value, names: names.length ? names.map(fold) : [fold(value)], count: 1 })
const terms = [term('marca', 'Apple'), term('marca', 'Ninja'), term('tienda', 'Best Buy'), term('cat', 'cocina', 'Cocina', 'Kitchen'),
  term('etiqueta', 'laptop', 'Laptop', 'Portátil'), term('etiqueta', 'air-fryer', 'Air fryer', 'Freidora de aire'), term('etiqueta', 'robot-vacuum', 'Robot vacuum', 'Aspiradora robot')]
const read = (text: string) => Object.fromEntries(Object.entries(understand(text, terms, ['mitad', 'minimos', 'gratis']).patch).filter(([, v]) => v !== null))

describe('plain-language search', () => {
  it('reads product, price and discount in both languages', () => {
    expect(read('laptop under $800')).toEqual({ etiqueta: ['laptop'], max: '800' })
    expect(read('laptops menos de 800')).toEqual({ etiqueta: ['laptop'], max: '800' })
    expect(read('apple 30% off')).toEqual({ marca: ['Apple'], min: '30' })
    expect(read('ninja air fryer between $50 and $1,200')).toEqual({ marca: ['Ninja'], etiqueta: ['air-fryer'], desde: '50', max: '1200' })
    expect(read('aspiradora robot a mitad de precio')).toEqual({ etiqueta: ['robot-vacuum'], tema: 'mitad' })
    expect(read('kitchen over 100')).toEqual({ cat: 'cocina', desde: '100' })
  })
  it('keeps what it does not understand as search words', () => {
    expect(read('hdmi splitter')).toEqual({ q: 'hdmi splitter' })
    expect(read('apple pencil')).toEqual({ marca: ['Apple'], q: 'pencil' })
    expect(read('clearance laptop')).toEqual({ etiqueta: ['laptop'], q: 'clearance' })
  })
  it('does not read sizes as prices', () => {
    expect(read('tv over 65 inch').desde).toBeUndefined()
    expect(read('under 14" monitor').max).toBeUndefined()
    expect(read('hands-free speaker').tema).toBeUndefined()
  })
  it('forgives one slip and never confuses numbers', () => {
    expect(near('labtop', 'laptop')).toBe(true)
    expect(near('roborokc', 'roborock')).toBe(true)
    expect(near('rtx4070', 'rtx4080')).toBe(false)
    expect(near('tv', 'tb')).toBe(false)
    expect(read('labtop under 800')).toEqual({ etiqueta: ['laptop'], max: '800' })
  })
})

describe('matching and completion', () => {
  it('needs every word, in any order, and uses typos only when nothing matches', () => {
    expect(matchText(deals, 'fryer ninja').map(d => d.id)).toEqual(['b'])
    expect(matchText(deals, 'robrock').map(d => d.id)).toEqual(['c'])
    expect(matchText(deals, 'ninja macbook')).toEqual([])
    expect(matchText(deals, '  ')).toHaveLength(3)
  })
  it('completes from the start of any word and lists a brand that is also a store once', () => {
    expect(suggestTerms('fry', terms).map(t => t.value)).toEqual(['air-fryer'])
    expect(suggestTerms('robo', vocabulary(deals, deals, 'en')).filter(t => t.label === 'Roborock')).toHaveLength(1)
    expect(suggestTerms('zzzz', terms)).toEqual([])
  })
})

describe('kinds and tags as filters', () => {
  const tagged = [deal('x', 'X', { tags: ['laptop'] }), ...deals]
  it('filters by kind and by any of the chosen tags', () => {
    expect(applyFilters(tagged, filtersFromQuery({ tema: 'mitad' })).map(d => d.id)).toEqual(['c'])
    expect(applyFilters(tagged, filtersFromQuery({ etiqueta: ['laptop', 'ssd'] })).map(d => d.id)).toEqual(['x'])
    expect(filtersFromQuery({ tema: 'nonsense' }).topic).toBe('')
    expect(filtersFromQuery({ tema: 'errores' }).topic).toBe('errores')
  })
  it('counts kinds and tags against the other filters', () => {
    const o = filterOptions(tagged, filtersFromQuery({ cat: 'cocina' }))
    expect(o.topics.find(t => t.id === 'minimos')!.count).toBe(1)
    expect(o.topics.find(t => t.id === 'mitad')!.count).toBe(0)
    expect(o.tags).toEqual([])
  })
})
