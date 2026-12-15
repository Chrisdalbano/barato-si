import type { Deal } from './types.ts'

/** One product tag. `es` and `en` are the reader-facing names; `id` is the slug in deals.json and in ?etiqueta=. */
export interface Tag { id: string; es: string; en: string }

// Contract stub (2026-12-15): the pipeline half replaces this vocabulary and the rules.
export const TAGS: readonly Tag[] = []
export const tagById = (id: string): Tag | undefined => TAGS.find(t => t.id === id)
export function tagsOf(_deal: Pick<Deal, 'title' | 'category' | 'brand'>): string[] { return [] }
