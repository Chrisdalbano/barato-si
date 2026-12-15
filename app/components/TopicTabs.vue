<script setup lang="ts">
import type { DealView } from '~/composables/useDeals'
import { topicHref, topicName, topicTabs } from '~/utils/topics'

// The kinds of finds, under the title on the home page, on /errores and on every
// topic page, so moving between them reads as one board. Real links to real
// pages. A kind with nothing today is not offered, except price errors: its
// page always exists and says when there are none.
const props = defineProps<{ deals: readonly DealView[]; current: string }>()
const { locale, t, lp } = useLang()
const tabs = computed(() => [
  { id: 'todo', label: t.value.topics.all, to: lp('/'), n: null as number | null },
  ...topicTabs(props.deals).map(x => ({ id: x.topic.id as string, label: topicName(x.topic, locale.value), to: topicHref(x.topic, locale.value), n: x.count as number | null })),
])
</script>

<template>
  <nav class="tt" :aria-label="t.topics.aria">
    <NuxtLink v-for="x in tabs" :key="x.id" :to="x.to" class="tt__tab" :aria-current="x.id === current ? 'page' : undefined">
      {{ x.label }}<span v-if="x.n !== null" class="tt__n">{{ x.n }}</span>
    </NuxtLink>
  </nav>
</template>

<style scoped>
.tt { display: flex; gap: clamp(16px, 2vw, 28px); overflow-x: auto; scrollbar-width: none; border-bottom: 2px solid var(--fg-primary); }
.tt::-webkit-scrollbar { display: none; }
.tt__tab { flex: none; padding: 11px 0 9px; border-bottom: 3px solid transparent; font-size: 1rem; font-weight: 600; letter-spacing: -0.01em; color: var(--fg-secondary); text-decoration: none; white-space: nowrap; }
.tt__tab:hover { color: var(--fg-primary); }
.tt__tab[aria-current="page"] { color: var(--fg-primary); border-bottom-color: var(--accent-lead); }
.tt__tab:focus-visible { outline-offset: -2px; }
.tt__n { margin-left: 0.4em; font-size: 0.8125rem; font-weight: 400; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
</style>
