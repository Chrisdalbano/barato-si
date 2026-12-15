import type { Deal, DealTopic } from './types.ts'
import { observedDepth, isGame } from './interest.ts'

export interface Topic {
  id: DealTopic
  slug: DealTopic
  enSlug: string
  nameEs: string
  nameEn: string
  ruleEs: string
  ruleEn: string
}

export const TOPICS: readonly Topic[] = [
  {
    id: 'errores', slug: 'errores', enSlug: 'price-errors', nameEs: 'Posibles errores', nameEn: 'Price errors',
    ruleEs: 'Al menos 40 puntos de error. Son indicios, sin confirmar.',
    ruleEn: 'An error score of at least 40 flags a possible pricing mistake.',
  },
  {
    id: 'liquidacion', slug: 'liquidacion', enSlug: 'clearance', nameEs: 'Liquidación', nameEn: 'Clearance',
    ruleEs: 'La fuente indica liquidación, caja abierta, última oportunidad o venta final.',
    ruleEn: 'The source says clearance, open box, closeout, last chance or final sale.',
  },
  {
    id: 'minimos', slug: 'minimos', enSlug: 'recorded-lows', nameEs: 'Mínimos registrados', nameEn: 'Recorded lows',
    ruleEs: 'Iguala o mejora el mínimo de al menos tres días anteriores con una variación del 5 % o más.',
    ruleEn: 'At or below the low across at least three earlier observed days with a price range of 5% or more.',
  },
  {
    id: 'mitad', slug: 'mitad', enSlug: 'half-off', nameEs: 'A mitad de precio', nameEn: 'Half off',
    ruleEs: 'Al menos un 50 % por debajo de una referencia observada o documentada. El precio de lista solo no cuenta.',
    ruleEn: 'At least 50% below an observed or reported reference. A list price alone is insufficient.',
  },
  {
    id: 'menos-de-25', slug: 'menos-de-25', enSlug: 'under-25', nameEs: 'Menos de $25', nameEn: 'Under $25',
    ruleEs: 'Menos de 25 USD, sin videojuegos.',
    ruleEn: 'Under 25 USD, excluding video games.',
  },
  {
    id: 'gratis', slug: 'gratis', enSlug: 'free', nameEs: 'Gratis', nameEn: 'Free',
    ruleEs: 'La fuente indica un precio de cero.',
    ruleEn: 'The source lists the price as zero.',
  },
]

const clearance = /\b(?:clearance|open[\s-]+box|close[\s-]?out|last[\s-]+chance|final[\s-]+sale|liquidación)\b/i
type Observation = { d: string; p: number }

export function recordedLow(price: number, prior: readonly Observation[]): boolean {
  if (prior.length < 3) return false
  const low = Math.min(...prior.map(r => r.p)), high = Math.max(...prior.map(r => r.p))
  return price <= low && high > low && high * 100 >= low * 105
}

/** Prior rows are distinct UTC daily lows, excluding today's price. */
export function topicsOf(deal: Deal, priorRows: readonly Observation[]): DealTopic[] {
  const ids: DealTopic[] = []
  if (deal.errorScore >= 40) ids.push('errores')
  if (clearance.test(deal.title) || clearance.test(deal.sourceText ?? '')) ids.push('liquidacion')
  if (recordedLow(deal.price, priorRows)) ids.push('minimos')
  if (observedDepth(deal) >= 50 && deal.reference && deal.price * 2 <= deal.reference.price) ids.push('mitad')
  if (!isGame(deal) && deal.currency === 'USD' && deal.price < 25) ids.push('menos-de-25')
  if (deal.price === 0) ids.push('gratis')
  return ids
}
