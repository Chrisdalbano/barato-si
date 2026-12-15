<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'
import type { SearchPatch, Term } from '~/utils/search'
import { activeItems, applyFilters, filtersFromQuery } from '~/utils/filters'
import { clearedSearch, matchText, suggestTerms, understand, vocabulary } from '~/utils/search'

// Search with completion (ARIA combobox). It reads plain sentences into filters, completes
// products, categories, brands and stores, and shows matching finds while typing. All local.
const props = defineProps<{ deals: DealView[]; text: string; hideGames: boolean; directDefault: boolean }>()
const emit = defineEmits<{ search: [patch: SearchPatch] }>()
const { locale, t } = useLang()
const out = useOutbound()

const typed = ref(props.text)
watch(() => props.text, (v) => { typed.value = v })
const open = ref(false)
const at = ref(-1)
const input = ref<HTMLInputElement | null>(null)
const listId = useId()

const defaults = computed(() => filtersFromQuery({}, props.hideGames, props.directDefault))
const terms = computed(() => (open.value ? vocabulary(applyFilters(props.deals, defaults.value), props.deals, locale.value) : []))
const topics = computed(() => [...new Set(props.deals.flatMap(d => d.topics ?? []))])

const read = computed(() => understand(typed.value, terms.value, topics.value))
const readLabel = computed(() => (typed.value.trim() && read.value.structured
  ? activeItems(filtersFromQuery(asQuery(read.value.patch), props.hideGames, false), locale.value).map(i => i.label).join(', ') : ''))
const facets = computed(() => suggestTerms(typed.value, terms.value))
const finds = computed(() => {
  if (typed.value.trim().length < 2) return []
  // The same rows Enter would show, so nothing offered here disappears afterwards.
  const hits = applyFilters(props.deals, filtersFromQuery({ ...asQuery(read.value.patch), ...wider(read.value.patch) }, props.hideGames, props.directDefault))
  return (hits.length ? hits : matchText(props.deals, typed.value)).slice(0, 5)
})
type Option = { id: string } & ({ kind: 'read' } | { kind: 'term'; term: Term } | { kind: 'deal'; deal: DealView })
const options = computed<Option[]>(() => [
  ...(readLabel.value ? [{ id: `${listId}-read`, kind: 'read' as const }] : []),
  ...facets.value.map(term => ({ id: `${listId}-${term.key}-${term.value.replace(/\W+/g, '-')}`, kind: 'term' as const, term })),
  ...finds.value.map(deal => ({ id: `${listId}-d-${deal.id}`, kind: 'deal' as const, deal })),
])
const firstDeal = computed(() => options.value.findIndex(o => o.kind === 'deal'))
watch(typed, () => { at.value = -1 })
const KIND = computed(() => ({ etiqueta: t.value.panel.product, cat: t.value.panel.category, marca: t.value.panel.brand, tienda: t.value.panel.store }))

function asQuery(patch: SearchPatch) { return Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== null)) as Record<string, string | string[]> }
/** Widen to indirect links or games only when the default list would come back empty. */
function wider(patch: SearchPatch): Record<string, string> {
  const count = (extra: Record<string, string>) => applyFilters(props.deals, filtersFromQuery({ ...asQuery(patch), ...extra }, props.hideGames, props.directDefault)).length
  const scopes: Record<string, string>[] = [{}, { intermediarios: '1' }, { juegos: '1' }, { intermediarios: '1', juegos: '1' }]
  return scopes.find(x => count(x) > 0) ?? {}
}
function send(patch: SearchPatch) {
  const extra = wider(patch)
  open.value = false
  typed.value = patch.q as string | null ?? ''
  emit('search', { ...patch, ...extra })
  input.value?.blur()
}
function choose(o: Option | undefined) {
  if (o?.kind === 'deal') { window.open(out.href(o.deal), '_blank', 'noopener'); return }
  if (o?.kind === 'term') send({ ...clearedSearch(), [o.term.key]: o.term.key === 'cat' ? o.term.value : [o.term.value] })
  else send(read.value.patch)
}
function move(step: number) {
  open.value = true
  const n = options.value.length
  if (n) at.value = at.value < 0 && step < 0 ? n - 1 : (at.value + step + n + 1) % (n + 1) === n ? -1 : (at.value + step + n + 1) % (n + 1)
  nextTick(() => document.getElementById(options.value[at.value]?.id ?? '')?.scrollIntoView({ block: 'nearest' }))
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter') { e.preventDefault(); choose(options.value[at.value]) } else if (e.key === 'Escape') {
    if (open.value) { e.preventDefault(); open.value = false } else typed.value = ''
  }
}
function clear() { typed.value = ''; if (props.text) emit('search', { q: null }); input.value?.focus() }
function onSlash(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.closest('input, textarea, select, [contenteditable]')) return
  e.preventDefault()
  input.value?.focus()
}
onMounted(() => document.addEventListener('keydown', onSlash))
onUnmounted(() => document.removeEventListener('keydown', onSlash))
</script>

