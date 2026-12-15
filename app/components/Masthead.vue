<script setup lang="ts">
import type { DayView } from '~/composables/useDeals'

// The home page title says what the page is in the reader's language; the name
// and its pun stay in the header and the footer. One line of facts: how many
// finds, and how old the list is. The prerendered time is absolute (UTC); after
// mount it becomes an age, in the same fixed-height line.
const props = defineProps<{ day: DayView | null | undefined }>()
const { locale, t } = useLang()
const now = ref<number | null>(null)
onMounted(() => { now.value = Date.now() })
const age = computed(() => {
  const at = props.day?.generatedAt
  if (!at) return ''
  return now.value === null ? formatGenerated(at, locale.value) : formatAgo(at, now.value, locale.value)
})
</script>

<template>
  <header class="mast">
    <h1 class="mast__title">{{ t.masthead.title }}</h1>
    <p class="mast__lede">{{ t.masthead.lede }}</p>
    <p v-if="day" class="mast__facts">
      <span>{{ t.masthead.finds(formatNumber(day.deals.length, locale)) }}</span>
      <span>{{ t.masthead.updated }} <time :datetime="day.generatedAt" :title="formatGenerated(day.generatedAt, locale)">{{ age }}</time></span>
    </p>
  </header>
</template>

<style scoped>
.mast { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 40px; align-items: end; padding: clamp(18px, 2.4vw, 32px) 0 clamp(8px, 1vw, 14px); }
.mast__title { grid-column: 1 / -1; margin: 0; font-size: clamp(1.75rem, 3.1vw, 2.75rem); line-height: 1.02; font-weight: 700; letter-spacing: -0.04em; text-wrap: balance; color: var(--fg-primary); }
.mast__lede { margin: 0; max-width: 62ch; font-size: 0.9375rem; line-height: 1.4; color: var(--fg-secondary); }
.mast__facts { display: flex; flex-wrap: wrap; gap: 2px 18px; margin: 0; font-size: 0.8125rem; line-height: 1.4; color: var(--fg-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.mast__facts span:first-child { font-weight: 600; color: var(--fg-primary); }
@media (max-width: 760px) { .mast { grid-template-columns: minmax(0, 1fr); } .mast__facts { min-height: 1.4em; } }
</style>
