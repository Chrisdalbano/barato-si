<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'
import { sortLabel, sortValue } from '~/utils/filters'
import { dealAnchor } from '~~/lib/landing'

// The index itself: search, sort and view above the results, the filters at the side
// (a drawer on phones), then the grid or the table. The only place where the list changes:
// kinds of finds are a filter here, not a second row of tabs.
const props = defineProps<{ deals: DealView[]; generatedAt: string; shownAbove?: string[]; hideGames?: boolean; directDefault?: boolean; ads?: boolean; title?: string }>()
const { locale, t } = useLang()
// The in-stream ad goes after this many rows (only on pages that ask for it).
const AD_AFTER = 12

const deals = computed(() => props.deals)
const f = useDealFilters(deals, computed(() => !!props.hideGames), computed(() => !!props.directDefault))
const state = f.state
const options = f.options

// What is already on the page above leaves the default view only. Any filter or
// sort shows the full matching set.
const above = computed(() => new Set(props.shownAbove ?? []))
const shown = computed(() => (f.active.value || !above.value.size ? f.results.value : f.results.value.filter(d => !above.value.has(d.id))))

// On demand: a screenful or two at a time, the next ones as the reader gets near them, with
// placeholders holding their place. After a few automatic loads it asks, so the footer stays
// reachable. Any change of state starts again at the first.
const CHUNK = 24
const AUTO = 4
const limit = ref(CHUNK)
const auto = ref(0)
const top = ref<HTMLElement | null>(null)
watch(() => JSON.stringify({ ...state.value, view: 0 }), () => {
  limit.value = CHUNK
  auto.value = 0
  reveal()
  // Filtering from far down the list: bring the first results back into view.
  if (top.value && top.value.getBoundingClientRect().top < 0) top.value.scrollIntoView({ block: 'start' })
})
const visible = computed(() => shown.value.slice(0, limit.value))
const remaining = computed(() => Math.max(0, shown.value.length - limit.value))
const next = ref<HTMLElement | null>(null)
let watcher: IntersectionObserver | undefined
function more(byHand = false) {
  limit.value += CHUNK
  auto.value = byHand ? 0 : auto.value + 1
}
onMounted(() => {
  watcher = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting) && remaining.value && auto.value < AUTO) more()
  }, { rootMargin: '500px 0px' })
  // Observed again after each load: an observer only reports changes, and a short page
  // can leave the placeholder in view the whole time.
  watch([next, limit], ([el]) => { watcher!.disconnect(); if (el) nextTick(() => requestAnimationFrame(() => { if (next.value) watcher!.observe(next.value) })) }, { immediate: true })
})
onUnmounted(() => watcher?.disconnect())

// The panel scrolls with the page and sticks once its end is visible: no scrollbar of its own.
const { open, panel, trigger, show, hide, onKeydown } = useDrawer()
const stick = ref(12)
let sizes: ResizeObserver | undefined
const place = () => { if (panel.value) stick.value = Math.min(12, window.innerHeight - panel.value.offsetHeight - 12) }
onMounted(() => {
  sizes = new ResizeObserver(place)
  if (panel.value) sizes.observe(panel.value)
  window.addEventListener('resize', place, { passive: true })
})
onUnmounted(() => { sizes?.disconnect(); window.removeEventListener('resize', place) })

// A shared link (#d-<id>, see ShareDeal) may point past the first chunk: show
// enough rows to include it, then bring it into view. After mount only, so the
// prerendered HTML is the same for everyone. Hydration then reads the query and
// the state change resets the chunk, so the hash stays pending (re-applied after
// any reset) until the reader first touches the page.
const route = useRoute()
let pendingHash = ''
function reveal() {
  if (!pendingHash) return
  const at = shown.value.findIndex(d => dealAnchor(d.id) === pendingHash)
  if (at < 0) return
  if (at >= limit.value) limit.value = (Math.floor(at / CHUNK) + 1) * CHUNK
  const id = pendingHash
  nextTick(() => {
    const el = pendingHash ? document.getElementById(id) : null
    if (!el) return
    // :target does not match a row that did not exist when the hash was applied.
    document.querySelectorAll('.is-shared').forEach(n => n.classList.remove('is-shared'))
    el.classList.add('is-shared')
    el.scrollIntoView({ block: 'center' })
  })
}
function settle() { pendingHash = '' }
// During hydration both location.hash and the router's hash can still read empty;
// the navigation entry keeps the URL the reader actually opened.
function openedHash(): string {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  // Only for the page the reader opened, not one reached later inside the app.
  const opened = nav ? new URL(nav.name) : null
  const fromNav = opened && opened.pathname === location.pathname ? opened.hash : ''
  return decodeURIComponent((location.hash || route.hash || fromNav).slice(1))
}
function onHash() {
  const hash = decodeURIComponent(location.hash.slice(1))
  if (hash.startsWith('d-')) { pendingHash = hash; reveal() }
}
onMounted(() => {
  window.addEventListener('hashchange', onHash)
  const hash = openedHash()
  if (!hash.startsWith('d-')) return
  pendingHash = hash
  document.addEventListener('pointerdown', settle, { once: true, capture: true })
  document.addEventListener('keydown', settle, { once: true, capture: true })
  reveal()
})
onUnmounted(() => {
  window.removeEventListener('hashchange', onHash)
  document.removeEventListener('pointerdown', settle, { capture: true })
  document.removeEventListener('keydown', settle, { capture: true })
})
watch(shown, () => reveal())

