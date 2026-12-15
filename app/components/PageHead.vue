<script setup lang="ts">
// The one page header. Same title size, same one-line lede, same height on every page,
// so moving between sections never moves what comes next (2026-12-15: the old pages
// used four title sizes and the row under them sat anywhere from 188 to 346 px down).
defineProps<{ title: string; lede?: string | null }>()
</script>

<template>
  <header class="ph">
    <h1 class="ph__title">{{ title }}</h1>
    <p class="ph__lede">{{ lede }}</p>
    <p class="ph__facts"><slot /></p>
  </header>
</template>

<style scoped>
.ph { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 32px; align-items: baseline; padding: 22px 0 18px; }
.ph__title { grid-column: 1 / -1; margin: 0; font-size: clamp(1.625rem, 2.8vw, 2.375rem); line-height: 1.1; min-height: 1.1em; font-weight: 700; letter-spacing: -0.035em; color: var(--fg-primary); overflow-wrap: anywhere; }
.ph__lede { margin: 0; max-width: 110ch; min-height: 1.4em; font-size: 0.9375rem; line-height: 1.4; color: var(--fg-secondary); }
.ph__facts { margin: 0; min-height: 1.4em; font-size: 0.8125rem; line-height: 1.4; color: var(--fg-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
/* Keeps a baseline when a page has no facts, so the header is the same height there too. */
.ph__facts::before { content: '\200b'; }
.ph__facts :deep(a) { color: inherit; text-underline-offset: 3px; }
@media (max-width: 760px) {
  .ph { grid-template-columns: minmax(0, 1fr); padding: 16px 0 14px; }
  .ph__lede { min-height: 2.8em; }
}
</style>
