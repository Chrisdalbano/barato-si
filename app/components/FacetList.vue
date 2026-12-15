<script setup lang="ts">
import { fold } from '~/utils/search'

// Rows of one facet. The order is fixed for the day (totals) and only the counts change, so a
// row never moves from under the pointer; a row with nothing left is dimmed in place.
export interface FacetRow { value: string; label: string; count: number }
const props = withDefaults(defineProps<{ rows: FacetRow[]; selected: string[]; limit?: number; single?: boolean; name: string; find?: string }>(), { limit: 7 })
const emit = defineEmits<{ pick: [value: string] }>()
const { t } = useLang()
const all = ref(false)
const query = ref('')
const searchable = computed(() => !!props.find && props.rows.length > 12)
const hits = computed(() => {
  const q = fold(query.value.trim())
  if (q) return props.rows.filter(r => fold(r.label).includes(q)).slice(0, 12)
  return all.value ? props.rows : props.rows.filter((r, i) => i < props.limit || props.selected.includes(r.value))
})
</script>

<template>
  <div class="fl">
    <input v-if="searchable" v-model="query" class="field fl__find" type="search" :placeholder="find" :aria-label="find" autocomplete="off">
    <div v-auto-animate="{ duration: 160 }">
      <label v-for="r in hits" :key="r.value" class="fl__row" :class="{ 'is-on': selected.includes(r.value), 'is-empty': !r.count && !selected.includes(r.value) }">
        <input :type="single ? 'radio' : 'checkbox'" :name="name" :checked="selected.includes(r.value)" @change="emit('pick', r.value)">
        <span class="fl__name">{{ r.label }}</span>
        <span class="fl__n">{{ r.count }}</span>
      </label>
    </div>
    <button v-if="!query && rows.length > limit" type="button" class="fl__more" @click="all = !all">{{ all ? t.panel.seeLess : t.panel.seeAll(rows.length) }}</button>
  </div>
</template>

<style scoped>
.fl__find { width: 100%; height: 32px; margin-bottom: 6px; font-size: 0.8125rem; }
.fl__row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 9px; min-height: 30px; cursor: pointer; }
.fl__row:hover .fl__name { color: var(--link-fg); }
.fl__row input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent-lead); }
.fl__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fl__row.is-on .fl__name { font-weight: 600; }
.fl__row.is-empty { color: var(--fg-muted); opacity: 0.6; }
.fl__n { font-size: 0.75rem; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
.fl__more { padding: 6px 0 2px; border: 0; background: none; font: inherit; font-weight: 600; color: var(--link-fg); cursor: pointer; }
.fl__more:hover { text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 1100px) { .fl__row { min-height: 40px; } .fl__row input { width: 18px; height: 18px; } }
</style>
