<script setup lang="ts">
// Placeholder cells with the real card's shape: the next finds while the reader scrolls
// towards them, or a whole day while its file loads. Decorative, hidden from assistive tech.
withDefaults(defineProps<{ count?: number; table?: boolean }>(), { count: 8 })
</script>

<template>
  <div class="sk" :class="{ 'sk--table': table }" aria-hidden="true">
    <div v-for="i in count" :key="i" class="sk__cell">
      <div class="sk__pic skel" />
      <div class="sk__body">
        <div class="sk__l skel" style="width: 45%" />
        <div class="sk__l skel" />
        <div class="sk__l skel" style="width: 70%" />
        <div class="sk__p skel" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.sk { display: grid; grid-template-columns: repeat(auto-fill, minmax(232px, 1fr)); margin-left: -1px; overflow: hidden; }
.sk__cell { min-width: 0; border-top: 1px solid var(--border); border-left: 1px solid var(--border); }
.sk__pic { aspect-ratio: 4 / 3; }
.sk__body { display: grid; gap: 9px; padding: 14px 14px 72px; }
.sk__l { height: 11px; }
.sk__p { height: 22px; width: 38%; margin-top: 4px; }
.sk--table { grid-template-columns: minmax(0, 1fr); margin-left: 0; }
.sk--table .sk__cell { display: grid; grid-template-columns: 56px minmax(0, 1fr); border-left: 0; padding: 8px 0; }
.sk--table .sk__body { padding: 4px 14px; }
.sk--table .sk__body > :nth-child(n + 3) { display: none; }
@media (max-width: 540px) { .sk:not(.sk--table) { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
