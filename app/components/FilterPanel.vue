<script setup lang="ts">
import type { DealFilters } from '~/composables/useDealFilters'
import type { FacetRow } from '~/components/FacetList.vue'
import { PRICE_RANGES } from '~/utils/filters'
import { tagLabel } from '~/utils/search'

// The filters, in the order people narrow: what kind of find, what product, how much.
// Every section folds and shows its choice when closed. On desktop it scrolls with the
// page (DealExplorer sticks it), never in a box of its own; on phones it is a drawer.
const props = defineProps<{ f: DealFilters; resultCount: number; drawer?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { locale, t } = useLang()

const state = computed(() => props.f.state.value)
const o = computed(() => props.f.options.value)
const totals = computed(() => props.f.totals.value)

const rowsOf = (all: [string, number][], live: [string, number][], label: (v: string) => string): FacetRow[] => {
  const now = new Map(live)
  const known = new Set(all.map(r => r[0]))
  return [...all, ...live.filter(r => !known.has(r[0]))].map(([value]) => ({ value, label: label(value), count: now.get(value) ?? 0 }))
}
const plain = (v: string) => v
const topics = computed(() => {
  const rows = o.value.topics.filter((x, i) => (totals.value.topics[i]!.count > 0 && x.id !== 'errores') || x.id === state.value.topic)
  return rows.length ? [{ value: '', label: t.value.topics.all, count: o.value.topicTotal }, ...rows.map(x => ({ value: x.id, label: x.label, count: x.count }))] : []
})
const cats = computed(() => rowsOf(totals.value.categories, o.value.categories, v => categoryLabel(v, locale.value)))
const tags = computed(() => rowsOf(totals.value.tags, o.value.tags, v => tagLabel(v, locale.value)))
const brands = computed(() => rowsOf(totals.value.brands, o.value.brands, plain))
const stores = computed(() => rowsOf(totals.value.stores, o.value.stores, plain))

const landing = useLandingLinks()
const catPage = computed(() => (state.value.category ? landing.categoryHref({ category: state.value.category }) : null))
const storePage = computed(() => (state.value.stores.length === 1 ? landing.storeHref({ store: state.value.stores[0]! }) : null))

const priceMin = ref('')
const priceMax = ref('')
watch(() => state.value.priceMin, (v) => { priceMin.value = v === null ? '' : String(v) }, { immediate: true })
watch(() => state.value.max, (v) => { priceMax.value = v === null ? '' : String(v) }, { immediate: true })
let timer: ReturnType<typeof setTimeout> | undefined
function pushPrices() {
  clearTimeout(timer)
  timer = setTimeout(() => props.f.set({ desde: String(priceMin.value).trim() || null, max: String(priceMax.value).trim() || null }), 350)
}
onUnmounted(() => clearTimeout(timer))
const rangeOn = (r: typeof PRICE_RANGES[number]) => state.value.priceMin === r.min && state.value.max === r.max
const rangeLabel = (r: typeof PRICE_RANGES[number]) => (r.min === null ? t.value.panel.under(r.max!) : r.max === null ? t.value.panel.over(r.min) : `$${r.min}–$${r.max}`)
const pickRange = (r: typeof PRICE_RANGES[number]) => props.f.set(rangeOn(r) ? { desde: null, max: null } : { desde: r.min, max: r.max })
const priceChosen = computed(() => {
  const { priceMin: a, max: b } = state.value
  return a === null && b === null ? '' : a === null ? t.value.panel.under(b!) : b === null ? t.value.panel.over(a) : `$${a}–$${b}`
})
const pct = (n: number) => (locale.value === 'en' ? `${n}%` : `${n} %`)
const many = (names: string[]) => (names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0] ?? '')

const countActive = computed(() => props.f.items.value.length)
const moreOn = computed(() => [state.value.fresh, state.value.staff, state.value.corroborated, state.value.games && state.value.hideGames, !state.value.direct && state.value.directDefault, !!state.value.evidence.length].filter(Boolean).length)
</script>