// Ages are measured from generation time in the prerendered HTML, then from the
// reader's clock once the page is live.
const now = ref(Date.parse(props.generatedAt) || 0)
onMounted(() => { now.value = Date.now() })

// A column sort the control does not list still shows as the current order.
const currentSort = computed(() => sortValue(state.value))
const extraSort = computed(() => (options.value.sorts.some(o => o.value === currentSort.value) ? null : { value: currentSort.value, label: sortLabel(state.value, locale.value) }))

</script>

<template>
  <section id="ofertas" class="ex" aria-labelledby="ex-title">
    <h2 id="ex-title" class="sr-only">{{ title ?? t.explorer.title }}</h2>
    <div class="ex__layout">
      <Transition name="scrim"><div v-if="open" class="ex__scrim" aria-hidden="true" @click="hide" /></Transition>
      <aside
        ref="panel" class="ex__panel" :class="{ 'is-open': open }" tabindex="-1" :style="{ '--stick': `${stick}px` }"
        :role="open ? 'dialog' : undefined" :aria-modal="open ? 'true' : undefined" :aria-label="open ? t.explorer.filters : undefined"
        @keydown="onKeydown"
      >
        <FilterPanel :f="f" :result-count="shown.length" @close="hide" />
      </aside>

      <div ref="top" class="ex__main">
        <form class="bar" role="search" @submit.prevent>
          <SearchBox :deals="deals" :text="state.text" :hide-games="state.hideGames" :direct-default="state.directDefault" @search="f.set" />
          <label class="bar__sort">
            <span class="sr-only">{{ t.explorer.sort }}</span>
            <select class="field" :value="currentSort" @change="f.setSort(($event.target as HTMLSelectElement).value)">
              <option v-for="o in options.sorts" :key="o.value" :value="o.value">{{ o.label }}</option>
              <option v-if="extraSort" :value="extraSort.value">{{ extraSort.label }}</option>
            </select>
          </label>
          <div class="bar__view" role="group" :aria-label="t.explorer.view">
            <button type="button" class="seg" :aria-pressed="state.view === 'cuadricula'" @click="f.set({ vista: null })">{{ t.explorer.grid }}</button>
            <button type="button" class="seg" :aria-pressed="state.view === 'tabla'" @click="f.set({ vista: 'tabla' })">{{ t.explorer.table }}</button>
          </div>
          <button ref="trigger" type="button" class="seg bar__filters" :aria-expanded="open" @click="show">
            {{ t.explorer.filters }}<span v-if="f.items.value.length"> ({{ f.items.value.length }})</span>
          </button>
        </form>

        <div class="ex__status">
          <p class="ex__count" aria-live="polite">{{ plural(shown.length, ...t.stores.finds, locale) }}</p>
          <ActiveFilters :items="f.items.value" @remove="f.set" @clear="f.reset" />
          <button v-if="f.items.value.length && state.direct && options.middlemanCount" type="button" class="ex__wider" @click="f.toggleMiddlemen()">{{ t.explorer.wider(options.middlemanCount) }}</button>
        </div>

        <DealGrid v-if="state.view === 'cuadricula' && visible.length" :deals="visible" :now="now" :ad-after="ads ? AD_AFTER : undefined" />
        <DealTable
          v-else-if="state.view === 'tabla' && visible.length" :deals="visible" :all="deals" :now="now" :sort="state.sort" :dir="state.dir"
          :ad-after="ads ? AD_AFTER : undefined"
          @sort="f.sortBy"
        />

        <div v-if="remaining" ref="next" class="ex__next">
          <DealSkeleton v-if="auto < AUTO" :count="Math.min(state.view === 'tabla' ? 6 : 8, remaining)" :table="state.view === 'tabla'" />
          <button type="button" class="seg ex__more" @click="more(true)">{{ t.explorer.showMore(Math.min(CHUNK, remaining)) }}</button>
        </div>
        <p v-else-if="shown.length" class="ex__end">
          <span>{{ t.explorer.end }}</span>
          <span><span class="pct pct--t3">{{ formatDiscount(50, locale) }}</span> {{ t.explorer.legend }}</span>
          <span><span class="pct pct--t3 pct--claim">{{ formatDiscount(50, locale) }}</span> {{ t.explorer.legendClaim }}</span>
          <span>{{ t.explorer.confirm }}</span>
        </p>

        <div v-if="!shown.length" class="ex__empty">
          <template v-if="deals.length && f.active.value">
            <p>{{ t.explorer.nothing }}</p>
            <button type="button" class="seg" @click="f.reset()">{{ t.explorer.reset }}</button>
          </template>
          <p v-else-if="deals.length">{{ t.explorer.noMore }}</p>
          <p v-else>{{ t.explorer.dayNothing }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ex { border-top: 2px solid var(--fg-primary); padding-top: 10px; }
.ex__layout { display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); gap: 0 32px; align-items: start; }
.ex__panel { position: sticky; top: var(--stick, 12px); outline: none; }
.ex__main { min-width: 0; min-height: 100dvh; scroll-margin-top: 0; }

