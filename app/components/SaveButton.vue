<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'

// The bookmark on a find. Filled when saved; the state is also in aria-pressed
// and the label, so it never depends on colour.
const props = defineProps<{ deal: DealView }>()
const { t } = useLang()
const saved = useSaved()
const on = computed(() => saved.has(props.deal.id))
</script>

<template>
  <button
    type="button" class="sv" :aria-pressed="on"
    :aria-label="on ? t.saved.remove(deal.title) : t.saved.add(deal.title)" @click="saved.toggle(deal)"
  >
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M1 1h12v15.5l-6-4.6-6 4.6z" /></svg>
  </button>
</template>

<style scoped>
.sv { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 0; background: var(--bg-canvas); color: var(--fg-primary); cursor: pointer; }
.sv path { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: miter; }
.sv:hover { color: var(--accent-lead); }
.sv[aria-pressed="true"] { color: var(--accent-lead); }
.sv[aria-pressed="true"] path { fill: currentColor; }
</style>
