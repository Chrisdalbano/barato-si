<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'
import { dealAnchor } from '~~/lib/landing'
import { tagLabel } from '~/utils/search'

// One cell of the grid: picture, title, the price against its reference with the
// evidence named, and the way out. Same honesty as the table, more picture.
const props = defineProps<{ deal: DealView; now: number }>()
const strength = computed(() => strengthOf(props.deal))
const digits = computed(() => moneyDigits(props.deal.price, props.deal.reference?.price))
const depth = computed(() => { const v = depthOf(props.deal); return v !== null && v > 0 ? v : null })
// A saving is only claimed against a price somebody observed. Against the seller's
// own list price the card shows the figure and says who set it, nothing more.
const usual = computed(() => (props.deal.reference && props.deal.reference.price > props.deal.price ? props.deal.reference.price : null))
const saving = computed(() => (usual.value !== null && strength.value !== 'debil' ? usual.value - props.deal.price : null))
const { locale, t, lp } = useLang()
const out = useOutbound()
const href = computed(() => out.href(props.deal))
const rel = computed(() => out.rel(props.deal))
const landing = useLandingLinks()
const catHref = computed(() => landing.categoryHref(props.deal))
const storeHref = computed(() => landing.storeHref(props.deal))
const tags = computed(() => (props.deal.tags ?? []).slice(0, 2))
const tagTo = (id: string) => ({ path: lp('/'), query: { etiqueta: id } })
</script>

<template>
  <article :id="dealAnchor(deal.id)" class="card">
    <a class="card__pic" :href="href" :rel="rel" target="_blank" tabindex="-1" aria-hidden="true">
      <DealImage :src="deal.image" :fallback="deal.imageFallback" :alt="deal.title" :mark="storeMark(deal)" />
      <span v-if="depth !== null" class="pct card__pct" :class="pctClass(deal)">{{ formatDiscount(depth, locale) }}</span>
    </a>
    <SaveButton class="card__save" :deal="deal" />
    <div class="card__body">
      <p class="card__line">
        <span class="card__who">
          <NuxtLink v-if="storeHref" :to="storeHref" class="card__tax">{{ deal.store }}</NuxtLink><template v-else>{{ deal.store }}</template>
          <template v-for="id in tags" :key="id"> · <NuxtLink :to="tagTo(id)" class="card__tax">{{ tagLabel(id, locale) }}</NuxtLink></template>
          <template v-if="!tags.length && catHref && deal.category"> · <NuxtLink :to="catHref" class="card__tax">{{ categoryLabel(deal.category, locale) }}</NuxtLink></template>
        </span>
        <span class="card__age"><time :datetime="deal.publishedAt">{{ formatAgeShort(deal.publishedAt, now) }}</time></span>
      </p>
      <p v-if="deal.flag === 'error-probable'" class="flag flag--posible-error card__flag">{{ flagLabel(deal.flag, locale) }}</p>
      <h3 class="card__title">
        <a :href="href" :rel="rel" target="_blank">{{ deal.title }}</a>
      </h3>
      <p class="card__price">
        <strong>{{ formatPrice(deal.price, deal.currency, digits, locale) }}</strong>
        <span v-if="usual !== null" class="card__was"><span class="sr-only">{{ t.card.was }} </span><s>{{ formatMoney(usual, deal.currency, digits, locale) }}</s></span>
        <span v-if="saving !== null" class="card__cut">{{ t.card.save(formatMoney(saving, deal.currency, saving >= 20 ? 0 : 2, locale)) }}</span>
        <span v-if="depth !== null" class="sr-only">{{ formatDiscount(depth, locale) }}</span>
      </p>
      <p class="card__ref" :class="`evi--${strength}`">{{ evidenceLine(deal.reference, locale) }}</p>
      <SeriesDots :series="deal.series" :currency="deal.currency" />
      <p class="card__oracle">
        <OracleBadge :deal-id="deal.id" />
      </p>
      <div class="card__foot">
        <a class="card__go" :href="href" :rel="rel" target="_blank">
          {{ t.seeAt(deal.store) }}<span class="sr-only">{{ t.opens(hostOf(href)) }}</span> <span aria-hidden="true">&rarr;</span>
        </a>
        <DealCredit :deal="deal" />
        <ShareDeal :deal="deal" />
      </div>
    </div>
  </article>
</template>

<style scoped>
.card { position: relative; display: grid; grid-template-rows: auto 1fr; height: 100%; }
.card__save { position: absolute; top: 0; right: 0; z-index: 1; }
.card__pic { position: relative; display: block; text-decoration: none; }
.card__pct { position: absolute; top: 0; left: 0; z-index: 1; }
.card__body { display: grid; grid-auto-rows: auto; align-content: start; gap: 6px; padding: 12px 14px 14px; min-width: 0; }
.card__body > p { margin: 0; }
.card__line { display: flex; justify-content: space-between; gap: 8px; font-size: 0.75rem; color: var(--fg-secondary); }
.card__who { overflow-wrap: anywhere; }
.card__tax { color: inherit; text-decoration: underline; text-decoration-color: var(--border-strong); text-underline-offset: 3px; }
.card__tax:hover { color: var(--link-fg); text-decoration-color: currentColor; }
.card { scroll-margin-top: 48px; }
.card:target, .card.is-shared { outline: 2px solid var(--brand-cobalt); outline-offset: -2px; }
.card__age { font-family: var(--font-mono); color: var(--fg-muted); white-space: nowrap; }
.card__title {
  margin: 0; font-size: 0.9375rem; line-height: 1.3; font-weight: 500; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden;
}
.card__title a { color: var(--fg-primary); text-decoration: none; }
.card__pic :deep(img) { transition: transform 220ms ease-out; }
.card:hover .card__pic :deep(img) { transform: scale(1.03); }
@media (prefers-reduced-motion: reduce) { .card__pic :deep(img) { transition: none; } .card:hover .card__pic :deep(img) { transform: none; } }
.card__title a:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.card__price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; font-variant-numeric: tabular-nums; }
.card__price strong { font-size: 1.5rem; line-height: 1.15; font-weight: 700; letter-spacing: -0.035em; }
.card__was { font-size: 0.875rem; color: var(--fg-muted); }
.card__cut { font-size: 0.875rem; font-weight: 600; color: var(--pct-3); }
.card__ref { font-size: 0.75rem; line-height: 1.3; }
.card__oracle:empty { display: none; }
.card__foot { display: grid; justify-items: start; gap: 2px; padding-top: 6px; }
.card__go { font-size: 0.8125rem; font-weight: 600; color: var(--link-fg); text-decoration: none; overflow-wrap: anywhere; }
.card__go:hover { text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 540px) {
  .card__body { padding: 10px 10px 12px; }
  .card__price strong { font-size: 1.25rem; }
}
</style>
