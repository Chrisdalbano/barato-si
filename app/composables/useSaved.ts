import type { DealView } from './useDeals'

// Saved finds: this browser's localStorage and nothing else. No account, no
// request. A saved row keeps what it needs to be shown after the deal has left
// the index, with the price it had when it was saved.
export interface SavedDeal {
  id: string; title: string; store: string; url: string; storeUrl: string | null
  image: string | null; currency: string; price: number; savedAt: string
}
const KEY = 'barato.saved'
const MAX = 200

const isSaved = (v: unknown): v is SavedDeal => {
  const d = v as SavedDeal | null
  return !!d && typeof d.id === 'string' && typeof d.title === 'string' && typeof d.store === 'string'
    && /^https?:\/\//.test(d.url) && typeof d.price === 'number' && Number.isFinite(d.price)
    && typeof d.currency === 'string' && Number.isFinite(Date.parse(d.savedAt))
}
/** Anything malformed is dropped: storage can be edited by hand or by an older version. */
export function parseSaved(raw: string | null): SavedDeal[] {
  try {
    const list = JSON.parse(raw ?? '[]')
    return Array.isArray(list) ? list.filter(isSaved).slice(0, MAX) : []
  } catch { return [] }
}

export function useSaved() {
  const list = useState<SavedDeal[]>('saved', () => [])
  const blocked = useState('saved-blocked', () => false)
  const read = () => {
    try { list.value = parseSaved(localStorage.getItem(KEY)) } catch { blocked.value = true }
  }
  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(list.value)) } catch { blocked.value = true }
  }
  const has = (id: string) => list.value.some(d => d.id === id)
  function remove(id: string) {
    list.value = list.value.filter(d => d.id !== id)
    write()
  }
  function toggle(d: DealView) {
    if (has(d.id)) return remove(d.id)
    list.value = [{
      id: d.id, title: d.title, store: d.store, url: d.url, storeUrl: d.storeUrl, image: d.image,
      currency: d.currency, price: d.price, savedAt: new Date().toISOString(),
    }, ...list.value].slice(0, MAX)
    write()
  }
  return { list, blocked, has, toggle, remove, read, key: KEY }
}