/* Search stays at hand while the list scrolls. */
.bar { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; padding: 4px 0 8px; background: var(--bg-canvas); }
.bar__sort select { height: 42px; max-width: 13.5rem; padding-right: 24px; text-overflow: ellipsis; font-size: 0.875rem; }
.bar__view { display: flex; }
.bar .seg { height: 42px; }
.bar__filters { display: none; }

.ex__status { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 18px; min-height: 36px; padding-bottom: 4px; }
.ex__count { margin: 0; font-size: 0.875rem; font-weight: 600; font-variant-numeric: tabular-nums; }

.ex__wider { padding: 4px 0; border: 0; background: none; font: inherit; font-size: 0.8125rem; font-weight: 600; color: var(--link-fg); text-align: left; cursor: pointer; }
.ex__wider:hover { text-decoration: underline; text-underline-offset: 3px; }

.ex__next { display: grid; justify-items: start; }
.ex__next .sk { width: 100%; }
.ex__more { margin-top: 18px; min-width: 14rem; }
.ex__end { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0; padding: 18px 0 0; font-size: 0.75rem; color: var(--fg-muted); }
.ex__end .pct { font-size: 0.6875rem; padding: 3px 5px; }
.ex__empty { padding: 32px 0; border-top: 1px solid var(--border); color: var(--fg-secondary); }
.ex__empty p { margin: 0 0 12px; font-size: 1.0625rem; color: var(--fg-primary); }
.ex__scrim { display: none; }

/* Drawer: the same panel, off to the side until asked for. */
@media (max-width: 1100px) {
  .ex__layout { grid-template-columns: minmax(0, 1fr); }
  .ex__panel {
    position: fixed; z-index: 30; top: 0; right: 0; bottom: 0; width: min(100%, 26rem);
    background: var(--bg-canvas); border-left: 1px solid var(--fg-primary);
    transform: translateX(100%); visibility: hidden; transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 220ms;
  }
  .ex__panel.is-open { transform: none; visibility: visible; transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1); }
  .ex__scrim { display: block; position: fixed; z-index: 29; inset: 0; background: var(--fg-primary); opacity: 0.35; }
  .scrim-enter-active, .scrim-leave-active { transition: opacity 200ms; }
  .scrim-enter-from, .scrim-leave-to { opacity: 0; }
  .bar__filters { display: block; }
}
@media (max-width: 640px) {
  .bar__sort { flex: 1 1 8rem; min-width: 0; }
  .bar__sort select { width: 100%; max-width: none; }
  .bar__view { display: none; }
  .bar__filters { flex: 1 1 8rem; }
}
@media (prefers-reduced-motion: reduce) {
  .ex__panel, .ex__panel.is-open, .scrim-enter-active, .scrim-leave-active { transition: none; }
}
</style>
