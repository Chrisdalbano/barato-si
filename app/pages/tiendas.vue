<script setup lang="ts">
import { storeSlug } from '~~/lib/landing'

// Every store with at least one find today, the biggest first, with how deep its
// best observed cut goes. A seller's own list price never sets that figure.
definePageMeta({ alias: ['/en/stores'] })

const { locale, t } = useLang()
usePageSeo('tiendas', { es: 'Tiendas', en: 'Stores' })

const day = await useToday()
const landing = provideLanding(() => day.value?.deals)
const best = computed(() => {
  const map = new Map<string, number>()
  for (const d of day.value?.deals ?? []) {
    const strength = strengthOf(d)
    const depth = depthOf(d) ?? 0
    if (strength === 'debil' || strength === 'ninguna' || depth < 10) continue
    const slug = storeSlug(d.store)
    map.set(slug, Math.max(map.get(slug) ?? 0, depth))
  }
  return map
})
</script>

<template>
  <div class="wrap">
    <header class="sh">
      <h1 class="sh__title">{{ t.stores.title }}</h1>
      <p class="sh__lede">{{ t.stores.lede(landing.stores.length) }}</p>
    </header>
    <ul class="st">
      <li v-for="s in landing.stores" :key="s.slug">
        <NuxtLink :to="storePath(s.name, locale)!" class="st__row">
          <span class="st__name">{{ s.name }}</span>
          <span class="st__n">{{ plural(s.count, ...t.stores.finds, locale) }}<template v-if="best.get(s.slug)">, {{ t.stores.deepest(formatDiscount(best.get(s.slug)!, locale)) }}</template></span>
        </NuxtLink>
      </li>
    </ul>
    <section v-if="landing.categories.length" aria-labelledby="st-cats">
      <h2 id="st-cats" class="st__h">{{ t.stores.cats }}</h2>
      <ul class="st">
        <li v-for="c in landing.categories" :key="c.slug">
          <NuxtLink :to="categoryPath(c.category, locale)!" class="st__row">
            <span class="st__name">{{ categoryLabel(c.category, locale) }}</span>
            <span class="st__n">{{ plural(c.count, ...t.stores.finds, locale) }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.sh { padding: clamp(18px, 2.4vw, 32px) 0 16px; border-bottom: 2px solid var(--fg-primary); }
.sh__title { margin: 0 0 6px; font-size: clamp(1.75rem, 3.6vw, 3rem); line-height: 1.02; font-weight: 700; letter-spacing: -0.04em; }
.sh__lede { margin: 0; font-size: 0.9375rem; color: var(--fg-secondary); }
.st { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr)); gap: 0 32px; margin: 0; padding: 0; list-style: none; }
.st__row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; min-height: 48px; padding: 12px 0; border-bottom: 1px solid var(--border); color: var(--fg-primary); text-decoration: none; }
.st__row:hover .st__name { text-decoration: underline; text-underline-offset: 3px; }
.st__name { font-size: 1.0625rem; font-weight: 600; letter-spacing: -0.015em; overflow-wrap: anywhere; }
.st__n { flex: none; font-size: 0.8125rem; color: var(--fg-secondary); font-variant-numeric: tabular-nums; }
.st__h { margin: 36px 0 0; padding-bottom: 8px; border-bottom: 2px solid var(--fg-primary); font-size: 1.375rem; font-weight: 600; letter-spacing: -0.025em; }
</style>
