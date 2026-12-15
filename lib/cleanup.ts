import { brandOf } from './identity.ts'
import type { Deal, SourceOutcome } from './types.ts'

// Keep standalone facts after a publisher's splice. Never join the two broken words.
const offerFacts = /-?\d+ drop\b|\b(?:certified refurbished|refurb(?:ished)?|open[- ]box|pre[- ]owned|renewed|used|like new|new in box|(?:prime|club|app|costco|members?|subscribers?)(?: members?)?[- ]only|prime exclusive|for prime members|bundle|final sale|ages? \d+(?:[-–]\d+)?(?: and up)?|size\s*[\w.]+|(?:extra )?(?:small|medium|large)\b|(?:XX?S|XX?L)\b|\d+(?:GB|TB)\s*(?:RAM|SSD)|(?:pack|set|case) of \d+|\d+(?:\.\d+)?[- ]?(?:TB|GB|MB|mAh|Wh|inches|inch|mm|cm|ft|oz|lb|kg|ml|qt|L|count|pack|pc[s]?|pieces?|ct)\b)|\b\d+(?:\.\d+)?["″]/gi
function readableHead(text: string): string {
  const cut = /\.\.\.|…/.exec(text)
  if (!cut || !cut.index) return text
  const before = text.slice(0, cut.index)
  const after = text.slice(cut.index + cut[0].length)
  // Drop only recognizable clipped stems. A whole noun can also touch the cut.
  const head = before.replace(/\s+(?:Des|Fastp|Wirel|Compa|Recha|Mecha|Electr|[A-Za-z])$/, '').trim().replace(/[\s,|–—-]+$/, '')
  const facts = after.match(offerFacts) || []
  return [head, ...facts].join(' · ')
}

export function cleanTitle(title: string): string {
  let text = title.trim().replace(/\s+/g, ' ')
    .replace(/^(?:(?:HOT DEAL|FLASH SALE|DEAL ALERT|LIMITED TIME OFFER|WOW)[:! ]+)+/i, '')
    .replace(/!+$/, '')
    .replace(/\s+#\d{5,}$/, '')
    .replace(/\s+(?:[|–—-]\s*)?(?:SKU|ASIN)\s*[:#]?\s*[\w-]+(?=\s+\$[\d,.]+$)/i, '')
    .replace(/\s*(?:[|,–—-]\s*)?(?:\((?:SKU|ASIN|Item)\s*[:#]?\s*[\w-]+\)|(?:SKU|ASIN|Item #)\s*[:#]?\s*[\w-]*\d[\w-]*)$/i, '')
    .replace(/\s+(?:\+\s*)?(?:w\/|with|after)\s+(?:(?:a|clipped|on-page|code|\d+%|\$\d+) )?coupon(?: code [\w-]+)?$/i, '')
    .replace(/\s+\+\s+free (?:shipping|delivery)$/i, '')
  // The offer amount can precede a shipping threshold or a membership qualifier.
  text = text.replace(/\s+for\s+\$[\d,.]+(?=\s+(?:\+ free shipping w\/|preorder|w\/ (?:prime|membership)|\+ \$[\d,.]+ delivery))/i, '')
    .replace(/\s+\+\s+free shipping w\/ Prime$/i, ' (free shipping w/ Prime)')
  // Keep alternate configurations and conditional shipping/member prices legible.
  if ((text.match(/[$€£]/g) || []).length <= 1 && !/\b(?:shipping|delivery|w\/|orders?|gift card|off|save)\b/i.test(text)) {
    text = text.replace(/(?:\s+(?:for|now|at|[-–—|:]))?\s*(?:US)?[$€£][\d,.]+(?:\s*USD)?$/i, '')
  }
  const brand = brandOf(text)
  if (brand && text.toLowerCase().startsWith(brand.toLowerCase() + ' ' + brand.toLowerCase())
    && !/\w/.test(text[brand.length * 2 + 1] || '')) text = text.slice(brand.length + 1)
  text = readableHead(text).trim()
  if (!/[a-z]/.test(text) && /[A-Z]{5}/.test(text)) {
    text = text.replace(/\b[A-Z]{4,}\b/g, word => brandOf(word) ||
      (/^(?:HDMI|NVME|OLED|QLED|UHD|WIFI|DDR|AMOLED|IPAD|USB|RGB|HDR|LED|SATA|ASUS|LEGO|ACER)$/.test(word) ? word : word[0] + word.slice(1).toLowerCase()))
  }
  return text || title
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const deadline = /\b(?:ends?|expires?|expired|valid (?:through|until|thru)|good (?:through|until|thru)|offer through|sale through|expiration date|end date)(?:\s+on)?\s*:?\s*(?:(20\d\d)-(\d\d)-(\d\d)|(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+|(\d{1,2})\/)(\d{1,2})(?:st|nd|rd|th)?(?:[, /]+(20\d\d|\d{2})\b(?!:))?)\b/gi

const pacific = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' })
/** Date-only deadlines include the entire US Pacific day. Resolve a missing year near publication. */
export function expiredOffer(d: Pick<Deal, 'title' | 'sourceText' | 'publishedAt'>, now: Date): boolean {
  const published = new Date(d.publishedAt)
  const today = pacific.format(now)
  for (const text of [d.title, d.sourceText || '']) {
    if (!/\b(?:end|expir|valid|good|offer through|sale through)/i.test(text)) continue
    for (const [, isoYear, isoMonth, isoDay, name, numeric, day, year] of text.matchAll(deadline)) {
      const m = name ? months.indexOf(name.slice(0, 3).toLowerCase()) + 1 : Number(isoMonth || numeric)
      const n = Number(isoDay || day)
      let y = Number(isoYear || year) || published.getUTCFullYear()
      if (y < 100) y += 2000
      if (!isoYear && !year) {
        if (m < published.getUTCMonth() + 1 - 6) y++
        if (m > published.getUTCMonth() + 1 + 6) y--
      }
      const end = new Date(Date.UTC(y, m - 1, n))
      if (end.getUTCDate() === n && end.getUTCMonth() === m - 1 && end.toISOString().slice(0, 10) < today) return true
    }
  }
  return false
}

/** A failed or partial read cannot prove that a previously reused offer disappeared. */
export function missingCarryovers(latest: { deals: Deal[]; sources: SourceOutcome[] } | undefined, outcomes: SourceOutcome[], fresh: Deal[]): Deal[] {
  if (!latest) return []
  const reused = new Set(latest.sources.filter(s => s.reusedFrom).map(s => s.name))
  const refreshed = new Set(outcomes.filter(s => s.ok && !s.reusedFrom && reused.has(s.name)).map(s => s.name))
  const listed = new Set(fresh.map(d => d.source + ':' + d.id))
  return latest.deals.filter(d => refreshed.has(d.source) && !listed.has(d.source + ':' + d.id))
}
