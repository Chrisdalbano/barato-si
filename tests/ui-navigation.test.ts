import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(f => (f.isDirectory() ? files(join(dir, f.name)) : /\.(vue|ts)$/.test(f.name) ? [join(dir, f.name)] : []))

describe('changing the query string', () => {
  // English pages are aliases. Without a path the router resolves to the original record,
  // so a filter on /en/ moved the reader to the Spanish page (live until 2026-12-15).
  it('always names the page it is on', () => {
    const calls = files('app').flatMap(f => readFileSync(f, 'utf8').match(/router\.(?:replace|push)\([^\n]*/g) ?? [])
    expect(calls.length).toBeGreaterThan(0)
    for (const call of calls) expect(call).toContain('path:')
  })
})