<template>
  <form class="fp" :aria-label="t.panel.title" @submit.prevent="emit('close')">
    <header class="fp__head">
      <h3>{{ t.panel.title }}</h3>
      <button v-if="countActive" type="button" class="fp__link" @click="f.reset()">{{ t.panel.reset }}</button>
      <button type="button" class="fp__link fp__close" @click="emit('close')">{{ t.panel.close }}</button>
    </header>

    <div class="fp__body">
      <FilterGroup v-if="topics.length" :title="t.topics.aria" open :chosen="topics.find(x => x.value && x.value === state.topic)?.label">
        <FacetList name="fp-kind" single :rows="topics" :selected="[state.topic]" :limit="9" @pick="v => f.set({ tema: v || null })" />
      </FilterGroup>

      <FilterGroup v-if="cats.length > 1" :title="t.panel.category" open :chosen="state.category ? categoryLabel(state.category, locale) : ''">
        <FacetList
          name="fp-cat" :rows="cats" :selected="state.category ? [state.category] : []" :limit="6"
          @pick="v => f.set({ cat: state.category === v ? null : v })"
        />
        <NuxtLink v-if="catPage" :to="catPage" class="fp__page">{{ t.landing.pageOf(categoryLabel(state.category, locale)) }} <span aria-hidden="true">&rarr;</span></NuxtLink>
      </FilterGroup>

      <FilterGroup :title="t.panel.price" open :chosen="priceChosen">
        <div class="fp__chips">
          <button v-for="r in PRICE_RANGES" :key="`${r.min}-${r.max}`" type="button" class="opt" :aria-pressed="rangeOn(r)" @click="pickRange(r)">{{ rangeLabel(r) }}</button>
        </div>
        <div class="fp__prices">
          <label><span class="sr-only">{{ t.panel.from }}</span><input v-model="priceMin" class="field" type="number" min="0" step="any" inputmode="decimal" :placeholder="t.panel.min" @input="pushPrices"></label>
          <span aria-hidden="true">–</span>
          <label><span class="sr-only">{{ t.panel.to }}</span><input v-model="priceMax" class="field" type="number" min="0" step="any" inputmode="decimal" :placeholder="t.panel.max" @input="pushPrices"></label>
        </div>
      </FilterGroup>

      <FilterGroup :title="t.panel.minDepth" open :chosen="state.min ? t.panel.orMore(pct(state.min)) : ''">
        <div class="fp__chips">
          <button v-for="m in [25, 50, 75]" :key="m" type="button" class="opt" :aria-pressed="state.min === m" @click="f.set({ min: state.min === m ? null : m })">{{ t.panel.orMore(pct(m)) }}</button>
        </div>
      </FilterGroup>

      <FilterGroup v-if="tags.length > 1" :title="t.panel.product" :chosen="many(state.tags.map(x => tagLabel(x, locale)))">
        <FacetList name="fp-tag" :rows="tags" :selected="state.tags" :find="t.panel.findProduct" @pick="v => f.toggleIn('etiqueta', state.tags, v)" />
      </FilterGroup>

      <FilterGroup v-if="brands.length > 1" :title="t.panel.brand" :chosen="many(state.brands)">
        <FacetList name="fp-brand" :rows="brands" :selected="state.brands" :find="t.panel.findBrand" @pick="v => f.toggleIn('marca', state.brands, v)" />
      </FilterGroup>

      <FilterGroup v-if="stores.length > 1" :title="t.panel.store" :chosen="many(state.stores)">
        <FacetList name="fp-store" :rows="stores" :selected="state.stores" :find="t.panel.findStore" @pick="v => f.toggleIn('tienda', state.stores, v)" />
        <NuxtLink v-if="storePage" :to="storePage" class="fp__page">{{ t.landing.pageOf(state.stores[0]!) }} <span aria-hidden="true">&rarr;</span></NuxtLink>
      </FilterGroup>

      <FilterGroup :title="t.panel.also" :chosen="moreOn ? String(moreOn) : ''">
        <label v-if="o.middlemanCount || !state.direct" class="fc">
          <input type="checkbox" :checked="!state.direct" @change="f.toggleMiddlemen()">
          <span>{{ t.explorer.middlemen }}<small>{{ t.explorer.middleNote }}</small></span><span class="fc__n">{{ o.middlemanCount }}</span>
        </label>
        <label v-if="state.hideGames && (o.gamesCount || state.games)" class="fc">
          <input type="checkbox" :checked="state.games" @change="f.set({ juegos: state.games ? null : '1' })">
          <span>{{ t.panel.games }}</span><span class="fc__n">{{ o.gamesCount }}</span>
        </label>
        <label v-if="o.showFresh || state.fresh" class="fc">
          <input type="checkbox" :checked="state.fresh" @change="f.set({ nuevas: state.fresh ? null : '1' })">
          <span>{{ t.panel.fresh }}</span><span class="fc__n">{{ o.freshCount }}</span>
        </label>
        <label v-if="o.staffCount || state.staff" class="fc">
          <input type="checkbox" :checked="state.staff" @change="f.set({ elegida: state.staff ? null : '1' })">
          <span>{{ t.panel.staff }}</span><span class="fc__n">{{ o.staffCount }}</span>
        </label>
        <label v-if="o.corroboratedCount || state.corroborated" class="fc">
          <input type="checkbox" :checked="state.corroborated" @change="f.set({ corroborada: state.corroborated ? null : '1' })">
          <span>{{ t.panel.corroborated }}</span><span class="fc__n">{{ o.corroboratedCount }}</span>
        </label>
        <template v-if="o.evidence.length > 1 || state.evidence.length">
          <p class="fp__sub">{{ t.panel.evidence }}</p>
          <label v-for="e in o.evidence" :key="e.key" class="fc">
            <input type="checkbox" :checked="state.evidence.includes(e.key)" @change="f.toggleIn('evidencia', state.evidence, e.key)">
            <span>{{ e.label }}</span><span class="fc__n">{{ e.count }}</span>
          </label>
        </template>
      </FilterGroup>
    </div>

    <footer class="fp__foot">
      <button type="submit" class="go fp__apply">{{ t.panel.apply(resultCount) }}</button>
    </footer>
  </form>
