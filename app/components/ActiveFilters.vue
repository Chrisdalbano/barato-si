<script setup lang="ts">
import type { ActiveItem, QueryPatch } from '~/utils/filters'

// The narrowings in force, as plain removable text above the results.
defineProps<{ items: ActiveItem[] }>()
const emit = defineEmits<{ remove: [patch: QueryPatch]; clear: [] }>()
const { t } = useLang()
</script>

<template>
  <div v-auto-animate="{ duration: 160 }" class="af">
    <h3 v-if="items.length" class="sr-only">{{ t.active.heading }}</h3>
    <button v-for="item in items" :key="item.id" type="button" class="af__item" @click="emit('remove', item.patch)">
      <span class="sr-only">{{ t.active.remove }}: </span>{{ item.label }} <span class="af__x" aria-hidden="true">&times;</span>
    </button>
    <button v-if="items.length" key="clear" type="button" class="af__clear" @click="emit('clear')">{{ t.active.clear }}</button>
  </div>
</template>

<style scoped>
.af { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; font-size: 0.8125rem; }
.af button { border: 0; background: none; padding: 4px 0; font: inherit; color: var(--fg-primary); cursor: pointer; text-align: left; }
.af__item { text-decoration: underline; text-decoration-color: var(--border-strong); text-underline-offset: 3px; overflow-wrap: anywhere; }
.af__item:hover { text-decoration-color: currentColor; color: var(--link-fg); }
.af__x { margin-left: 0.15em; color: var(--fg-muted); }
.af .af__clear { font-weight: 600; color: var(--link-fg); }
.af .af__clear:hover { text-decoration: underline; text-underline-offset: 3px; }
</style>
