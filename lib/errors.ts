import type { Deal } from './types.ts'
import { brandOf } from './identity.ts'
import { categorize } from './categorize.ts'
import { formatMoney } from './format.ts'

export type UnscoredDeal = Omit<Deal, 'score' | 'flag' | 'reasons' | 'errorScore' | 'errorSignals'>
export function explicitError(d: Pick<Deal, 'title' | 'sourceText'>): boolean {
  return [d.title, d.sourceText || ''].some(text => text.split(/(?<=[.!?])\s+/).some(sentence =>
    /\b(?:price (?:error|mistake)|pricing (?:error|mistake)|glitch|mispriced|error de precio)\b/i.test(sentence)
    && !/\b(?:no|not|isn't|sin|wasn't|never)\b.{0,40}\b(?:error|mistake|glitch|mispriced)\b|\?|\b(?:fixed|expired|ended|corregido|agotado)\b/i.test(sentence)))
}
export const roundup = (title: string) => /\b(?:up to|from|starting at)\s*(?:[$€£]|\d)|\b(?:sitewide|storewide|buy one get|deals on|latest discounts)\b|\b(?:sale|deals):\s/i.test(title)

export function scoreError(d: UnscoredDeal, pct: number, history = d.history): Pick<Deal, 'errorScore' | 'errorSignals' | 'errorSignalsEn'> {
  let total = 0
  const evidence: { weight: number; text: string; en: string }[] = []
  const add = (weight: number, text: string, en: string) => { total += weight; evidence.push({ weight: Math.abs(weight), text, en }) }
  const ref = d.reference
  const list = ref?.price || d.listPrice || 0
  pct = list > 0 ? Math.max(0, (1 - d.price / list) * 100) : 0
  const trusted = !!ref && ref.kind !== 'list'
  const label = ref ? ref.note : 'precio de lista'
  const labelEn = ref?.kind === 'ledger' ? (ref.observations ? `Median across ${ref.observations} earlier observed days` : 'Observed median')
    : ref?.kind === 'cross-store' ? (ref.observations ? `Comparison with ${ref.observations} other store${ref.observations === 1 ? '' : 's'}` : 'Cross-store comparison')
    : ref?.kind === 'source-previous' ? 'Previous price reported by the source'
    : ref?.kind === 'curated' ? 'Documented reference price' : 'Seller’s list price'
  const stable = !!history && history.days >= 2 && Math.abs(history.minPrice - d.price) <= d.price * .02 && Math.abs(history.maxPrice - d.price) <= d.price * .02
  const comparable = ['USD', 'EUR', 'GBP'].includes(d.currency)
  const category = categorize(d.title, d.category, d.store)
  const floor = ref?.kind === 'curated' && /Suelo conservador/.test(ref.note)
  if (!floor && comparable && list > 40 && pct >= (trusted ? 60 : 85)) add((pct >= 95 ? 75 : pct >= 90 ? 65 : pct >= 85 ? 55 : pct >= 70 ? 45 : 20) * (ref?.kind === 'source-previous' ? .8 : ref?.kind === 'cross-store' ? .9 : 1), `Cuesta el ${Math.round(d.price / list * 100)} % de su referencia. ${label}`, `Costs ${Math.round(d.price / list * 100)}% of the reference price. ${labelEn}`)
  if (floor && d.price < list) add(pct >= 25 ? 70 : 55, `${Math.round(pct)} % bajo el suelo conservador. ${ref!.note}`, `${Math.round(pct)}% below the conservative floor for these specifications`)
  if (comparable && list >= 300) add(list >= 1000 ? 20 : 10, `Artículo de precio alto: referencia de ${formatMoney(list)} ${d.currency}`, `High reference price of ${list.toFixed(2)} ${d.currency}`)
  if (comparable && list >= 200 && pct >= 70 && (['informatica', 'electronica'].includes(category) || /\b(laptop|notebook|RTX|GPU|graphics card|OLED|TV|iPhone|MacBook|iPad|Galaxy|PlayStation|Xbox|Switch 2|camera|lens)\b/i.test(d.title))) add(15, 'Electrónica cara con rebaja fuera de lo normal', 'Unusually large discount on expensive electronics')
  if (explicitError(d)) add(35, 'La fuente habla de un posible error de precio', 'The source mentions a possible price error')
  if (/\b(clearance|liquidación|open box|open-box|refurb\w*|renewed|used|pre-owned|certified)\b/i.test(d.title)) add(-30, 'Reacondicionado o liquidación: rebaja esperable', 'A markdown is expected for clearance or reconditioned goods')
  if (/w\/ coupon|with code|clip coupon|promo code|subscribe|S&S/i.test(d.title)) add(-15, 'Rebaja condicionada a cupón o suscripción', 'Requires a coupon or subscription')
  if (history) {
    if (stable) add(-25, `Mismo precio ${history.days} días observados: rebaja estable, no error`, `Price unchanged over ${history.days} observed days, suggesting a stable sale`)
    if (d.price < history.minPrice * .4) add(10, 'Baja repentina frente al archivo', 'Sudden drop compared with past prices')
    // 2026-11-04: a price that held within 10 % for 3+ observed days and then falls through its own
    // floor is the shape of a pricing mistake; a sale usually steps down or was already moving.
    const plunge = history.days >= 3 && history.minPrice > 0 && history.maxPrice <= history.minPrice * 1.1 ? 1 - d.price / history.minPrice : 0
    if (plunge >= .3) add(plunge >= .5 ? 30 : 15, `Rompe un precio estable: ${Math.round(plunge * 100)} % bajo el mínimo de ${history.days} días observados`, `After a stable period, ${Math.round(plunge * 100)}% below the low over ${history.days} observed days`)
  }
  if (d.ai && d.ai.confidence >= .7) {
    if (d.ai.verdict === 'error') add(20, d.ai.note, d.ai.noteEn || 'The classifier flagged a possible price error')
    if (d.ai.verdict === 'deep') add(-10, d.ai.note, d.ai.noteEn || 'The classifier suggests an unusually deep sale')
    if (d.ai.verdict === 'normal' && d.ai.confidence >= .8) add(-20, d.ai.note, d.ai.noteEn || 'The classifier suggests an ordinary sale')
  }
  // Caps apply last: a model cannot turn an ordinary game sale into an error.
  // The required stable-laptop example needs a ceiling as well as the -25 penalty.
  if (!trusted && !brandOf(d.title) && !explicitError(d) && !(history && d.price < history.minPrice * .4)) { total = Math.min(total, 39); if (total > 0) evidence.push({ weight: 39, text: 'Marca no reconocida: el precio de lista solo no demuestra una anomalía', en: 'Unrecognized brand. A list price alone is weak evidence' }) }
  if (stable) total = Math.min(total, 69)
  if (['videojuegos', 'software'].includes(category)) { total = Math.min(total, 15); evidence.push({ weight: 15, text: 'Rebaja habitual en videojuegos o software', en: 'Common discount for games or software' }) }
  if (['ropa', 'belleza', 'alimentacion'].includes(category)) { total = Math.min(total, 40); evidence.push({ weight: 40, text: 'Categoría con liquidaciones frecuentes', en: 'Clearance sales are common in this category' }) }
  if (d.price === 0) { total = 0; evidence.push({ weight: 100, text: 'Gratis: promoción, no error de precio', en: 'Free promotion' }) }
  if (roundup(d.title) || (d.ai?.verdict === 'noise' && d.ai.confidence >= .7)) { total = 0; evidence.push({ weight: 100, text: 'Oferta múltiple o condicionada', en: 'Multiple or conditional offer' }) }
  evidence.sort((a, b) => b.weight - a.weight)
  return {
    errorScore: Math.round(Math.max(0, Math.min(100, total))),
    errorSignals: evidence.map(e => e.text),
    errorSignalsEn: evidence.map(e => e.en),
  }
}
