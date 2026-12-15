<script setup lang="ts">
// One section of the filter panel: a heading that opens and closes it, with the current
// choice readable while it is closed.
const props = defineProps<{ title: string; chosen?: string; open?: boolean }>()
const shown = ref(!!props.open)
const id = useId()
</script>

<template>
  <section class="fg">
    <h4 class="fg__h">
      <button type="button" class="fg__btn" :aria-expanded="shown" :aria-controls="id" @click="shown = !shown">
        <span>{{ title }}</span>
        <span v-if="chosen && !shown" class="fg__chosen">{{ chosen }}</span>
        <svg class="fg__icon" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
      </button>
    </h4>
    <div :id="id" class="fg__wrap" :class="{ 'is-open': shown }" :inert="!shown">
      <div class="fg__body"><slot /></div>
    </div>
  </section>
</template>

<style scoped>
.fg { border-bottom: 1px solid var(--border); }
.fg__h { margin: 0; font: inherit; }
.fg__btn { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 42px; padding: 0; border: 0; background: none; font: inherit; font-size: 0.875rem; font-weight: 600; color: var(--fg-primary); text-align: left; cursor: pointer; }
.fg__btn:hover { color: var(--link-fg); }
.fg__chosen { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; font-weight: 400; font-size: 0.8125rem; color: var(--accent-lead); }
.fg__icon { flex: none; width: 12px; height: 12px; margin-left: auto; transition: transform 160ms ease-out; }
.fg__chosen + .fg__icon { margin-left: 0; }
.fg__btn[aria-expanded="true"] .fg__icon { transform: rotate(180deg); }
.fg__wrap { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 180ms ease-out; }
.fg__wrap.is-open { grid-template-rows: 1fr; }
.fg__body { min-height: 0; overflow: hidden; margin: 0 -4px; padding: 0 4px; }
.fg__wrap.is-open .fg__body { padding-bottom: 12px; }
@media (prefers-reduced-motion: reduce) { .fg__wrap, .fg__icon { transition: none; } }
</style>
