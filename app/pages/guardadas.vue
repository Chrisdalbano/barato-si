<script setup lang="ts">
definePageMeta({ alias: ['/en/saved'] })

const { locale, t, lp } = useLang()
usePageSeo('guardadas')
// A private page with nothing in its HTML: no reason to index it.
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

const day = await useToday()
const saved = useSaved()
const out = useOutbound()
const ready = ref(false)
onMounted(() => { saved.read(); ready.value = true })

const rows = computed(() => saved.list.value.map((s) => {
  const today = day.value?.deals.find(d => d.id === s.id && d.currency === s.currency)
  const diff = today ? Math.round((today.price - s.price) * 100) / 100 : null
  return { s, today, diff, price: today?.price ?? s.price }
}))
const money = (v: number, currency: string) => formatPrice(v, currency, moneyDigits(v), locale.value)
</script>

<template>
  <div class="wrap">
    <header class="sh">
      <h1 class="sh__title">{{ t.saved.title }}</h1>
      <p class="sh__lede">{{ t.saved.lede }}</p>
      <p v-if="ready && saved.blocked.value" class="sh__lede" role="status">{{ t.saved.blocked }}</p>
    </header>

    <ul v-if="ready && rows.length" class="sl">
      <li v-for="{ s, today, diff, price } in rows" :key="s.id" class="sl__row">
        <a class="sl__pic" :href="out.href(s)" :rel="out.rel(s)" target="_blank" tabindex="-1" aria-hidden="true">
          <DealImage :src="s.image" :alt="s.title" :mark="s.store" />
        </a>
        <div class="sl__body">
          <p class="sl__store">{{ s.store }}</p>
          <h2 class="sl__title"><a :href="out.href(s)" :rel="out.rel(s)" target="_blank">{{ s.title }}</a></h2>
          <p class="sl__then">{{ t.saved.savedAt(money(s.price, s.currency), formatDayMonth(s.savedAt, locale)) }}</p>
        </div>
        <div class="sl__now">
          <strong :class="{ 'is-gone': !today }">{{ money(price, s.currency) }}</strong>
          <p v-if="diff === null">{{ t.saved.gone }}</p>
          <p v-else-if="diff === 0">{{ t.saved.same }}</p>
          <p v-else-if="diff < 0" class="is-down">{{ t.saved.down(money(-diff, s.currency)) }}</p>
          <p v-else>{{ t.saved.up(money(diff, s.currency)) }}</p>
        </div>
        <button type="button" class="seg sl__rm" :aria-label="t.saved.remove(s.title)" @click="saved.remove(s.id)">{{ t.saved.removeShort }}</button>
      </li>
    </ul>
    <section v-else-if="ready" class="sh__empty">
      <p class="sh__big">{{ t.saved.empty }}</p>
      <p>{{ t.saved.emptyBody }}</p>
      <p><NuxtLink :to="lp('/')" class="go">{{ t.saved.back }}</NuxtLink></p>
    </section>
  </div>
</template>

<style scoped>
.sh { padding: clamp(18px, 2.4vw, 32px) 0 16px; border-bottom: 2px solid var(--fg-primary); }
.sh__title { margin: 0 0 6px; font-size: clamp(1.75rem, 3.6vw, 3rem); line-height: 1.02; font-weight: 700; letter-spacing: -0.04em; }
.sh__lede { margin: 0; font-size: 0.9375rem; color: var(--fg-secondary); }
.sh__empty { padding: clamp(28px, 4vw, 56px) 0; color: var(--fg-secondary); }
.sh__empty p { margin: 0 0 16px; max-width: 52ch; }
.sh__empty .sh__big { margin-bottom: 4px; font-size: 1.375rem; font-weight: 600; letter-spacing: -0.02em; color: var(--fg-primary); }
.sl { margin: 0; padding: 0; list-style: none; }
.sl__row { display: grid; grid-template-columns: 6rem minmax(0, 1fr) minmax(10rem, 16rem) auto; gap: 8px 24px; align-items: center; padding: 14px 0; border-bottom: 1px solid var(--border); }
.sl p { margin: 0; }
.sl__pic { text-decoration: none; }
.sl__store, .sl__then { font-size: 0.8125rem; color: var(--fg-secondary); }
.sl__title { margin: 2px 0; font-size: 1rem; line-height: 1.3; font-weight: 500; overflow-wrap: anywhere; }
.sl__title a { color: var(--fg-primary); text-decoration: none; }
.sl__title a:hover { text-decoration: underline; text-underline-offset: 3px; }
.sl__now { font-size: 0.8125rem; line-height: 1.35; color: var(--fg-secondary); font-variant-numeric: tabular-nums; }
.sl__now strong { display: block; font-size: 1.375rem; line-height: 1.2; letter-spacing: -0.03em; color: var(--fg-primary); }
.sl__now strong.is-gone { color: var(--fg-muted); font-weight: 500; }
.sl__now .is-down { font-weight: 600; color: var(--pct-3); }
@media (max-width: 760px) {
  .sl__row { grid-template-columns: 4.5rem minmax(0, 1fr) auto; gap: 8px 14px; align-items: start; }
  .sl__pic { grid-row: span 2; }
  .sl__body { grid-column: 2 / -1; }
}
</style>
