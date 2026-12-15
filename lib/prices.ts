const money = /(?:(USD|EUR|GBP|US\$|[$€£])\s*(\d+(?:[.,\u00a0 ]\d{3})*(?:[.,]\d{1,2})?)|(\d+(?:[.,\u00a0 ]\d{3})*(?:[.,]\d{1,2})?)\s*(USD|EUR|GBP|€|£))/gi

function amount(raw: string): number {
  let s = raw.replace(/[\s\u00a0]/g, '')
  const decimal = /[.,]\d{1,2}$/.exec(s)
  if (decimal) s = s.slice(0, decimal.index).replace(/[.,]/g, '') + '.' + s.slice(decimal.index + 1)
  else s = s.replace(/[.,]/g, '')
  return Number(s)
}

export function parsePrices(title: string): { price: number | null; listPrice: number | null; currency: string } {
  // A bonus card's face value precedes the actual item price in some headlines.
  title = title.replace(/\s(?:\+|with|w\/) (?:a )?\$[\d,.]+ (?:amazon )?gift card\b/gi, '')
  // A feed can glue two prices together ("$23.9829.97", 2026-12-08). Neither reading is safe: skip the amount.
  const glued = (m: RegExpMatchArray) => !!m[2] && (/^[.,]?\d/.test(title.slice(m.index! + m[0].length)) || /[.,]\d{4,}/.test(m[2]))
  const values = [...title.matchAll(money)].filter(m => !glued(m)).map(m => {
    const symbol = (m[1] || m[4] || '').toUpperCase()
    const before = title.slice(Math.max(0, m.index! - 35), m.index).toLowerCase()
    const after = title.slice(m.index! + m[0].length, m.index! + m[0].length + 24).toLowerCase()
    return {
      value: amount(m[2] || m[3]!),
      currency: /EUR|€/.test(symbol) ? 'EUR' : /GBP|£/.test(symbol) ? 'GBP' : 'USD',
      list: /\b(?:was|were|list(?: price)?|msrp|rrp|regular(?:ly)?(?: price)?|reg\.?|orig\.?|original(?:ly)?(?: price)?|antes|down from)\s*[:=]?\s*$/.test(before) || /^\s*(?:list price|msrp|rrp)\b/.test(after)
        || /\(\s*(?:a\s+)?$/.test(before) && /^\s+value\s*\)/.test(after),
      excluded: /(?:save|saving(?:s)?(?: of)?|coupon(?: of)?|shipping(?:\s+(?:w\/|with|on orders over))?|delivery|gift card|rebate)\s*[:=]?\s*$/.test(before) || /^\s*(?:off\b|shipping\b|delivery\b|(?:amazon |digital |physical )?e?gift cards?\b|rebate\b|coupon\b|\/\s*(?:mo|month)\b)/.test(after),
    }
  })
  const sale = values.find(v => !v.list && !v.excluded)
  const currency = sale?.currency || values[0]?.currency || 'USD'
  // Shipping, trials, BOGO, percentage-only and coupon amounts are not product prices.
  const free = /\b(?:free to keep|free game|free download|100% off|gratis)\b/i.test(title) || /^\s*(?:\[[^\]]+\]\s*)?free\s+(?!shipping|delivery|trial)/i.test(title)
  const price = sale?.value ?? (free ? 0 : null)
  const reference = values.find(v => v.list && v.currency === currency)
  const listPrice = reference && price !== null && reference.value > price ? reference.value : null
  return { price, listPrice, currency }
}

/** A missing headline price needs one explicit sale amount, never a threshold or a list of products. */
export function descriptionPrice(text: string) {
  const amounts = [...text.matchAll(money)]
  const sale = amounts.filter(m => {
    const before = text.slice(Math.max(0, m.index! - 40), m.index)
    return !/\b(?:was|reg\.?|list(?: price)?|msrp|regular(?:ly)?)\s*:?\s*$/i.test(before)
  })
  if (sale.length !== 1 || /\b(?:starting|from|up to|under|orders?|monthly|per month|off when|as low as|minimum|spend|or more|save|shipping (?:on|for)|gift cards?|cash back|credit|subscriptions?|installments?|financing|trade[- ]in)\b/i.test(text)) return null
  const m = sale[0]!
  if (!/(?:^|\b(?:now|for|only|just|price|pay|down to))\s*:?\s*$/i.test(text.slice(0, m.index))) return null
  const parsed = parsePrices(text)
  return parsed.price && parsed.price === parsePrices(m[0]).price ? parsed : null
}