</template>

<style scoped>
.fp { display: flex; flex-direction: column; min-height: 0; font-size: 0.8125rem; }
.fp__head { display: flex; align-items: center; gap: 14px; min-height: 38px; border-bottom: 1px solid var(--fg-primary); }
.fp__head h3 { margin: 0 auto 0 0; font-size: 0.9375rem; font-weight: 600; }
.fp__link { border: 0; background: none; padding: 4px 0; font: inherit; font-weight: 600; color: var(--link-fg); cursor: pointer; }
.fp__link:hover { text-decoration: underline; text-underline-offset: 3px; }
.fp__close, .fp__foot { display: none; }

.fp__chips { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.opt { min-height: 32px; padding: 0 8px; border: 1px solid var(--border-strong); background: none; font: inherit; color: var(--fg-primary); cursor: pointer; transition: background-color 120ms, color 120ms; }
.opt:hover { border-color: var(--fg-primary); }
.opt[aria-pressed="true"] { background: var(--fg-primary); border-color: var(--fg-primary); color: var(--bg-canvas); }
.fp__prices { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 6px; margin-top: 8px; }
.fp__prices .field { width: 100%; height: 32px; font-size: 0.8125rem; appearance: textfield; -moz-appearance: textfield; }
.fp__prices .field::-webkit-inner-spin-button { display: none; }
.fp__page { display: block; padding: 6px 0 0; font-weight: 600; color: var(--link-fg); text-decoration: none; }
.fp__page:hover { text-decoration: underline; text-underline-offset: 3px; }
.fp__sub { margin: 10px 0 2px; color: var(--fg-secondary); }

.fc { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: 9px; padding: 6px 0; line-height: 1.35; cursor: pointer; }
.fc:hover { color: var(--link-fg); }
.fc input { width: 15px; height: 15px; margin: 1px 0 0; accent-color: var(--accent-lead); }
.fc small { display: block; font-size: 0.75rem; color: var(--fg-muted); }
.fc__n { font-size: 0.75rem; color: var(--fg-muted); font-variant-numeric: tabular-nums; }

/* Same breakpoint as DealExplorer: the panel becomes a drawer. */
@media (max-width: 1100px) {
  .fp { height: 100%; padding: 6px 16px 0; font-size: 0.9375rem; }
  .fp__body { flex: 1 1 auto; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; }
  .fp__close { display: block; }
  .opt, .fp__prices .field { min-height: 42px; }
  .fp__foot { display: flex; padding: 12px 0 max(12px, env(safe-area-inset-bottom)); border-top: 1px solid var(--fg-primary); background: var(--bg-canvas); }
  .fp__apply { flex: 1; min-height: 46px; border: 0; font: inherit; font-weight: 600; text-align: center; cursor: pointer; }
}
</style>
