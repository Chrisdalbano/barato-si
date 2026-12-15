<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'
import type { HighlightsFile } from '~/utils/extras'

// The pipeline's picks for today (highlights.json), one carousel per slot. A slot
// whose deals are not in today's file is skipped; with no slots, nothing renders.
const props = defineProps<{ highlights: HighlightsFile | null | undefined; deals: DealView[] }>()
const { locale, t } = useLang()

const byId = computed(() => new Map(props.deals.map(d => [d.id, d])))
const rows = computed(() => (props.highlights?.slots ?? []).flatMap((slot) => {
  const items = slot.dealIds.map(id => byId.value.get(id)).filter((d): d is DealView => !!d)
  if (!items.length) return []
  const en = locale.value === 'en'
  return [{ id: slot.id, title: en ? slot.titleEn : slot.titleEs, note: en ? slot.noteEn : slot.noteEs, items }]
}))
</script>

<template>
  <section v-if="rows.length" class="hl" aria-labelledby="hl-title">
    <h2 id="hl-title" class="hl__title">{{ t.promos.title }}</h2>
    <PromoCarousel v-for="r in rows" :id="r.id" :key="r.id" :title="r.title" :note="r.note" :items="r.items" />
  </section>
</template>

<style scoped>
.hl { padding: clamp(16px, 2.5vw, 28px) 0 clamp(20px, 3vw, 32px); border-top: 2px solid var(--fg-primary); }
.hl__title { margin: 0 0 4px; font-size: clamp(1.375rem, 2.4vw, 1.75rem); letter-spacing: -0.025em; font-weight: 600; }
</style>
