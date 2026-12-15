// The kinds of finds as the site shows them. Rules, names and slugs live in
// lib/topics.ts, shared with the pipeline; this file only turns them into tabs.
import { TOPICS } from '../../lib/topics'
import type { Topic } from '../../lib/topics'
import type { DealTopic } from '../../lib/types'

type WithTopics = { topics?: readonly DealTopic[]; errorScore?: number }

export function topicFromSlug(slug: string, loc: 'es' | 'en' = 'es'): Topic | null {
  return TOPICS.find(x => (loc === 'en' ? x.enSlug : x.slug) === slug) ?? null
}
export const topicName = (topic: Topic, loc: 'es' | 'en') => (loc === 'en' ? topic.nameEn : topic.nameEs)
export const topicRule = (topic: Topic, loc: 'es' | 'en') => (loc === 'en' ? topic.ruleEn : topic.ruleEs)

/** Price errors have their own page with every signal; the rest are lists. Trailing slash: no redirect on the host. */
export function topicHref(topic: Topic, loc: 'es' | 'en'): string {
  if (topic.id === 'errores') return loc === 'en' ? '/en/price-errors/' : '/errores/'
  return loc === 'en' ? `/en/topic/${topic.enSlug}/` : `/tema/${topic.slug}/`
}

/** Topics with something in them today, in the house order. Price errors always, even at zero. */
export function topicTabs(deals: readonly WithTopics[]): { topic: Topic; count: number }[] {
  return TOPICS
    .map(topic => ({
      topic,
      count: topic.id === 'errores'
        ? deals.filter(d => (d.errorScore ?? 0) >= 40).length
        : deals.filter(d => d.topics?.includes(topic.id)).length,
    }))
    .filter(x => x.count > 0 || x.topic.id === 'errores')
}