<template>
  <div class="sb" @focusout="e => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) open = false }">
    <svg class="sb__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M11 11l3.5 3.5M12.5 7a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
    <input
      ref="input" v-model="typed" class="field sb__input" type="text" role="combobox" enterkeyhint="search" autocomplete="off" spellcheck="false"
      :aria-label="t.explorer.searchSr" :placeholder="t.explorer.searchPh" aria-autocomplete="list"
      :aria-expanded="open && options.length > 0" :aria-controls="listId" :aria-activedescendant="options[at]?.id"
      @focus="open = true" @input="open = true" @click="open = true" @keydown="onKey"
    >
    <button v-if="typed" type="button" class="sb__x" :aria-label="t.explorer.clearSearch" @click="clear">&times;</button>
    <div v-show="open && options.length" class="sb__pop">
      <p v-if="!typed.trim()" class="sb__h">{{ t.explorer.popular }}</p>
      <ul :id="listId" role="listbox" :aria-label="t.explorer.suggestions">
        <template v-for="(o, i) in options" :key="o.id">
          <li v-if="i === firstDeal" class="sb__h" role="presentation">{{ t.explorer.matching }}</li>
          <li
            :id="o.id" role="option" :aria-selected="i === at" class="sb__o" :class="[`sb__o--${o.kind}`, { 'is-at': i === at }]"
            @pointerdown.prevent @pointermove="at = i" @click="choose(o)"
          >
            <template v-if="o.kind === 'read'"><span>{{ t.explorer.show }} <strong>{{ readLabel }}</strong></span><kbd>Enter</kbd></template>
            <template v-else-if="o.kind === 'term'"><span>{{ o.term.label }}</span><span class="sb__kind">{{ KIND[o.term.key] }}</span><span class="sb__n">{{ o.term.count }}</span></template>
            <template v-else>
              <DealImage class="sb__pic" :src="o.deal.image" :fallback="o.deal.imageFallback" alt="" mark="" />
              <span class="sb__t">{{ o.deal.title }}</span>
              <strong>{{ formatPrice(o.deal.price, o.deal.currency, moneyDigits(o.deal.price), locale) }}</strong>
            </template>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.sb { position: relative; flex: 1 1 18rem; min-width: 0; }
.sb__icon { position: absolute; left: 11px; top: 13px; width: 16px; height: 16px; color: var(--fg-secondary); pointer-events: none; }
.sb__input { width: 100%; height: 42px; padding: 0 38px 0 36px; font-size: 0.9375rem; }
.sb__x { position: absolute; right: 0; top: 0; width: 40px; height: 42px; border: 0; background: none; font-size: 1.25rem; line-height: 1; color: var(--fg-secondary); cursor: pointer; }
.sb__pop { position: absolute; z-index: 25; top: calc(100% + 4px); left: 0; right: 0; max-height: min(70vh, 34rem); overflow-y: auto; background: var(--bg-canvas); border: 1px solid var(--fg-primary); box-shadow: 0 10px 28px rgb(24 25 22 / 0.14); animation: sb-in 120ms ease-out; }
@keyframes sb-in { from { opacity: 0; transform: translateY(-4px); } }
.sb__pop ul { margin: 0; padding: 4px 0; list-style: none; }
.sb__h { margin: 0; padding: 10px 12px 4px; font-size: 0.75rem; color: var(--fg-secondary); }
.sb__o { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 5px 12px; font-size: 0.875rem; cursor: pointer; }
.sb__o.is-at { background: var(--bg-surface); }
.sb__o > :first-child:not(.sb__pic) { flex: 1; min-width: 0; }
.sb__o--read { border-bottom: 1px solid var(--border); min-height: 44px; }
.sb__o kbd { padding: 2px 6px; border: 1px solid var(--border-strong); font: inherit; font-size: 0.6875rem; color: var(--fg-secondary); }
.sb__kind { font-size: 0.75rem; color: var(--fg-muted); }
.sb__n { min-width: 2ch; text-align: right; font-size: 0.75rem; color: var(--fg-secondary); font-variant-numeric: tabular-nums; }
.sb__pic { flex: none; width: 44px; }
.sb__t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 640px) { .sb { flex-basis: 100%; } .sb__input { font-size: 1rem; } .sb__o { min-height: 44px; } .sb__o kbd { display: none; } }
@media (prefers-reduced-motion: reduce) { .sb__pop { animation: none; } }
</style>
