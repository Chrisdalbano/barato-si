// Run with node --experimental-strip-types scripts/ledger-backfill.ts.
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { decodeLedger, encodeLedger, LEDGER_LIMIT, pruneLedger } from '../lib/ledger.ts'
import type { PriceLedger } from '../lib/types.ts'
import { saveLedger } from './ledger-store.ts'

// Newest first. Keep the latest configuration even if it has lost rows.
export function recoverLedger(versions: Iterable<PriceLedger>): PriceLedger {
  const products: PriceLedger['products'] = {}
  const days = new Map<string, Map<string, { d: string; p: number; s: string }>>()
  let updatedAt = ''
  for (const version of versions) {
    updatedAt ||= version.updatedAt
    for (const [key, entry] of Object.entries(version.products)) {
      if (!days.has(key)) {
        days.set(key, new Map())
        products[key] = { ...entry, series: [] }
      }
      const latest = products[key]
      if (latest.currency !== entry.currency || (key.startsWith('shopify:') && latest.title !== entry.title)) continue
      if (entry.firstSeen < latest.firstSeen) latest.firstSeen = entry.firstSeen
      const rows = days.get(key)!
      for (const row of entry.series) {
        const current = rows.get(row.d)
        if (!current || row.p < current.p) rows.set(row.d, row)
      }
    }
  }
  for (const [key, rows] of days) products[key].series = [...rows.values()].sort((a, b) => a.d.localeCompare(b.d))
  return { version: 1, updatedAt, products }
}

async function main() {
  const repo = fileURLToPath(new URL('../', import.meta.url))
  const path = 'data/price-ledger.json'
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 32_000_000 })
  const hashes = git('log', '--format=%H', '--', path).trim().split(/\s+/).filter(Boolean)
  if (!hashes.length || git('rev-parse', '--is-shallow-repository').trim() !== 'false') throw new Error('Full ledger history required')
  const raw = await readFile(resolve(repo, path), 'utf8')
  const current = decodeLedger(raw)
  function* versions() {
    yield current // preserve any newer local observations on a rerun
    for (const hash of hashes) yield decodeLedger(git('show', hash + ':' + path))
  }
  const recovered = recoverLedger(versions())
  const now = new Date(recovered.updatedAt)
  const result = pruneLedger(recovered, now)
  const stats = (l: PriceLedger, json = encodeLedger(l)) => ({
    products: Object.keys(l.products).length, rows: Object.values(l.products).reduce((n, e) => n + e.series.length, 0),
    bytes: Buffer.byteLength(json),
  })
  const after = stats(result)
  if (after.rows !== stats(recovered).rows) throw new Error('Recovered observations would be pruned')
  if (!isDeepStrictEqual(decodeLedger(encodeLedger(result)), result)) throw new Error('Ledger round trip failed')
  // Net growth over the last 14 full UTC days, using only recovered observations.
  const sizeBefore = (days: number) => stats(pruneLedger(result, new Date(now.getTime() - days * 86400000), Infinity)).bytes
  const bytesPerDay = (sizeBefore(1) - sizeBefore(15)) / 14
  console.log({ versions: hashes.length, before: stats(current, raw), after, v1Bytes: Buffer.byteLength(JSON.stringify(result) + '\r\n'),
    bytesPerDay, daysOfHeadroom: Math.floor((LEDGER_LIMIT - after.bytes) / bytesPerDay) })
  await saveLedger(repo, result)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
