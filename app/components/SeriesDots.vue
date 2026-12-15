<script setup lang="ts">
// Our own observed prices for a product, one dot per day we saw it. Dots and no
// line: a day without a dot is a day we did not look, and a line would invent it.
const props = defineProps<{ series?: { d: string; p: number }[]; currency: string }>()
const { locale, t } = useLang()
const W = 132
const H = 26
const view = computed(() => {
  const rows = props.series ?? []
  if (rows.length < 3) return null
  const at = rows.map(r => Date.parse(`${r.d}T12:00:00Z`))
  const prices = rows.map(r => r.p)
  const low = Math.min(...prices), high = Math.max(...prices)
  const t0 = at[0]!, span = at.at(-1)! - t0
  if (!(high > low) || !(span > 0)) return null
  const digits = moneyDigits(low, high)
  const label = t.value.card.seen(rows.length, formatMoney(low, props.currency, digits, locale.value), formatMoney(high, props.currency, digits, locale.value))
  return {
    label, lowest: prices.at(-1)! <= low,
    dots: rows.map((r, i) => ({ x: 3 + ((at[i]! - t0) / span) * (W - 7), y: 3 + (1 - (r.p - low) / (high - low)) * (H - 7), last: i === rows.length - 1 })),
  }
})
</script>

<template>
  <div v-if="view" class="sd">
    <svg :width="W" :height="H" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="view.label">
      <title>{{ view.label }}</title>
      <circle v-for="(d, i) in view.dots" :key="i" :cx="d.x" :cy="d.y" :r="d.last ? 3 : 1.75" :class="{ 'is-now': d.last }" />
    </svg>
    <span v-if="view.lowest" class="sd__low">{{ t.card.lowest }}</span>
  </div>
</template>

<style scoped>
.sd { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; font-size: 0.75rem; font-weight: 600; color: var(--accent-lead); }
.sd svg { display: block; max-width: 100%; }
.sd circle { fill: var(--fg-muted); }
.sd circle.is-now { fill: var(--accent-lead); }
</style>
