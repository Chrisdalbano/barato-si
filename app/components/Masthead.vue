<script setup lang="ts">
import type { DayView } from '~/composables/useDeals'

// The prerendered time is absolute (UTC); after mount it becomes an age, in the same line.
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
  <PageHead :title="t.masthead.title" :lede="t.masthead.lede">
    <template v-if="day">{{ t.masthead.updated }} <time :datetime="day.generatedAt" :title="formatGenerated(day.generatedAt, locale)">{{ age }}</time></template>
  </PageHead>
</template>
