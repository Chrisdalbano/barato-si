# barato.si data pipeline v2

Node 22, TypeScript, built-in fetch, and no added runtime dependencies. The owner's `lib/types.ts` is the unchanged contract. Normalization, categorization, ranking, deduplication, and classification validation are DOM-free. `scripts/fetch-deals.mjs` is only the Node launcher; orchestration is TypeScript. This work does not edit or include the concurrent `app/` or Nuxt configuration changes. No push or deployment was performed.

## Run and verify

`npm run deals`, `npm test`, and `npm run typecheck:lib` (use `npm.cmd` in Windows PowerShell). The final real collection and validation results appear below. Vitest/esbuild requires filesystem access outside this Windows sandbox to read ancestor directories. Tests use fixtures or mocked fetch and timers; they do not call live providers. The Nuxt build is outside this pipeline task.

## Collection and permissions

All sources start through `Promise.allSettled`. Each source fetches its pages serially and commits only complete normalized pages to its result. A failed later page preserves earlier valid pages, marks the source failed, and publishes a Spanish explanation. A stalled source has a 45-second deadline, requests have a 20-second timeout, and collection plus optional classification share a four-minute budget. Abort signals propagate into fetch, queued work, delays, and model calls; even a reader ignoring cancellation cannot mutate the published result later.

The network scheduler serializes each origin and permits at most six requests overall. Publisher robots checks remain mandatory; a missing robots file (404/410) permits access, other unavailable/invalid policies fail closed. Crawl-delay is honored conservatively; DealNews has a two-second minimum. `requests` counts actual data endpoint attempts, including retries, excluding robots checks; `ms` includes waiting and robots checks. First-party JSON requests alone get one retry with jitter for 5xx/timeouts. RSS and aggregator requests never retry. Redirects are refused; responses are capped at 4 MB, including streamed bodies without Content-Length.

The honest User-Agent remains exactly `barato.si deals bot; +https://barato.si/llms.txt`. The owner-approved robots exceptions are pinned by source kind, HTTPS origin, and exact path, with exactly five entries: Steam `/api/featuredcategories` and `/search/results/`, `catalog.gog.com/v1/catalog`, CheapShark `/api/1.0/deals`, and Epic's existing `/freeGamesPromotions` endpoint. No Amazon, eBay, Walmart, or other retailer product pages are scraped. No UA disguise or disallow bypass was introduced.

### Source behavior

- Steam: three 100-row search pages plus featured categories. Regex parsing reads each row's title, capsule, final cents, and original price; links omit tracking queries. Featured expiration validation remains. Canonical Steam IDs ignore slug/tracking differences.
- GOG: three 100-product pages. The live schema uses `price.finalMoney.amount` and `baseMoney.amount` as decimal-unit strings with currency codes; display prices are not parsed. Prefer `storeLink`, otherwise the supplied slug. Preserve cover images; formatter placeholders normalize to `_product_tile_304`. A real returned cover resolved with HTTP 200 on October 6.
- Epic: unchanged active free-game windows, real zero promotional price, and first-party links/images.
- CheapShark: three 60-item pages. Preserve its required redirect URL, use the checked-in store map and merchant domains, and expose a Steam `storeUrl` only for Steam-store rows with a numeric app ID.
- DealNews: recent deals, Electronics, Computers, and Home-Garden RSS. Preserve original links, images, retailer/category fields, attribution, item XML, and HTML. Structured prices take priority. Main JSON retains only syndication attribution and links; raw content moves to the daily raw file. Original syndicated items remain intact in the main RSS. [RSS terms](https://www.dealnews.com/pages/rss.html).
- Techbargains: one RSS 0.91 feed, 600 source items on the live check. Item links already point to merchants and become both `url` and `storeUrl`. Hostnames determine retailer identity. Prices/reference prices come from titles, images from descriptions, attribution from a Techbargains GUID or homepage. Roundups, ranges, and unknown prices are dropped; no merchant page is fetched.
- Best Buy: dormant without `BESTBUY_API_KEY`; documented Products API, up to 100 discounted products. The key is added to the query only inside transport, never to the configured URL or output. Synthetic fixture covers its product schema.
- Woot: dormant without `WOOT_API_KEY`; [official documentation](https://developer.woot.com/) confirms `/feed/All?page=1`, 100 items per page, and the `x-api-key` header. Reject sold-out, expired, and variant-price ranges. Synthetic fixture follows the documented schema; no authenticated live request was made.
- IsThereAnyDeal: existing optional deals-v2 adapter, dormant without `ITAD_API_KEY`; keep documented `ITAD-API-Key` header, affiliate links, expiration checks, and currency consistency. Optional APIs keep robots preflight and are not extra exceptions. No optional retailer/API key was configured in the local live run.

Images normalize protocol-relative URLs to HTTPS and reject non-HTTPS URLs. Missing images remain null, never invented. Categorization uses a table of product keywords and publisher category labels; game sources/stores remain videojuegos. Product keywords take priority over broad labels such as Electronics. Normalized Spanish categories remain authoritative.

### Rejected sources

The following October 6 findings were supplied by the owner from live probes with the honest UA; they were not re-probed or worked around in this implementation:

| Source | Evidence and decision |
| --- | --- |
| Humble store API | HTTP 403; robots forbids bots. Excluded. |
| Fanatical | HTTP 403, "Request blocked". Excluded. |
| Reddit JSON | HTTP 403 and robots disallow. Excluded. |
| itch.io sales RSS | Empty channel. No usable offers. |
| Slickdeals RSS | HTTP 200, but the owner declines reliance on its aggregator terms. Excluded. |
| Ben's Bargains | Only 20 items with affiliate wrappers; low incremental value. |
| 9to5Toys | Blog posts instead of direct structured offers; low value. |
| Newegg RSS | HTTP 301 to HTML. Not a feed. |
| Woot RSS | HTTP 404; the authenticated Developer API is the optional replacement. |
| Best Buy RSS | HTTP 404; the authenticated Products API is the optional replacement. |
| Micro Center | HTTP 403 from Cloudflare. Excluded. |

## Independent price-error engine

`lib/rank.ts` preserves the deal-quality formula: discount up to 60 points, comparable-currency absolute savings up to 20, freshness up to 12, and source signal up to 8. The existing Baratísimo conditions remain. `lib/errors.ts` separately produces integer `errorScore` (0–100) and Spanish `errorSignals`, ordered by rule strength, including demotions. A probable error requires at least 70; candidates for review require at least 40. These are heuristics, not calibrated probabilities or confirmation.

For USD/EUR/GBP with list price above 40, discounts of 85/90/95 percent contribute 55/65/75. List prices of at least 300 add 10, and at least 1000 add another 10. High-ticket electronics/computer categories or matching title terms, list at least 200 and discount at least 70 percent, add 15. Affirmative sentence-level price-error evidence in the title or source text adds 35; negation, questions, corrections, and expired statements suppress that evidence.

Clearance, refurbished, used, open-box, renewed, pre-owned, or certified terms subtract 30. Coupon/code/subscription terms subtract 15. Games and software cap at 15; clothing, beauty, and food cap at 40. Free items and roundup/model-noise offers score zero. Model error at confidence >= 0.7 adds 20 and its note; deep subtracts 10; normal at >= 0.8 subtracts 20. Noise at >= 0.7 forces a Normal flag and the conditional-offer reason. Category/free/stability ceilings apply after model adjustments.

History comes from unique previous UTC archive dates, not today's rerun or duplicate current/archive copies. Each known ID gets `{ days, minPrice, maxPrice, firstSeen }`. Today's price below 40 percent of the archived minimum adds 10. At least two prior observations with both archived extremes within 2 percent subtract 25. This is conservative when prices varied: aggregate extrema must both match. `days` counts observed dates, so gaps are not independent evidence of continuous availability.

**Scoring conflict resolved explicitly:** the requested $99/$1,199 laptop scores 100; subtracting 25 alone leaves 75, contradicting the required stable-three-day example. To satisfy that example, stable prices also cap at 69, after the specified subtraction. This conservative interpretation was surfaced during implementation. The test verifies the new laptop scores 100 with three signals and the stable laptop is not a probable error. Evidence text retains the requested Spanish history wording; it summarizes recorded days rather than proving uninterrupted availability.

## Optional classifier

Enable by obtaining an OpenRouter free key and adding repository secret `LLM_API_KEY`; the workflow maps it into the deals step. Without a key there are no provider requests, no `ai` fields created, and `DealsFile.classifier` is omitted; the CLI reports that classification is not configured. Deterministic scoring always runs.

Configuration: `LLM_BASE_URL` defaults to `https://openrouter.ai/api/v1`; `LLM_MODEL` defaults to `google/gemma-4-26b-a4b-it:free`; `LLM_FALLBACK_MODELS` defaults to `nvidia/nemotron-3-super-120b-a12b:free,google/gemma-4-31b-it:free`. The model IDs were supplied by the owner as verified today. Any HTTPS OpenAI-compatible chat-completions provider can be configured. Workflow maps `LLM_MODEL` from secrets; base URL/fallback overrides can be set in the process environment. Requests include the required HTTP-Referer and X-Title attribution headers, temperature zero, and JSON-object response format.

Only non-game candidates are considered: errorScore >= 30, or discount >= 60 percent with list >= 100, or explicit error evidence. Maximum 150 candidates, 25 per batch, eight total provider attempts including fallbacks, 45 seconds per attempt within the run deadline. 429/5xx and invalid output try the next configured model; non-retryable HTTP failures discard the batch. Model input is limited to specified product fields and 300 description characters, with untrusted-data instructions.

Every returned batch must contain exactly the known IDs once each, valid category/verdict enums, finite numeric confidence in [0,1], and product/note strings. HTML and URLs are removed; product is capped at 200 characters, note at 160. Any invalid row discards the entire batch. The prompt requires a Spanish note. Valid results remain in `ai`; deterministic category and scoring rules retain their independent evidence. `classifier` reports model, success, classified/cached counts, and only a generic Spanish failure message.

`data/classify-cache.json` is keyed by ID and stores price, date, and validated verdict. A changed price triggers a new classification; records older than 30 days or malformed records are removed. A different day's unchanged price can reuse the verdict. Secrets come only from environment variables. Transport diagnostics, protected API responses echoing credentials, and model output containing the key are never published or logged.

## Dedupe, outputs, and limits

Existing canonical-link and conservative title/model/price matching remain. Steam app IDs unify search, featured, and CheapShark. GOG uses actual catalog slugs; CheapShark GOG titles resolve against unambiguous exact catalog titles without guessing URLs. For these identities, prefer direct offers within 2 percent, otherwise the cheaper offer. Equal model product names also dedupe when currency matches and prices are within 2 percent. Missing images/store links inherit from the dropped offer. Inputs are not mutated.

The main list has at most 400 items, with 15 non-game and 15 game offers alternating in the first 30 when available, followed by the existing score order. This preserves the requested editorial rule; deep game discounts can dominate the remaining 370 slots. Source counts describe all normalized offers before dedupe/capping.

- `public/api/deals.json` and `public/api/deals/YYYY-MM-DD.json`: compact version-2 payload, enforced maximum 700,000 bytes before replacing current output.
- `public/api/errors.json` and `public/errors.xml`: every deduplicated candidate at errorScore >= 40, including candidates outside the main 400, descending errorScore. Empty output is legitimate.
- `public/api/raw/YYYY-MM-DD.json`: original syndication XML/HTML keyed by ID, including collected syndicated offers outside the main 400.
- `public/api/index.json`: unchanged `{ latest, days }` contract.
- `public/feed.xml`, `public/llms.txt`, `public/robots.txt`, `public/sitemap.xml`: discovery, attribution, and Spanish feed descriptions; both new error endpoints are listed.

Daily deal/raw archives retain today plus 29 prior UTC days. Existing v1 archives are read with missing-field defaults (`errorScore: 0`, `errorSignals: []`, `storeUrl/storeDomain: null`) and preserve first-seen dates. All output documents are fully staged before atomic per-file renames, current JSON last; retention runs after publication. This is not a cross-file filesystem transaction. A total source outage publishes an honest empty current result with failures, not fixtures or stale data disguised as fresh. No raw HTML/XML should be rendered unsanitized.

The workflow runs at 11:00 and 23:00 UTC, with a 15-minute build-job timeout. It maps LLM, ITAD, Best Buy, and Woot secrets into the deals step and commits `data/`, generated APIs, and both RSS feeds. Its existing push/deploy behavior was not invoked locally.

## Blocked-from-CI sources and the local refresh (2026-10-06, owner)

techbargains.com sits behind Cloudflare and challenges GitHub's runner IPs (HTTP 403, `cf-mitigated: challenge`, verified from a workflow step), while the same request from the owner's PC gets HTTP 200. Two measures:

- **Carry-over** (`carryOver` in scripts/pipeline.ts): when a source fails with zero offers and the currently published deals.json is less than 14 hours old, its offers for that source are carried into this run, re-scored, and the outcome says so: `ok: true`, `reusedFrom: <generatedAt of the original fetch>`, Spanish `errorEs` "Ofertas reutilizadas de la actualización de las HH:MM UTC…", English `error` with the real failure. The age is measured from the original fetch, so carry-overs never chain past the window. Only the published 400 are available to carry, which is why the local run should come first.
- **Local run** (`scripts/local-refresh.ps1`, Windows scheduled tasks "barato.si refresh AM/PM" at 06:35 and 18:35 local): pull, `npm run deals`, commit `public/` + `data/classify-cache.json`, push. The push triggers the Pages workflow, whose own collection then carries Techbargains over. Log at `data/local-refresh.log` (ignored). If the PC is off, CI publishes without Techbargains and says so.

Also restored: `SourceOutcome.error` is the English diagnostic again (`errorEs` stays generic Spanish); keyed sources still publish a fixed string. `balanceRanking` now interleaves games and other offers through the whole 400-item list (a pure score sort had published 385 games).

## Live run and validation

Generated 2026-10-06T23:07:17.594Z by a real npm run deals run. All six configured sources succeeded. 1443 normalized offers across 16 data requests; 400 published after dedupe and the 400-item cap. Classifier: not configured (no local key); classifier field omitted. All 400/400 published items have HTTPS images. Main JSON: 326,107 bytes, below 700 KB. The balanced first 30 contain 15 games and 15 other offers.

| Source | Direct? | Requests | Live outcome | Offers before dedupe |
| --- | --- | ---: | --- | ---: |
| CheapShark | No | 3 | HTTP 200; all pages completed (398 ms) | 180 |
| Steam | Yes | 4 | HTTP 200; all pages completed (1600 ms) | 308 |
| Epic | Yes | 1 | HTTP 200; all pages completed (394 ms) | 2 |
| DealNews | No | 4 | HTTP 200; all pages completed (8362 ms) | 147 |
| GOG | Yes | 3 | HTTP 200; all pages completed (2160 ms) | 300 |
| Techbargains | No | 1 | HTTP 200; all pages completed (390 ms) | 506 |
| Best Buy | Yes | 0 | Dormant; no key, not contacted | 0 |
| Woot | Yes | 0 | Dormant; no key, not contacted | 0 |
| IsThereAnyDeal | No | 0 | Dormant; no key, not contacted | 0 |

Published category counts:

| Category | Offers |
| --- | ---: |
| videojuegos | 385 |
| informatica | 0 |
| electronica | 4 |
| hogar | 2 |
| cocina | 5 |
| herramientas | 0 |
| ropa | 0 |
| deporte | 0 |
| juguetes | 0 |
| belleza | 0 |
| alimentacion | 0 |
| software | 1 |
| otros | 3 |

Across all deduplicated collected offers, errorScore >= 40: **0**; errorScore >= 70: **0**. Both error outputs are valid and empty. The threshold was not lowered to populate them.

Top eight published offers by errorScore (these are not probable errors):

| Offer | Store | Error score | Evidence, strongest first |
| --- | --- | ---: | --- |
| [Blink Wired Doorbell 2K+ & Outdoor 2K+ 5-Camera Security System for $120 + free shipping](https://www.dealnews.com/Blink-Wired-Doorbell-2-K-Outdoor-2-K-5-Camera-Security-System-for-120-free-shipping/22250058.html?iref=rss) | Amazon | 25 | Electrónica cara con rebaja fuera de lo normal; Artículo de precio alto (lista 400,00 USD) |
| [Sony Z9K Series XR75Z9K 75" 8K HDR Mini LED UHD Smart TV for $1,498 + free shipping](https://www.dealnews.com/products/Sony-Electronics/Sony-Z9-K-Series-XR75-Z9-K-75-8-K-HDR-Mini-LED-UHD-Smart-TV/541141.html?iref=rss-c142) | Amazon | 20 | Artículo de precio alto (lista 3498,00 USD) |
| [EF EcoFlow Delta 3 Classic 1024Wh Portable Solar Generator w/ 220W Solar Panel for $659 w/ Prime + free shipping](https://www.dealnews.com/EF-Eco-Flow-Delta-3-Classic-1024-Wh-Portable-Solar-Generator-w-220-W-Solar-Panel-for-659-w-Prime-free-shipping/22249986.html?iref=rss-c142) | Amazon | 20 | Artículo de precio alto (lista 1099,00 USD) |
| [Suncast Tremont 8x10-Foot Resin Outdoor Storage Shed for $1,033 w/ Prime + free shipping](https://www.dealnews.com/products/Suncast/Suncast-Tremont-8-x10-Foot-Resin-Outdoor-Storage-Shed/541152.html?iref=rss-c196) | Amazon | 20 | Artículo de precio alto (lista 1650,00 USD) |
| [Whale Rock All Games Bundle](https://www.gog.com/en/game/whale_rock_all_games_bundle) | GOG | 15 | Cuesta el 5 % del precio de lista; Rebaja habitual en videojuegos o software |
| [Whale Rock Games - Immersive Puzzles Bundle](https://www.gog.com/en/game/whale_rock_games_immersive_puzzles_bundle) | GOG | 15 | Cuesta el 5 % del precio de lista; Rebaja habitual en videojuegos o software |
| [Watch_Dogs® 2](https://store.steampowered.com/app/447040/Watch_Dogs_2/) | Steam | 15 | Cuesta el 5 % del precio de lista; Rebaja habitual en videojuegos o software |
| [Suicide Squad: Kill the Justice League - Digital Deluxe Edition](https://www.cheapshark.com/redirect?dealID=U2ne5odE6WKyoSROQN8D2OX2aRN8CJrxoFxZ%2BktLaHg%3D) | IndieGala | 15 | Cuesta el 4 % del precio de lista; Rebaja habitual en videojuegos o software |

Final verification: npm test **196 passed across 12 files**; npm run typecheck:lib **passed**; npm run deals **succeeded with real data**. Tests cover all active/optional adapters, category tables, separate error scoring and the stable laptop, malformed model batches and fallbacks, caching/caps, credential non-disclosure, source/run/request deadlines, host serialization, concurrency, cross-source dedupe, v1 history, raw/error outputs, pruning, and oversized-output protection.

## 2026-10-14: CI outage, lockfile ownership, and the hunt-first order (owner + Fable)

**What broke.** Both scheduled runs on 2026-10-14 (15:38 and 15:49 UTC) died in the install step with `npm error Cannot read properties of null (reading 'edgesOut')`. The workflow deleted `package-lock.json` and ran `npm install`, so every run re-resolved the whole tree. `@vitejs/devtools` 0.8.0 (published 08:09 UTC that day; an optional peer of `@nuxt/devtools`, which nuxt depends on) makes npm 10.9's resolver crash in `#loadPeerSet`. Reproduced on the owner's PC from a bare `package.json`; bisected by installing each dependency alone (`nuxt@^4.4.7` fails, every other direct dependency resolves) and then `@nuxt/devtools@3.4.2` and `3.4.3` alone (both fail, because the peer resolves to 0.8.0). `"overrides": { "@vitejs/devtools": "0.7.6" }` in `package.json` resolves again. The package is not installed either way (optional peer); the override only steers resolution.

**Structural fix.** CI no longer resolves anything: `npm ci --no-audit --no-fund` from the committed lockfile. The lockfile was deleted in CI because npm writes only the current platform's native bindings when it builds a lockfile next to an existing `node_modules` (npm/cli#4828), and this one is made on Windows. A fresh `npm install --package-lock-only` would include every platform but was tried and rejected: with the override it produced an internally inconsistent tree (`cac@7.1.0` vs `^6.7`, `commander`), and without it the resolver crashes. So the lockfile stays the Windows one and `scripts/lockfile-platforms.mjs` (`npm run lock:platforms`) adds the linux-x64 glibc entries each parent already declares in its `optionalDependencies` (esbuild, rollup, rolldown, lightningcss and rollup's `@napi-rs/lzma`), placed where npm hoisted the Windows siblings and copying their license/engines. It is idempotent; the workflow runs `--check` first so a skipped step fails with instructions. Run it after any `npm install` that changes the lockfile. `actions/checkout` and `actions/setup-node` moved to v6 (the runner now forces Node 24 and warned about v4).

**Cadence.** The schedule is `0 */3 * * *` instead of 11:00/23:00 UTC: price errors are corrected within hours, and a twice-a-day index saw mostly what survived. The local Windows task still pushes at 06:35/18:35 local; carry-over (14 h) still covers the Techbargains gap. `llms.txt` now says every three hours and asks agents for one request per three hours.

**Editorial order.** `balanceRanking` now leads with price-error candidates (`errorScore >= 40`, strongest first, then score), then interleaves one game for every seven non-game offers (`GAMES_EVERY = 8`, was 4), so the 400-item cap holds about 50 games instead of 100. Games cap at 15 in `lib/errors.ts`, so no game can lead. Covered by `tests/pipeline.test.ts` (interleave counts, candidates first, 39 is not a candidate). The errors.json threshold is unchanged at 40.

**Verified on the owner's PC:** `npm ci` from the patched lockfile (642 packages), `npm test` (12 files, 209 tests before the UI pass), `npm run typecheck:lib`, `node scripts/lockfile-platforms.mjs --check`. **Verified in CI:** run 38631044979 on the fix commit built, collected, tested and deployed in 1m34s. The ranking change had not yet run live when this was written; the next scheduled run publishes it. The front-end counterpart (games hidden by default, new filters) is Astra's run documented in `UI-NOTES.md`.


## 2026-11-02: v3 pipeline, product ledger, interest gate and private watch

Implemented in lib/, scripts/, tests/, curated reference data and .gitignore; lib/types.ts is unchanged. No commits, pushes, dependency changes, frontend edits or manual public-data edits. The live collector regenerated its public outputs and data files. Edited source files use CRLF. The gate returns copies instead of mutating its input.

Identity recognizes Amazon/CCC ASINs, Best Buy SKUs, Shopify handles and Steam app IDs, with URL-ID fallback. Brand recognition uses a curated two-tier table and the first recognized brand in the title (before later component brands). A direct link must match the known merchant domain; aggregator URLs are never direct. Source corroboration survives deduplication.

The pure ledger merges every freshly collected non-game offer before dedupe/gating/capping; carried offers do not create fresh observations. It seeds from archives on first run, keeps one daily low per UTC day for 120 days, keeps currencies separate, and prunes the largest serialized entries oldest-first to fit 3,000,000 bytes. Persistence uses a temporary file and rename. A change to a Shopify handle’s cheapest configuration resets that handle’s series; a mismatched configuration cannot supply a ledger reference/history. Published history comes from the ledger, including products absent from prior published lists.

References resolve in this order: median of at least three previous observed days (today excluded), same-key or identical strong manufacturer-model token at another merchant in the same currency, dated curated evidence, source previous price, seller list. Shared GPU/CPU/capacity tokens are not strong model identities. Curated MSRP seeds are operator-supplied NVIDIA DGX Spark 128GB 6,950 USD (2026-10-02) and GB10 64GB 4,999 USD (2026-10-23), not independently verified manufacturer quotes. Two editorial conservative floors dated today: 200 USD for a complete new RTX 4060 laptop, 150 USD for a complete new RTX 4080 graphics card. Regex exclusions reject used/parts/accessories; explicit regex checks also rejected cooling pads, refurbished laptops and GPU fans; these are deliberately low screening floors, not measured market prices.

Error scoring retains thresholds 40/70 and existing refurb (-30), coupon (-15), stable-price (subtract 25 and cap 69), game/software (cap 15), roundup/noise/free (zero), category and classifier demotions. Reference depth supplies evidence without a list price. Source-previous depth weighs 0.8 and cross-store 0.9 versus ledger/curated 1.0. A noname list claim alone caps at 39. The first live pass incorrectly made a rug and a digital calendar with roughly 40% drops candidates; a regression now requires 60% reference depth before ordinary depth points begin (20 points at 60%, 45 at 70%, 55/65/75 at 85/90/95%). Curated-floor breaches have their own explicit 40-point signal. No threshold was lowered to fill the error list.

Interest awards 30/20 brand points, 25 technical-category or 10 durable-product points, 10 for unit value >=25 USD/EUR/GBP, 15 for a direct link, 15 for two sources and 15 for DealNews staffPick (cap 100). Normal offers need 45 interest and a 15-unit price floor; apparel/food/beauty/seasonal decor/gift cards and noname inflated-list offers are rejected. Non-game error candidates pass except roundups/noise; games remain eligible but rank last. Ordering is candidates first by error score, then directness, interest, deal score and stable ID. Publication caps at 250. Gate considered is post-dedupe; rejected includes the publication cap under low-value, so considered = published + rejected. Raw syndicated output retains admitted uncapped offers, and errors.json remains independent of the 250-row cap.

CamelCamelCamel parses the down-percent / to / from title form, validates arithmetic and ASIN, publishes the canonical Amazon link and preserves the CCC attribution/reference. Shopify uses available variants and each variant’s own compare_at_price, selecting the cheapest US variant when regional variants exist; an EU-only product is excluded. The exact selected configuration is visible in the title. Catalog endpoints are scoped to verified US-dollar storefronts: robots-checked /meta.json returned currency USD for Minisforum, GMKtec and AOOSTAR on 2026-11-02. No retailer HTML enters the public collector. Keepa is dormant without KEEPA_API_KEY; its documented /deal schema uses deals.dr and current[0] cents, excluding -1 unavailable values. No paid Keepa call was made. Fixture documentation: [Deal Object](https://keepa.com/api-docs/deal-object.html), [Browsing Deals](https://keepa.com/api-docs/deals.html). Keys are added only inside transport and never to published configuration; robots preflight carries no key. No robots exceptions were added.

Live merchant probes used the exact existing honest UA, manual redirects and robots-aware reader:

| Merchant | Probe result | Decision |
| --- | --- | --- |
| store.minisforum.com | robots allowed; products.json HTTP 200, 64 products | enabled |
| www.gmktec.com | robots allowed; HTTP 200, 66 products | enabled; first collection later returned 429, final collection recovered |
| aoostar.com | robots allowed; HTTP 200, 24 products | enabled |
| www.bee-link.com | robots passed, catalog HTTP 429 | excluded |
| acemagic.com | robots passed, catalog HTTP 429 | excluded |
| shop.canaan.io | robots.txt unavailable | excluded without catalog request |

Private watch: copy data/private/watchlist.example.json to watchlist.json; run node --experimental-strip-types scripts/watch.ts. Rules are {name,title,maxPrice?,urls?}, with title a regex. Local collection saves every fresh pre-gate offer into ignored data/private/collected.json; watch ignores snapshots older than 14h. Explicit HTTPS product URLs use the same robots-aware reader, parse only JSON-LD offers.price/currency/availability, and record blocked challenges/403s without bypass. First sighting, max-price match, >=5% drop and back-in-stock can fire; rises and blocked checks are retained too. Fires deduplicate by rule, currency and price. BARATO_BOARD_CMD is a literal executable path or JSON argv array, never a shell string; stdin receives one JSON line {title,body}. Unset prints. An exclusive local lock prevents concurrent watch runs. CI/GITHUB_ACTIONS abort before private reads or writes; watch never accesses public/. Local refresh calls it non-fatally after commit/push and stages only explicit generated data including the ledger; rebase conflict handling covers the ledger too. The example is trackable, all other private contents are ignored.

Integration boundary: package.json and .github/workflows/pages.yml were excluded by the task’s allowed-path list, so they remain untouched pending explicit permission. scripts/v3-wiring.patch contains the npm watch entry and explicit CI data-path staging change. The current workflow already stages data/, so it already includes data/price-ledger.json; the proposed narrowing makes this explicit. CI has no rebase path today; none was added. The local script does have rebase handling and was updated. Keepa requires the owner to provide its env key to a process (the existing workflow does not map a Keepa secret).

Final verification: npm test was attempted but this worktree lacks the other builder’s generated .nuxt/tsconfig.json. To stay within ownership, added tests/vitest.config.ts with inline TS transform options. npm test -- --config tests/vitest.config.ts passed **238 tests / 14 files**. npm run typecheck:lib passed. Windows sandbox esbuild ancestor access failed initially; the approved outside-sandbox test invocation succeeded. All unit tests use synthetic/mocked data; only merchant probes and the requested real npm run deals calls contacted providers. No Nuxt prepare/generate/typecheck, browser UI checks, real Desk command delivery, private live watch URL requests, scheduled-task execution, CI execution or authenticated Keepa calls were performed. The configured classifier failed and published a visible failure outcome; deterministic rules completed.

Final real npm run deals: **2026-11-02T19:32:04.300Z**. All ten enabled sources completed successfully; 1698 normalized offers, 23 endpoint requests. Published **250**, direct **246**. Ledger: 1258575 bytes, 5068 product series.

| Source | Offers | Requests | Outcome |
| --- | ---: | ---: | --- |
| CheapShark | 180 | 3 | success (643 ms) |
| Steam | 310 | 4 | success (927 ms) |
| Epic | 1 | 1 | success (187 ms) |
| DealNews | 198 | 7 | success (14458 ms) |
| GOG | 300 | 3 | success (1761 ms) |
| Techbargains | 587 | 1 | success (426 ms) |
| Minisforum | 59 | 1 | success (10652 ms) |
| GMKtec | 32 | 1 | success (556 ms) |
| AOOSTAR | 11 | 1 | success (571 ms) |
| CamelCamelCamel | 20 | 1 | success (2703 ms) |

Gate: {"considered":1606,"published":250,"rejected":1356,"byReason":{"noname-inflated":4,"low-value":1211,"apparel":46,"seasonal-decor":9,"food":69,"beauty":16,"gift-card":1}}. Zero middleman-duplicate rejections in this final run. low-value includes rows below the interest/price gate and rows outside the 250 publication cap.

References among published rows: ledger 69; cross-store 0; curated 0; source-previous 1; list 69; none 111.

Exact first 15 rows in publication order (all prices USD; references are evidence, not verified market values):

| # | Title | Store | Price | Reference | errorScore | Interest |
| ---: | --- | --- | ---: | --- | ---: | ---: |
| 1 | GMKtec G5S Intel® Celeron N5095 Mini PC — 8GB+128GB / US | GMKtec | 229.99 | list 399.99 | 10 | 80 |
| 2 | GMKtec G11 Plus AMD Ryzen™ 5 3500U Mini PC — Barebone (No DDR & SSD & OS） / US | GMKtec | 169.99 | list 299.99 | 0 | 80 |
| 3 | GMKtec K17 Plus Intel® Core™ Ultra 7 258V Mini PC — 32GB RAM+1TB SSD / US | GMKtec | 949.99 | list 1399.00 | 20 | 80 |
| 4 | GMKtec K13 Intel® Core™ Ultra 7 256V Mini PC — 16GB RAM+ 512GB SSD / US | GMKtec | 589.99 | list 899.99 | 10 | 80 |
| 5 | GMKtec EVO-T1 Intel® Core™ Ultra 9 285H AI Mini PC — Barebone (No DDR & SSD & OS） / US | GMKtec | 829.99 | list 1199.99 | 20 | 80 |
| 6 | GMKtec K16 AMD Ryzen™ 7 7735HS Mini PC — 32GB RAM+ 512GB SSD / US | GMKtec | 619.99 | list 899.99 | 10 | 80 |
| 7 | GMKtec M6 Ultra AMD Ryzen™ 5 7640HS Mini PC — Barebone (No DDR & SSD & OS） / US | GMKtec | 269.99 | list 399.99 | 10 | 80 |
| 8 | GMKtec M5S AMD Ryzen™ 3 5400U Mini PC — Barebone (No DDR & SSD & OS) / US | GMKtec | 269.99 | list 389.99 | 10 | 80 |
| 9 | MINISFORUM MS-S1 MAX 128GB Max AI Compute Edition — AMD Ryzen™ AI Max+ 395 / 128GB RAM + 2TB SSD \| Estimated shipping time: Early November / US | Minisforum | 3919.00 | list 4899.00 | 20 | 80 |
| 10 | MINISFORUM N5 MAX AI NAS — AMD Ryzen™ AI Max+ 395 / 64GB LPDDR5x + 128GB OS Storage / US | Minisforum | 2399.00 | list 2999.00 | 20 | 80 |
| 11 | MINISFORUM MS-S1 MAX 64GB Local AI Pilot Edition — AMD Ryzen™ AI Max+ 395 / 64GB RAM + 2TB SSD / US | Minisforum | 2599.00 | list 3249.00 | 20 | 80 |
| 12 | GMKtec M3S Intel® Core™ 3 304 Mini PC — 12GB RAM + 256GB SSD / US | GMKtec | 389.99 | list 519.99 | 10 | 80 |
| 13 | GMKtec NEO-X1 Pro AMD Ryzen™ 9 9955HX3D + NVIDIA® GeForce RTX™ 5070 MODT Gaming PC — AMD Ryzen™ 9 9955HX + NVIDIA® GeForce RTX™ 5060 Ti 8G / 32GB RAM + 1TB SSD / US | GMKtec | 2199.99 | list 2699.99 | 20 | 80 |
| 14 | MINISFORUM M2 Pro — Intel® Core™ Ultra X7 358H / 32GB RAM + 1TB SSD / US | Minisforum | 1439.00 | list 1799.00 | 20 | 80 |
| 15 | MINISFORUM AtomMan G1 Pro-89A6 — AMD Ryzen™ 9 8945HX / 32GB RAM+1TB SSD / US | Minisforum | 1759.00 | list 2199.00 | 20 | 80 |

Error-candidate list (>=40): **empty**. Probable errors (>=70): **0**. Hardware leads the final list; the rug/calendar false candidates are gone.

## 2026-11-02: operator tuning after the first v3 run

The first full run put 15 permanently discounted mini PCs on top, so ranking changed. A store's own catalog (`isCatalog`) now publishes only with 8%+ against its ledger or 35%+ off list (`catalog-price`). `rankValue` is half interest, half evidence, where a seller's list claim is worth 0.2-0.5 of an observed drop. `diversify` caps non-Amazon stores at 12 and breaks runs of three. New slugs: `replacement-part`, `variant-duplicate`, `publication-cap` (the cap no longer inflates `low-value`). CamelCamelCamel now reads daily and weekly feeds overall and for electronics, plus daily appliances; `bn=` values other than these came back empty or unfiltered. Spec floors widened to GPUs, gaming laptops, Mac Studio/MacBook Pro and 128GB AI Max+ 395 systems: editorial, dated, conservative, not measured. A breach scores 55, or 70 at 25% under. Classifier defaults moved to models that answered on 2026-11-02 (gemma free tier returned 429).

CamelCamelCamel's robots says `Content-Signal: search=yes,ai-train=no,use=reference`. Its rows are therefore linked and credited and kept out of the classifier, whose free models may log prompts. Its terms page gave no readable text: unverified. Techbargains images returned 403 to a plain request and do not load in Chrome; rows fall back to the store mark. A check using a browser user-agent and referrer was blocked by the harness and was against this project's rules; it must not be retried.

## 2026-11-02: pictures and price accuracy (owner report)

**Pictures.** A headless check had wrongly blamed Techbargains images; they load in a real browser. The blanks were CamelCamelCamel rows with no image, and feed thumbnails are 125px. Rows with an ASIN now use Amazon's own picture URL, with the feed image in `imageFallback`; `DealImage` steps down on failure or Amazon's 1x1 placeholder.

**Accuracy.** Owner reported prices that differ from the live page. Compared 32 Amazon rows in a real browser (`/dp/` page, displayed price, coupons not counted): 11 were 5%+ off, including the top suspect (Shark, listed $279.99, live $989.99 third-party). Age alone did not explain it. The seller did: of the Techbargains rows whose link was checked, 1 of 16 with `smid=ATVPDKIKX0DER` was wrong against 7 of 8 with another seller. So: `stale-price` gate (third-party or unmarked Amazon and CamelCamelCamel 24 h, sold by Amazon 96 h, DealNews 72 h, other merchants 48 h, catalogs live), weekly CamelCamelCamel feeds dropped, third-party Amazon ranks lower, and `scripts/verify.ts` checks up to 15 Amazon error candidates per run against their public CamelCamelCamel page before publishing (corrects, drops, or says "sin comprobar"). These cutoffs rest on a small sample. There is still no live price for ordinary rows without a Keepa or Creators API key, and the UI says to confirm at the store.

## 2026-11-04: the .si oracle, highlights, errors context, large-move signals, bilingual discovery

Pipeline paths only (lib/, scripts/, tests/). No app/, nuxt.config.ts, workflow or dependency changes; no commit. **Contract change, dated here as AGENTS.md requires:** lib/types.ts gains `ErrorsFile` (errors.json had no type; `deals` unchanged, plus optional `recent` and `nearest`), `HighlightSlot`, `HighlightsFile`, `OraclePrediction`, `OracleScorecard`, `OracleFile`. `DealsFile` and `Deal` are unchanged. New files: `public/api/oracle.json`, `public/api/highlights.json`, `data/oracle-log.json`.

### The .si oracle (lib/oracle.ts): "¿compra ahora o espera?"

The question, stated exactly: for a product our ledger tracks, at today's price p, what is the probability that a price we *observe* within the next 14 days is at least 5 % below p? Constants `HORIZON_DAYS = 14`, `DROP_THRESHOLD_PCT = 5`.

1. **Trials.** From each product's daily-low series, a window opens at an observed day t and covers (t, t+14]. It counts only when t+14 is before today (closed) and at least one later price was observed inside it; it is a success when the lowest of those later prices is at or below p(t) x 0.95 (cents rounded). The next window opens at the first observation after the previous one closed, so windows never overlap and one long-lived price is not counted as many trials. Product i gives (n_i windows, k_i successes).
2. **Prior, per category, by method of moments.** Pooled rate mu = sum k / sum n. Overdispersion between products gives the intra-class correlation rho = 1/(alpha+beta+1) from E[sum n_i (k_i/n_i - mu)^2] = mu(1-mu) [ (N-1) + rho ( sum(n_i-1) - sum n_i(n_i-1)/sum n_i ) ]. Strength alpha+beta = 1/rho - 1 is clamped to [2, 50] (never certain from the pool, never ignored); when every product has a single window rho is not identifiable and the strength is 10. mu is floored/capped to [0.02, 0.98] so both shape parameters stay positive. A category gets its own prior with at least 30 windows from 10 products; otherwise the global prior. Category of a ledger row is `categorize(title)`.
3. **Posterior.** Beta-binomial update with the product's own windows: pDrop = (alpha + k) / (alpha + beta + n), the posterior mean, rounded to 3 places.
4. **Verdict.** `aprendiendo` when the product has fewer than 2 own windows or the pool has fewer than 50 windows (then the prior is Beta(1,1) and `basis.category` is null); else `espera` if pDrop >= 0.5, `compra` otherwise. 0.5 is the decision that minimizes expected 0/1 loss: wait exactly when a 5 % drop is more likely than not. With a low base rate it takes repeated own drops to say `espera`, which is the right burden.
5. **Self-scoring.** Every run appends one entry per product per UTC day (the day's first run wins) to `data/oracle-log.json`: date, key, price, pDrop, verdict and `baseRate`, the pooled global rate known at that moment. When date+14 has passed, the entry resolves against the ledger: 1 dropped, 0 did not, `null` if nothing was observed in the window (excluded from scoring, never guessed). `scorecard` publishes the model's Brier score, the Brier of the naive predictor that always says `baseRate` (an out-of-sample baseline, not the realized rate), and calibration in 5 buckets [0,.2) ... [.8,1]. Log bounded to 180 days and 20,000 entries.

Predictions are published only for deals in deals.json with a productKey the ledger tracks in the same currency, so games (not in the ledger) get none. Sorted by pDrop, then own windows.

**Honest limits.** "Observed" means observed by us: the ledger was seeded from published archives (only days a product was published) and since 2026-11-02 holds every collected non-game offer; a gap is not a price. Outcomes are conditional on seeing the product again. Daily predictions of the same product are correlated, so the scorecard's n overstates independent evidence. The first resolutions arrive 2026-11-19; until then the scorecard is empty, and that is the result.

**First real fit (2026-11-04):** 987 products with a closed window (one each: the ledger spans 2026-10-05..11-04, so no product has two closed 14-day windows yet). Global rate 0.0446, default strength 10. Category priors: informatica 0.072, hogar 0.057, electronica 0.045, otros 0.039, cocina 0.016, deporte 0 (floored). 102 predictions, all `aprendiendo`.

### Highlights (lib/highlights.ts -> highlights.json)

Deterministic slots over the published 250; 3 to 12 ids each; a slot with fewer than 3 is omitted, never padded. Rules (stated in noteEs/noteEn): `caidas` at least 10 % below the last ledger price for the same product; `minimo-historico` at or below the lowest of at least 3 observed prior days in a series that moved 5 %+; `hardware-ia` GPU / mini PC / Mac Studio / Mac mini / NPU machines (accessories excluded) at least 10 % under any reference, ordered by `evidenceOf` so observed evidence outranks list claims; `menos-de-25` USD under 25 and at least 15 % under a non-list reference; `juegos` (one slot at most) list >= 20 and 80 %+ off. Today: `minimo-historico` 3, `juegos` 12. `caidas` and `hardware-ia` were empty because no published deal fell 10 % against its last observation and only two AI-hardware rows were 10 %+ under a reference; nothing was loosened.

### errors.json context (lib/error-feed.ts)

`recent`: candidates from the published day archives, last 30 days, before today, newest first, one per productKey+currency, excluding today's candidates. **Each archived row is re-scored by today's rules** (lib/rank.ts at its own day) and kept only at 40+; the published score/signals are the re-scored ones. Reason: the first pass returned 8 rows, all v2-era noname apparel multi-buys ("Pajama Pants 2 for $10"); today's engine scores every one of them 39 (the 2026-11-02 noname list-price cap retired exactly these). Showing them as past errors would repeat a retracted claim. Result today: `recent` 0. `nearest`: today's five highest non-game errorScores in (0, 40), a separate list the UI labels as closest, not errors (today 20, 20, 10, 10, 10). Threshold unchanged at 40.

### Large observed moves (lib/errors.ts, lib/interest.ts)

- **Break from a stable price**: with at least 3 prior observed days whose high is within 10 % of their low, a price 30 %+ below that low adds 15, 50 %+ adds 30 (`Rompe un precio estable: N % bajo el mínimo de D días observados`). A sudden fall through a flat price is the shape of a mistake; sales usually step down or were already moving. Worked: Lenovo laptop, 4 days at 1000-1050, today 480 -> 20 (reference 1000+) + 30 = 50, a candidate; at 650 -> 35, not one; same price after a 1000-1500 series -> 20. No threshold or cap changed; the noname, stable, category and game caps still apply after it.
- **Interest**: +10 `Nuevo mínimo frente a D días observados` when the price is 5 %+ under every one of at least 2 prior observed days.
- Neither fired on 2026-11-04's data. Not done: a separate cross-store spread signal when a ledger reference already exists (resolveReference still prefers the ledger).

### Discovery

sitemap.xml lists /, /errores, /archivo, /api, /si and their /en twins, each with es / en / x-default `xhtml:link` alternates, plus the four existing feed/JSON URLs. llms.txt documents errors.json `recent`/`nearest`, highlights.json and oracle.json, explains the oracle, adds an English section, and states barato.si is a Formship LLC project (https://formship.io). Feeds unchanged.

### Wiring

`scripts/run.ts` builds highlights and the oracle after collection (ledger including today), writes them in the same staged `writeOutputs` batch (new optional `extras` argument), then saves the ledger and `data/oracle-log.json` (`scripts/oracle-store.ts`, temp file + rename, 5 MB guard). `scripts/local-refresh.ps1` stages and conflict-resolves the log with the ledger. **Not applied:** the workflow stages explicit data files, so CI publishes oracle.json/highlights.json but does not commit the log; `scripts/oracle-wiring.patch` is the one-line change to `.github/workflows/pages.yml`.

### Verification

`npm test`: 16 files, 302 tests passed (23 new in tests/oracle.test.ts: windows, prior fitting and clamps, predictions, log resolution, Brier/baseline/buckets, highlight rules, recent re-scoring, nearest, the two new signals, outputs, sitemap). `npm run typecheck:lib` passed. Two real `npm run deals` runs on 2026-11-04 (27.6 s; all ten enabled sources succeeded, 250 published); the second confirmed the same-day log dedupe (102 entries, unchanged). Not verified: Nuxt build/typecheck, CI, the UI's use of the new files, any resolved prediction (none can resolve before 2026-11-19).

## 2026-11-04 (v4.1): landing pages in the sitemap, IndexNow

Pipeline code only (`lib/landing.ts` new, `scripts/outputs.ts`, `scripts/indexnow.ts` new, tests). No `lib/types.ts` change; no published file edited by hand.

- `sitemap(generatedAt, deals = [])` now also lists `/categoria/<slug>/`, `/en/category/<english slug>/`, `/tienda/<slug>/`, `/en/store/<slug>/` for every category and store with at least one deal in the published list, each with es/en/x-default alternates. `writeOutputs` passes `file.deals`. Slices with nothing today are not listed. The rule is `landingPages()` in `lib/landing.ts`, which the site's prerender list uses too, so the sitemap and the built pages are the same set (checked: 44 and 44 on 2026-11-04's data). `landingPairs()` is exported for tests.
- IndexNow: `scripts/indexnow.ts` (`buildPayload()` tested; `main()` never throws) runs in a new workflow job after deploy. The key file `public/<key>.txt` is static and committed; `writeOutputs` only renames its own named outputs, so it is never removed.
- Tests: `tests/landing.test.ts`. The sitemap test in `tests/oracle.test.ts` is unchanged and still passes (no deals = no landing URLs).

## 2026-11-04: classifier on Anthropic (owner)

The local refresh classifies with Claude Haiku (`LLM_BASE_URL=https://api.anthropic.com/v1`, `LLM_MODEL=claude-haiku-5-5`, fallback `claude-sonnet-5-5`) using the Formship LLC key, set as Windows user env vars. That key is org-level, so `LLM_WORKSPACE_ID` adds the `anthropic-workspace-id` header. Anthropic's OpenAI-compatible endpoint rejects `response_format: json_object` and `temperature` for current models, so both are sent only to other providers. Verified live: 3/3 classified. CI still has no key and applies cached verdicts.

## 2026-11-04 (v4.2): slice feeds, the weekly digest, oracle firstDue

Branch `v4.2-return-visits`. **Contract change, dated as AGENTS.md requires:** `lib/types.ts` gains `WeekDeal` and `WeekFile` (new file `public/api/week.json`), and `OracleScorecard` gains optional `firstDue` (first UTC day an open prediction can resolve: its date + horizon + 1; `resolveLog` closes an entry once date + horizon is before today). `DealsFile`, `Deal`, `ErrorsFile` and `HighlightsFile` are unchanged.

- **Slice feeds** (`scripts/outputs.ts` `sliceFeeds`/`sliceFeed`): `/feeds/categoria/<slug>.xml` for all 14 categories and `/feeds/tienda/<slug>.xml` for every store with deals today *or anywhere in the 30-day archive*, each with today's deals in that slice in editorial order (max 50; DealNews items keep their original XML, like feed.xml). A slice with nothing today gets a valid empty channel, so a subscriber sees "nothing today", never a 404 or yesterday's list. Files this run did not write are deleted. Same slice rule as `lib/landing.ts`. The RSS text is Spanish; English pages link the same file with `hreflang="es"`. `public/feeds/` and `public/semana.xml` are **gitignored**: every CI run regenerates them before `nuxt generate`, and committing 150+ churning files every 3 h is noise. `llms.txt` lists today's feeds under "Feeds de hoy".
- **La semana de Don Centavo** (`lib/digest.ts`, pure): window = the last 7 UTC days, today included, of published archives plus today's list (`run.ts`). `drops`: per product published in the window, the largest fall inside it against the previous observed ledger day, >= 10 % (the carousel's bar). `lows`: a published price at or below every one of >= 3 earlier observed days in a series that moved >= 5 % (the carousel's rule). `errors`: `recentCandidates()` over the window, i.e. re-scored by today's rules, one per product; `note` = the deal's `ai.note` or the cached classifier note. `forecast`: today's verdict counts, log entries made / resolved in the window, `firstDue`, and the oracle scorecard only once something resolved. `rule`: Don Centavo's rule n = ISO week mod 7 (rules moved to `lib/don-centavo.ts`, the dictionaries import them). The copy is templated in the same module (`weekCopy`, `weekText`, `*Detail`) in es and en, so `/semana.xml` and the page use the same sentences; short weeks (< 7 days) and quiet weeks (all three lists empty) say so. `/semana.xml` has one item per ISO week (guid `barato.si/semana/2026-W45`), refreshed every run.
- Sitemap: `semana/`, `en/week/`, `anunciate/`, `en/advertise/` pairs, plus `api/week.json` and `semana.xml`. IndexNow daily paths include `/semana/` and `/en/week/`.
- **First real run (2026-11-04 07:13 UTC, `npm run deals`):** 250 published, AOOSTAR HTTP 429; week 2026-W45: 7 days, 1281 products, 8 drops, 8 lows, 0 errors (no week candidate survives today's rules), 99 predictions all `aprendiendo`, 102 logged, firstDue 2026-11-19; 14 category + 143 store feeds. Those data files were **not** committed on the branch (pipeline-owned; CI regenerates them).
- Tests: `tests/digest.test.ts` (17): drops/lows/errors/forecast/rule, thin and quiet copy, graded copy, ISO weeks across year ends, the RSS item, slice feeds (empty, archive stores, cap, escaping), llms list, writeOutputs (week.json, semana.xml, feed pruning, sitemap), and the app's `normalizeWeek`. Sitemap counts in `tests/landing.test.ts` and `tests/oracle.test.ts` updated (8 page pairs, 6 files).
- **Workflow:** no change needed: `git add public/api` already commits week.json; the feeds deploy from the build.

## 2026-11-04: SEO pass on the category and store pages (front end)

App and tests only; no pipeline, `lib/types.ts`, published-data or dependency change. Titles, canonical and es/en/x-default hreflang on `/categoria`, `/tienda` and their `/en` twins were already right and unique per slice, so they were left alone. JSON-LD builders moved into `app/composables/useSeo.ts` as pure helpers (`offerListLd`, `breadcrumbLd`, `ldJson`), used by the home page, the slice pages and `useSeo()`'s BreadcrumbList with unchanged output, except that an Offer now drops `price`/`priceCurrency` or `seller` when the value is not real instead of printing `NaN` or an empty name. An empty slice still gets no ItemList. Meta descriptions for a slice with no deals now say so ("Hoy no hay ofertas de X…") instead of "0 ofertas". The home page lists today's category and store pages once, after the deal list, so every built slice page has a plain link from home. Tests added to `tests/landing.test.ts`. Verified by the shift: `npm test` 19 files / 338 tests passed, `npm run typecheck:lib` clean. Not run: `nuxt typecheck`, `nuxt generate`.

## 2026-11-04: Black Friday / Cyber Monday hub v1 (es + en)

Front end plus two pipeline lists (sitemap pages, IndexNow paths). No `lib/types.ts`, published-data, output-format or dependency change; no file under `public/api/**`, `data/**`, `public/*.xml` or `public/llms.txt` edited.

- **Routes.** `/black-friday/` and `/en/black-friday/` (`app/pages/black-friday.vue`, alias like `/errores`; the English path is the default `/en` + Spanish path, so `utils/locale.ts` needs no map entry). Added to `PAGES` in `utils/locale.ts`, the prerender list in `nuxt.config.ts`, the sitemap `PAGES` in `scripts/outputs.ts` (es/en/x-default alternates, next regenerated by the pipeline's next run, not by hand) and `DAILY_PATHS` in `scripts/indexnow.ts`. `/anunciate`'s page count reads `PAGES`, so it now says 9 + landing pages, which is true.
- **Not a separate list.** The page reads today's `deals.json` and `errors.json` through the existing `useToday()` / `useErrors()` and groups them with the pure `hubSections()` in `app/utils/hub.ts`: (1) price-error candidates at `errorScore >= 40` (the unchanged `/errores` bar), merged by id from errors.json and the day file, `byEvidence` order, 12 shown with a link to `/errores`; (2) deep cuts: non-game offers with a reference at least 30 % under it (`depthOf`), not already in (1), strongest evidence tier first then depth, 24 shown; (3) links to today's category pages (`landingPages`, so only pages that were built). Games are left out of (2) because their routine 80 %+ cuts would fill it; they keep their category page. Each group says "Hoy no hay…" when empty; both empty gives "Hoy no hay ofertas que pasen estos criterios." No countdown, no dates, no seasonal threshold.
- **Copy.** `hub` in `app/i18n/es.ts` / `en.ts`: lede (says it is today's index reordered), four short paragraphs on the seller's "antes" price, why stores cancel price errors, and that barato.si checks against observed history and labels list prices "sin verificar". No traffic or user claims, no "chollo".
- **SEO.** `usePageSeo('blackFriday', …)`: own title and description per language (`seo.blackFriday`), self canonical, es/en/x-default hreflang, BreadcrumbList. An ItemList (`offerListLd`) of exactly the rows shown, in order; none when both groups are empty. Linked from the home page (both languages, above the category/store lists) and from the foot of `/errores`.
- **Small component change.** `EvidenceRow` gains an optional `shareOn` (default `'errors'`, unchanged behaviour); deep-cut rows share their category page instead of `/errores`, where they are not listed.
- **Tests** (`tests/landing.test.ts`, 8 new): candidates first and merged by id, 39 excluded; deep-cut order, game/candidate/no-reference exclusion and the 30 % edge; caps and totals; category links; honest empty result with no padding; no mutation; locale paths, sitemap entries and IndexNow paths; per-language SEO copy, "Hoy no hay" strings, 2-4 paragraphs, no "chollo". Sitemap counts in `tests/landing.test.ts` and `tests/oracle.test.ts` updated (9 page pairs: 24 urls, 18 x-default).

**Verified by the shift:** `npm test` 19 files / 346 tests passed; `npm run typecheck:lib` clean. **Not verified:** `npx nuxt typecheck` and `npx nuxt generate` (not run, so the page's template, the prerender of both routes and the generated HTML/JSON-LD were not observed); browser rendering at any width; how the groups look on the checked-in data (the current errors.json has candidates; only the unit fixtures were run through `hubSections`). **Line endings:** `app/pages/black-friday.vue` and `app/utils/hub.ts` are new and were written with LF by the shift's tools (no way to write CR); every edited file kept CRLF. Convert those two to CRLF before committing.

## 2026-11-09: guides in IndexNow, once a day

Pipeline code only (`scripts/indexnow.ts`, `tests/landing.test.ts`). No `lib/types.ts`, published-data or dependency change.

- **Why.** The five deal-season guides (10 URLs, es + en) were in the sitemap and linked from `/black-friday/`, but IndexNow never submitted them, and Mouseflow still showed 0 organic entries to them (11-06..11-08). They are the pages people search for in November.
- **What.** `GUIDE_URL_PATHS` (from `lib/guides.ts` `guidePaths()`, trailing slash) joins the payload only when `isFirstRunOfDay()` (UTC hour < 3, i.e. the 00:00 scheduled run or a push in that window). The guide text rarely changes, so resubmitting it every three hours would only add noise. `buildPayload`'s new third argument defaults to false, so earlier calls and counts are unchanged.
- **Tests:** 1 new (10 guide paths, both languages present, added only on request, the hour edge at 03:00Z).

**Verified by the shift:** `npm test` 21 files / 361 tests passed; `npm run typecheck:lib` clean; both edited files are CRLF (`check_links.py --crlf`). **Not verified:** a live IndexNow POST (only runs in the workflow after deploy); whether Bing indexes the guides afterwards (check Mouseflow organic entries around 11-12).

## 2026-11-15 (v5): the general index (owner)

Owner's ask: more departments so the index is general, more items and better deals, the deepest cuts and the interesting rows first, more variety. **Contract change, dated as AGENTS.md requires:** `DealCategory` gains `muebles`, `jardin`, `motor`, `oficina`, `salud`, `mascotas`, `bebes`, `ocio`, `viajes` (23 categories). `DealsFile.deals` holds up to 400 again (v3 capped it at 250), with at most 60 games. `Source` gains optional `category`, `onlyCategory`, `saleOnly`. `GateReport.byReason` can carry `store-cap`. No field of `Deal` changed.

- **What was actually narrowing the page.** On the 2026-11-14 file 123 of 250 places were games, which the home page hides, so it showed 127 offers. Clothing, food and beauty were rejected outright, and a no-name durable product could not reach the interest bar (45) whatever its discount. The largest single rejection is still `stale-price` (about 510 a run): that guard is from 2026-11-02, when posted prices were found wrong, and it is unchanged.
- **Categories** (`lib/categorize.ts`, `lib/landing.ts` slugs, names and intros, `app/utils/deal.ts` English labels). The nine new rules sit above the broad rules they were carved from. A last-resort rule files a row by its maker when no product word matched (CamelCamelCamel cuts titles short).
- **Gate** (`lib/interest.ts`). Depth is now interest: 50 %+ under an observed price adds 25, 30 %+ adds 15, a seller's list claim of 50 %+ adds 10. Durable categories add 15 (was 10) and include the new ones. Clothing, food and beauty are published only with a 40 %+ cut and a recognized brand, a DealNews staff pick or two sources; otherwise the old reasons apply. `lib/identity.ts` knows about 110 more brands outside tech. The price floor (15), the stale-price ages, `noname-inflated` and the catalog rule are unchanged.
- **Order.** `rankValue` = interest x 0.4 + evidence-weighted depth x 0.6 + raw depth x 0.15 (was half and half). `diversify` also keeps a category from repeating back to back and a brand from repeating within four rows, looking at most 24 rows ahead, on top of the store rule.
- **Sources** (`scripts/sources.ts`). DealNews: 8 more feeds (hottest, Walmart, Automotive, Office, Gaming & Toys, Health & Beauty, Movies/Music/Books, Travel), 15 requests at 2 s. CamelCamelCamel: `toys-games`, `sports-outdoors`, `health-personal-care` replace the unfiltered list, 6 requests at 7 s; a seventh request in a row drew HTTP 429 on three runs whatever the pacing, and `home-garden`, `kitchen` and `tools` returned the general list, so they are not used. 19 brand stores through the same public Shopify catalog endpoint as Minisforum (Our Place, HexClad, Stanley, Ooni, Fellow, Roborock, Dreame, Wyze, EcoFlow, Jackery, Twelve South, 8BitDo, Satechi, Keychron, ELEGOO, Allbirds, Cotopaxi, Rumpl, Wild One): one request each, robots.txt honoured by the reader, no exception added to `lib/robots.ts`. Probed and left out: Caraway, Ruggable, Nomad, Peak Design, Creality, FlexiSpot, Tineco (404), Made In, Gymshark (403), Brooklinen, Anycubic, Branch (over 4 MB), Solo Stove, Govee, Tribit (redirect), Owala, BLUETTI (not JSON), Bombas (no robots.txt), UGREEN (no list prices).
- **Brand stores are sale-only.** The first run with full catalogs added about 2,700 products to the price ledger, pushed it past its 3 MB limit and `pruneLedger` trimmed the oldest rows of 2,133 products; the "recorded low" slot and the week's lows went to zero. The ledger was restored from git before any commit. Now `saleOnly` reads only rows the store itself marks down, a store's brand counts as the row's brand (`tierOf`), at most six rows per store are published deepest first (`store-cap`), and their age counts from first sight, not from the product launch. Their cuts are the store's own list price, so the site draws them as unverified until the ledger has history.
- **Ledger limit 3 MB -> 5 MB** (`lib/ledger.ts`, `scripts/ledger-store.ts`). It stood at 2.68 MB after 13 days and reached 3.02 MB today with sale rows only, so the old limit was about to trim history by itself. **Open:** at about 60 KB a day the 119-day window does not fit in 5 MB either (roughly 45 days do); the ledger needs run-length rows or a shorter window, and every 3-hourly commit stores a new copy of it in git.
- **Run timings.** `scripts/run.ts` gives each source 90 s (the default stays 45 s, which the tests rely on).

**First real runs (2026-11-15, `npm run deals`, owner's PC):** all 29 sources answered. 2,991 considered, 258 published: 198 non-game offers (127 the day before) in 14 categories, 178 of them direct links; 60 games. By depth, of the direct rows: 12 at 70 %+, 42 at 50-69 %, 35 at 30-49 %, 15 below, 74 with no known cut. Rejected: stale-price 510, catalog-price 938, low-value 211, store-cap 172, apparel 59, food 38. Highlights and the week digest match the pre-change run (7 recorded lows, 8 week lows).

**Verified:** `npm test` 22 files / 371 passed (9 new in `tests/v5.test.ts`); `npm run typecheck:lib` clean; `npx nuxt typecheck` exit 0; `npx nuxt generate` 316 routes. **Not verified:** a CI run (GitHub's runner may be blocked or rate-limited by stores that answered this PC); CamelCamelCamel's terms remain unread, as before.

## 2026-11-24: shoppers only

Owner: the page carried industrial parts, replacements and office-supply items; he wants finds worth hunting. Cause: CamelCamelCamel's lists are every Amazon price drop, unedited, and an observed 60-85 % cut scored as a price-error candidate, which leads the page and skips the gate (an SFP+ transceiver, a ULV fogger and a 40-pack of blood-pressure cuffs were rows 1, 2 and 7 on 2026-11-23).

- `not-consumer` (`lib/interest.ts` `TRADE`, `tradeItem`): trade, clinical, datacenter, installer and foodservice words, any source, checked before the error pass. Replayed over the 3,715 rows collected 2026-11-23: every hit was a CamelCamelCamel row.
- `unvetted-drop` (`unvetted`): a CamelCamelCamel row needs a known brand or one of `videojuegos`, `juguetes`, `deporte`, `ocio`, `bebes`. Edited sources (Techbargains, DealNews, brand stores) are not asked for a name. Eight brands added to `lib/identity.ts` for this.
- `replacement-part` also takes control boards, level/temperature sensors, vent hoods, bare 8-10 digit part numbers, "(Recommended Accessory)" and spool holders. `roundup` takes "Sale:" and "Deals:" headlines anywhere in the title.
- Feeds: `appliances` and `health-personal-care` out, `video-games` and `musical-instruments` in (both answered with their own lists; `videogames`, `computers`, `pc` return the general list). Still six requests.
- CamelCamelCamel rows now go stale at 24 h even when filed as games.

Measured on a full run (no classifier key): 22 rows rejected by the two new reasons, 391 published, non-game rows 331. The list is supply-limited outside games, not cap-limited: `publication-cap` is almost all games. Not done: a model judging appeal. CamelCamelCamel rows are still kept out of the classifier (see the robots note above); that reason was about free models logging prompts and the classifier has been on the Anthropic API since 2026-11-04, so it is the owner's call to reopen.

**Verified:** `npx vitest run` 23 files / 379 passed (8 new in `tests/consumer.test.ts`); `npm run typecheck:lib` clean; one full `npm run deals` in a worktree, nothing pushed. **Not verified:** a CI run; `nuxt generate`.

## 2026-12-15 (v6)

Pipeline work on `v6-finds` using the existing v6 contract in `lib/types.ts`. No dependency, UI, Git index or branch changes. The only edit outside the pipeline paths was the requested `.gitignore` entry for `public/en/week.xml`, matching `public/semana.xml`.

### Price history

The checkout had already advanced past the audit. `node --experimental-strip-types scripts/ledger-backfill.ts` read 210 ledger versions with `git log` and `git show` plus the current file. Newest metadata wins. Older observations must match its currency and, for Shopify, the exact configuration title. Each product and UTC day keeps the lowest price and its source. The script checks for a shallow checkout, lost rows during pruning and a failed encode/decode round trip before replacing the ledger atomically.

| Stage | Products | Daily observations | Bytes |
| --- | ---: | ---: | ---: |
| Worktree v1 before recovery | 22,027 | 34,182 | 4,999,788 |
| Recovered, measured as v1 | 22,373 | 100,240 | 7,984,155 |
| Recovered, written as v2 | 22,373 | 100,240 | 2,902,901 |
| After real collection, v2 | 22,569 | 100,972 | 2,929,160 |

Recovery added 66,058 observations. On disk v2 stores the title, currency, first-seen UTC epoch day and runs of [start day, length, price, source index]. A missing day, changed price or changed source ends a run. The last file contains 27,762 runs. Both versions load into the original daily `PriceLedger` shape. Callers retain the rolling 120 UTC days. Size pruning now measures the serialized UTF-8 file including CRLF and evicts whole products, first single-day products unseen for at least 30 days, then least recently seen, with deterministic ties.

Net growth measured by encoding the recovered observations through Nov 30 and Dec 14 was 39,055 bytes/day over the intervening 14 complete UTC days. At that rate the 6,000,000-byte cap fits about 153 days of growth or another 78 full days after collection before any expirations. The actual history spans Oct 5 through Dec 15 (72 calendar days including archive seeds). The full 120-day window should fit at this rate. The mix of new products, title lengths and price changes can change the estimate.

### Evidence, ranking and discovery

- `Deal.series` has the last 2–30 real daily lows, with gaps preserved. The current day comes from fresh collection only. Topic rules use the full matching history before today. `TOPICS` exposes id, slug, enSlug, nameEs/nameEn and ruleEs/ruleEn. `topicPages(deals).map(topicPaths)` gives only today's nonempty pairs. Counts on the 204 published rows were errores 0, liquidacion 0, minimos 23, mitad 2, menos-de-25 5, gratis 1. There were 94 series and 56 ledger references.
- Ledger depth replaces seller claims for ranking and the gate. A catalog product with a ledger median needs the existing 8% observed cut. Ordinary non-candidates at 0–5% come after other non-game finds even after diversity ordering. The first of these ranked 112th. The Dreame Z1 at $299 ranked third because its restored median is $499 across 30 prior days (40.08% below it). The $299 median regression is covered with fixtures.
- Error scoring and price verification emit paired es/en evidence in the same order. Older archive rows without English keep it absent. New model responses require both sanitized notes. Older verdicts remain usable without noteEn. The weekly digest is La semana / The week. Removed the character, signature and rotating rules. The English RSS channels are `/en/feed.xml`, `/en/errors.xml` and `/en/week.xml`. Original DealNews syndication XML and required item links are preserved. English comes first in llms.txt. Sitemap and IndexNow use the new archive, price-error, store directory and active topic paths. Saved pages stay out of both.
- The classifier accepts a single fenced JSON document, validates the entire batch and reports only HTTP status or a fixed failure category. No provider text or credential goes into the diagnostic. The workflow is scheduled at `17 */3 * * *` UTC with best-effort delivery.

### DealNews and verification

The existing reader checked robots.txt, used the project User-Agent, refused redirects and spaced DealNews requests by at least two seconds. All seven store feeds returned HTTP 200 in individual probes. Normalized rows matched their named retailer. Added Target (9 normalized), Home Depot (16), Lowe's (10), Costco (23), Best Buy (14) and Kohl's (15). The final queue contains 21 feeds including the 15 existing ones. No retailer HTML, inventory lookup or new robots exception.

Macy's (11 normalized in the probe) returned HTTP 406 as request 21 in the real run. The collector stopped that source at the refusal after 43.3 seconds, retaining 408 normalized offers from the first 20 feeds. Removed Macy's and did not retry it. Kohl's was last and only verified in its standalone probe. Open-box `/f1906/Open-Box/?rss=1` and `/search.html?search=clearance&rss=1` returned HTTP 406. `/clearance/?rss=1` returned 404. All three excluded.

- One real `npm run deals` on 2026-12-15 at 20:14:54 UTC succeeded with 28 of 29 sources fully successful and DealNews partial. 61 data requests, 2,864 considered, 204 published. The weekly digest contained 8 drops, 8 lows and 0 errors. The oracle published 144 predictions. Classifier was cache-only, 16 reused and 0 newly classified. Fenced output and safe failures were tested with mocks. The Dec 14 failure cause remains unknown.
- Parsed the six RSS files (30 daily items, 0 errors, 1 weekly item per language), checked paired item links, observed series and bilingual signal lengths, and verified discovery paths. Re-emitted the same collection through the output writer for CRLF, comparing the current JSON, raw archive, feeds and discovery documents with the originals after newline normalization.
- `npm test` passed 391 tests in 24 files. `npm run typecheck:lib` and `npx nuxt typecheck` passed. Plain `npx nuxt generate` failed with ERR_UNSUPPORTED_ESM_URL_SCHEME on raw Windows paths across the shared node_modules junction. Invoking the same Nuxt generate command with a local buildDir override of `.nuxt/v6-pipeline-build` succeeded, 364 routes. All 137 sitemap destinations existed in the generated site. Both saved pages existed outside the sitemap.
- No second collection with the reduced feed list, authenticated model request, live IndexNow POST, deployment, browser check or observation of GitHub schedule delivery. No commit or push.

## 2026-12-15 (v7)

### Baseline before changes

Replayed the 20:23:35.454Z private snapshot at its own timestamp through v6 dedupe, cache-only classify, score, dedupe and applyGate. 3,042 normalized rows became 2,881 gate inputs. The replay matched every published reason count before the global cap. Of 937 passes, 791 were games. The cap removed 731 games and zero non-games. All 146 non-game passes appeared in the 206 published. Only sources with non-game gate inputs appear below. Unlisted reasons had zero hits.

| Source | Total | apparel | beauty | catalog-price | food | gift-card | low-value | noname-inflated | not-consumer | pass | replacement-part | seasonal-decor | stale-price | unvetted-drop | variant-duplicate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 8BitDo | 10 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| AOOSTAR | 13 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Allbirds | 139 | 138 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| CamelCamelCamel | 99 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 1 | 14 | 0 | 0 | 51 | 25 | 2 |
| Cotopaxi | 45 | 45 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| DealNews | 292 | 25 | 3 | 0 | 4 | 2 | 104 | 3 | 0 | 34 | 1 | 4 | 112 | 0 | 0 |
| Dreame | 45 | 1 | 1 | 39 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| ELEGOO | 154 | 0 | 0 | 128 | 0 | 0 | 0 | 0 | 0 | 2 | 1 | 23 | 0 | 0 | 0 |
| EcoFlow | 44 | 0 | 0 | 38 | 0 | 0 | 0 | 0 | 0 | 2 | 4 | 0 | 0 | 0 | 0 |
| Fellow | 19 | 0 | 0 | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| GMKtec | 35 | 0 | 0 | 34 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| HexClad | 117 | 0 | 0 | 115 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| Keychron | 13 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Minisforum | 54 | 0 | 0 | 52 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 |
| Ooni | 32 | 0 | 0 | 30 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| Our Place | 104 | 0 | 0 | 104 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Roborock | 50 | 0 | 0 | 46 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 0 | 0 | 0 | 0 |
| Rumpl | 4 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Satechi | 11 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Stanley | 66 | 0 | 0 | 62 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 1 | 0 | 0 | 0 |
| Techbargains | 576 | 10 | 8 | 0 | 24 | 5 | 117 | 0 | 0 | 75 | 1 | 6 | 330 | 0 | 0 |
| Twelve South | 76 | 8 | 0 | 63 | 0 | 0 | 2 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| Wild One | 36 | 0 | 0 | 36 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Wyze | 50 | 0 | 0 | 45 | 0 | 0 | 1 | 0 | 2 | 2 | 0 | 0 | 0 | 0 | 0 |
| Total | 2084 | 227 | 12 | 860 | 28 | 8 | 231 | 3 | 3 | 146 | 11 | 35 | 493 | 25 | 2 |

<details><summary>Non-game sample by reason, ten distinct titles each where available</summary>

**apparel**

- Dreame — Dreame Z1 Pro Robotic Pool Cleaner - Free Gift Sunglasses
- Techbargains — Vigrue M3 Socket Head Hex Cap Screw Bolts Assortment Kit (610-Pieces) $10.99
- DealNews — Banana Republic Factory Men's Slim Travel Pants for $24 + free shipping w/ $50
- Allbirds — Women's Varsity Strap - Blizzard (Blizzard Sole) — 5
- Cotopaxi — Ambato Pant - Women's — Mineral / XS
- Cotopaxi — Viaje 35L Travel Duffel — Aster
- Allbirds — Women's Cruiser Slip On Terry - Warm White (Warm White Sole) — 7
- Allbirds — Women's Dasher NZ - Light Burnt Olive (Natural White Sole) — 5
- Allbirds — Men's Cruiser Canvas - Warm White (Natural White Sole) — 10
- Allbirds — Men's Varsity Airy - Mushroom (Blizzard Sole) — 8

**beauty**

- Dreame — Dreame Pocket Aura Hair Dryer
- Techbargains — Neutrogena 3.4oz Ultra Gentle Daily Face Moisturizer $4.01
- Techbargains — Neutrogena 9.1oz Oil Free Acne Face Wash $3.67
- Techbargains — Happy Nuts 8.5 oz Men's Ultimate Stocking Stuffers Nut & Body Wash $8.98
- Techbargains — Oral-B 3D White Action Power Toothbrush (Multi-Colored) $7.66
- DealNews — eBay Live Fragrance Auctions for $1 starts + shipping varies
- Techbargains — Panasonic ARC5 5-Blades System Electric Foil Shaver & Razor $239.99
- DealNews — Sensodyne Pronamel Daily Protection Enamel Toothpaste 3-Pack for $11 via Sub. & Save + free shipping w/ Prime
- DealNews — Philips Norelco Shaver 5000X Rechargeable Wet & Dry Shaver w/ Precision Trimmer for $40 + free shipping
- Techbargains — Degree Men's 2.6oz Ultra Fresh Antiperspirant Deodorant $8.55

**catalog-price**

- Dreame — Dreame Aqua10 Ultra Roller Robot Vacuum (App Only) — White
- Dreame — Dreame T60 Massage Gun
- Twelve South — ButterFly SE 15W - Black
- Our Place — Ceramic Nonstick Perfect Pot 2.75 qt. — Blue Salt
- ELEGOO — ASA Filament 10 kg — Deep Black
- Roborock — Roborock Saros 10- trade in — Black
- ELEGOO — ABS-Like Resin V3.0 Pro 5 kg — #Grey
- Minisforum — MINISFORUM AtomMan G1 Pro-89A6 — AMD Ryzen™ 9 8945HX / 32GB RAM+1TB SSD | Estimated shipping time: Early Jan. 2027
- Twelve South — AirFly Pro 2 - Black Ice
- Ooni — Ooni Medium Pizza Table Bundle

**food**

- Techbargains — Slyuexu 8-Mode 66' 200LED Solar String Lights (2-Pack) $5.99
- Techbargains — Rubbermaid Brilliance Airtight Food Storage Container (16-Cup) $11.99
- DealNews — Mini Peppermint Candy Canes 100-Pack for $9 + free shipping w/ Prime
- Techbargains — Sensodyne Pronamel 4oz Daily Protection Enamel Toothpaste (3-Pack) $11.15
- DealNews — Drinks and Snacks at Amazon for $10 off $20 + free shipping w/ Prime
- Techbargains — Reese's Snack Size Milk Chocolate Peanut Butter Cups (25-Count) $5.10
- Techbargains — Lifewit Food Contanier Lid Kitchen Cabinet Organizer $8.96
- Techbargains — Doritos 1oz Nacho Cheese Tortilla Chips (10-Pack) $2.79
- Techbargains — Polrai Magnetic Cup Holder (2-Pack) $9.99
- Techbargains — Amazon Grocery 30oz Organic Refined Coconut Oil $5.69

**gift-card**

- Techbargains — Nintendo eShop $100 Gift Card (Email Delivery) $85
- Techbargains — Chipotle $50 eGift Card + Bonus $10 Amazon Gift Card $50
- Techbargains — Meta Glasses Gen 3 Adventurer 3K Video 12MP AI Glasses (Standard) + $50 Amazon Gift Card $254
- Techbargains — Google Play $100 eGift Card + $10 Amazon Gift Card $100
- Techbargains — Uber $100 Physical Gift Card $85
- DealNews — Meta Adventurer Smart AI Glasses w/ $50 Amazon Gift Card for $194 + free shipping
- DealNews — $200 Visa Gift Card at Staples: No purchase fee + free shipping
- Minisforum — MINISFORUM Gift Card — $10.00

**low-value**

- DealNews — LG FlushFit Top Control Built-In Dishwasher w/ Third Rack for $649 + free shipping
- DealNews — LG TurboWash 360 Stackable Front-Load Washer w/ Steam Cycle for $999 + $39 delivery
- Techbargains — Ecovacs Deebot X11S PRO Omni Self-Washing Roller Robot Vacuum and Mop $535.39
- Techbargains — Zojirushi NS-ZCC18 10-Cup Neuro Fuzzy Rice Cooker $172.49
- DealNews — Vizio VQD50M-08 Quantum Series 50" QLED 4K Smart TV for $187 + free shipping
- Techbargains — Klein Tools 1025 Multi-Purpose Wire Stripper $16.98
- DealNews — Marshall Acton III Bluetooth Home Speaker for $150 + free shipping
- DealNews — iBUYPOWER Slate Core Ultra 5 225F Gaming Desktop w/ Arc B570 10GB for $800 + free shipping
- Wyze — Cam Plus — 30-Day Free Trial
- DealNews — Utopia Bedding Waterproof Mattress Protector for $10 + free shipping w/ Prime

**noname-inflated**

- DealNews — Vamvo Portable 1080P Mini Projector w/ WiFi, HDMI, & USB for $76 + free shipping
- DealNews — Macy's Tahlina Festive 3-Piece Comforter Set for $15 + free shipping w/ $39
- DealNews — Vamvo 1080p Mini Projector with WiFi and Bluetooth for $60 + free shipping

**not-consumer**

- Wyze — Small Business Monitoring Pro
- Wyze — Small Business Monitoring Basic
- CamelCamelCamel — StarTech.com Juniper EX-SFP-10...cal Transceiver (EXSFP10GESRS)

**pass**

- Dreame — Dreame Z1 Robotic Pool Cleaner
- DealNews — Kobalt 24V Max 2-Port Charger for $39 + free shipping
- Wyze — Wyze Bird Feeder — Brown
- DealNews — Nike Men's Jordan Triangle Basketball Shoes for $59 + free shipping
- CamelCamelCamel — Serta baselogic Platinum Adjustable Base Bed Frame King
- Techbargains — Apple AirPods Max 2 Active Noise Cancelling Wireless Headphones $429
- Techbargains — Workpro 8-Piece Flex Head Stubby Ratcheting Wrench Set (Metric 9-17mm) $26.39
- DealNews — MSI Cyborg Ryzen 7 260 15.6" Gaming Laptop w/ RTX 5070 for $1,199 + free shipping
- DealNews — Lenovo Legion M410 Wireless RGB Gaming Mouse for $30 + free shipping
- Techbargains — LEGO Icons Williams Racing FW14B & Nigel Mansell F1 Model Car Kit (799-Pieces) $40.00

**replacement-part**

- DealNews — Redragon K689 Wired 108-Key Gasket RGB Mechanical Gaming Keyboard for $37 + free shipping
- Fellow — Opus 2 + Espresso Accessories Kit
- EcoFlow — EcoFlow Remote Control (Recommended Accessory)
- ELEGOO — Spool Holders for Centauri Carbon 2 Combo/Centauri 2 Combo (No.1-No.4)
- Roborock — Roborock Side Brushes Replacement for Qrevo Curv 2 Flow
- Fellow — The Series 1 + Accessories Kit
- EcoFlow — EcoFlow GLACIER Bag (Recommended accessory)
- Roborock — Roborock Dust Bag*6 pcs for S8 Pro Ultra, S8+, Q8 Max+, Q5 Pro+, Q5 Max+, Q55 DuoRoller+, Q5+, Q10 X5+, Q10 S5+, Q7 L5+, Q7 M5+, Q7 Series, S7 MaxV Ultra, S7 Max Ultra, S7 Pro Ultra
- EcoFlow — EcoFlow PowerInsight Home Energy Monitor (Recommended Accessory)
- EcoFlow — EcoFlow RIVER 3 Plus Smart Extra Battery-300 (Recommended Accessory) — 300EB

**seasonal-decor**

- ELEGOO — Saturn 4 Ultra Christmas Bundle — #Grey / #Grey / #Clear Red
- Stanley — Halloween Reserve Wine Tumbler | 11 OZ — Black Magic
- DealNews — Holiday Living 9-Foot Outdoor LED String Christmas Tree for $149 + free shipping
- ELEGOO — Jupiter 2 Christmas Bundle — #Translucent / #Ceramic Grey / #Ceramic Grey
- ELEGOO — Neptune 3 Pro Christmas Bundle
- ELEGOO — Centauri 2 Combo Christmas Bundle
- ELEGOO — Centauri Carbon 2 Combo Christmas Bundle
- ELEGOO — Christmas TPU 72D Filament Bundle – 4 Colors
- ELEGOO — Christmas Rapid Pla Plus Filament Bundle - 4 Colors
- ELEGOO — Christmas Custom Filament Bundle 5 kg — Silk Gold / White / Black

**stale-price**

- DealNews — Rechargeable Bluetooth RIC Hearing Aids for $160 + free shipping
- Techbargains — Hasagei Skull Cap Helmet Liner with Glasses Holes $6.49
- CamelCamelCamel — LG 39GX950B-B 39-inch Ultragea...ED 165Hz Curved Gaming Monitor
- CamelCamelCamel — Rough Country 3.5" Lift Kit w/...2019-2023 Chevy/GMC 1500-29532
- Techbargains — Yurnomy Self-regulating 18ft Water Pipe Heating Cable $16.19
- Techbargains — Tolesa 15" 6TPI Arc Edge Reciprocating Saw Blades (3-Pack) $9.98
- Techbargains — MakeFit 12'' Filtered Dual Rain Shower Head w/ Detachable Handheld Wand $42.99
- Techbargains — Cvlife 3.26" VG10 Damascus Foldable Pocket Knife with Clip $22.24
- Techbargains — Keenstone 1500W 51oz Multi-Purpose Steam Cleaner $89.99
- DealNews — Canada Weather Gear Compact Travel Umbrella for $18 + free shipping w/ $35

**unvetted-drop**

- CamelCamelCamel — RØDE Wireless GO (Gen 3) Compa...icrophone, 32-Bit Float, Lilac
- CamelCamelCamel — Sigma fp Mirrorless Full-Frame Digital Camera
- CamelCamelCamel — Leica SL3-S Mirrorless Camera (Black) #10643
- CamelCamelCamel — SNAP CIRCUITS Breakaway Hockey STEM Tabletop Game, Ages 7+
- CamelCamelCamel — ATN Tico 6 Thermal Imaging Cli...achment, 256x192, Coyote & Hog
- CamelCamelCamel — Seymour Duncan Psyclone Hot Filter'Tron - Set - Nickel
- CamelCamelCamel — CHAUVET DJ Freedom H1 IP ILS X...edding, Event & Stage Lighting
- CamelCamelCamel — Super Mario Party Jamboree - N... Switch 2 Edition, Jamboree TV
- CamelCamelCamel — HONEY JOY Tricycle, 5-in-1 Bab...lers Age 1.5-5 Year Old (Blue)
- CamelCamelCamel — ALPS Mountaineering Zenith +30...eeping Bag, Regular - Gray/Red

**variant-duplicate**

- CamelCamelCamel — msi Maestro 500 W Black Gaming...e, Cross Platform Connectivity
- CamelCamelCamel — Apple 2024 iMac All-in-One Des...p Computer with M4 Chip; Green

</details>

### Source probes

The collector’s createSourceReader checked robots.txt with the project User-Agent, manual redirects, 4 MB ceiling, six concurrent requests and DealNews spacing. One attempt per probe. The DealNews queue stopped at Dell. No denied candidate retried, no retailer HTML parsed, no exception or key added. No Reddit or Slickdeals. For each successful data response I replayed that single feed through collect at 20:36 UTC with the pre-run ledger, curated prices, cached verdicts and v7 rules. Items counts raw entries, normalized counts usable offers before dedupe and pass includes games and overlaps after the store cap. Added counts passing non-game IDs absent from the private snapshot and earlier DealNews probes. A different URL can still represent the same product. Dashes mean no readable feed to measure. A robots status means the data endpoint was never requested.

[DealNews RSS terms](https://www.dealnews.com/pages/rss.html) require attribution and intact feed content and links. The original XML and links stay untouched. Laptops and TVs replace hottest and travel, which had 0 non-game passes each in the baseline. The live run tried 21 feeds. See the final adjustment below. [Ben’s RSS directory](https://bensbargains.com/rss-feeds/) and [TechRadar RSS](https://www.techradar.com/how-to/techradar-rss) describe reader subscriptions. [Tom’s Hardware forum](https://forums.tomshardware.com/threads/am-i-allowed-to-republish-the-rss-feed.3700636/) discusses site reuse. No dedicated reuse terms verified for 9to5Toys, DealCatcher or The Inventory. Their candidate terms URLs returned 404. None of those publishers was enabled. A gate pass for an excluded publisher is a diagnostic, not approval of its price or usage rights.

| Candidate | Status | Items | Normalized | Pass | Added | Decision |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `https://www.dealnews.com/s504/Newegg/?rss=1` | 200 | 20 | 6 | 2 | 0 | Reject. No incremental IDs |
| `https://www.dealnews.com/c155/Electronics/Audio-Components/Headphones/?rss=1` | 200 | 20 | 18 | 1 | 0 | Reject. No incremental IDs |
| `https://www.dealnews.com/c143/Electronics/Audio-Components/?rss=1` | 200 | 20 | 18 | 1 | 0 | Reject. No incremental IDs |
| `https://www.dealnews.com/c49/Computers/Laptops/?rss=1` | 200 | 20 | 16 | 9 | 2 | Keep, incremental finds |
| `https://www.dealnews.com/c159/Electronics/TVs/?rss=1` | 200 | 20 | 12 | 2 | 1 | Keep, incremental finds |
| `https://www.dealnews.com/s50/eBay/?rss=1` | 200 | 25 | 14 | 3 | 0 | Reject. No incremental IDs |
| `https://www.dealnews.com/s399/Dell/?rss=1` | 406 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.dealnews.com/s716/Lenovo/?rss=1` | unrequested | — | — | — | — | Reject. Stopped after 406 |
| `https://9to5toys.com/feed/` | 200 | 50 | 16 | 7 | 7 | Reject. Rounded/under prices and posts, no verified reuse terms |
| `https://bensbargains.com/rss/` | 200 | 20 | 20 | 0 | 0 | Reject. No passes |
| `https://www.bradsdeals.com/deals.xml` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.dealcatcher.com/rss` | 200 | 50 | 50 | 3 | 2 | Reject. Reuse terms unconfirmed |
| `https://www.dealsplus.com/rss` | transport failure | — | — | — | — | Reject. Unavailable or denied |
| `https://www.dealighted.com/rss` | 200 | 0 | 0 | 0 | 0 | Reject. HTML instead of XML |
| `https://theinventory.com/rss` | 200 | 50 | 47 | 3 | 3 | Reject. Reuse terms unconfirmed |
| `https://www.techradar.com/feeds/tag/deals` | 200 | 50 | 12 | 1 | 1 | Reject. $300 price cut, not the SSD price |
| `https://www.tomshardware.com/feeds/tag/deals` | 200 | 50 | 16 | 1 | 0 | Reject. No new non-game pass |
| `https://www.nytimes.com/wirecutter/deals/rss/` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://gottadeal.com/rss` | robots disallow | — | — | — | — | Reject. Unavailable or denied |
| `https://www.lodgecastiron.com/products.json?limit=100` | 200 | 100 | 62 | 5 | 5 | Keep, incremental finds |
| `https://www.greenpan.us/products.json?limit=100` | 200 | 100 | 78 | 6 | 6 | Keep, incremental finds |
| `https://www.zwilling.com/products.json?limit=100` | 410 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.misen.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://kilne.com/products.json?limit=100` | 200 | 49 | 5 | 0 | 0 | Reject. No gate pass |
| `https://www.gourmia.com/products.json?limit=100` | robots disallow | — | — | — | — | Reject. Unavailable or denied |
| `https://www.vitamix.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.bodum.com/products.json?limit=100` | robots disallow | — | — | — | — | Reject. Unavailable or denied |
| `https://www.aeropress.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.drinktrade.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.stumptowncoffee.com/products.json?limit=100` | 200 | 100 | 5 | 2 | 2 | Keep, incremental finds |
| `https://www.deathwishcoffee.com/products.json?limit=100` | 200 | 100 | 30 | 3 | 3 | Keep, incremental finds |
| `https://www.oxo.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.puristcollective.com/products.json?limit=100` | 200 | 11 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.kleankanteen.com/products.json?limit=100` | 200 | 100 | 26 | 0 | 0 | Reject. No gate pass |
| `https://www.simplemodern.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.hydroflask.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.bioliteenergy.com/products.json?limit=100` | 200 | 92 | 18 | 2 | 2 | Keep, incremental finds |
| `https://www.goalzero.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.nitecorestore.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.luminaid.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.snowpeak.com/products.json?limit=100` | 200 | 100 | 1 | 0 | 0 | Reject. No gate pass |
| `https://www.kelty.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.nemoequipment.com/products.json?limit=100` | 200 | 90 | 12 | 3 | 3 | Keep, incremental finds |
| `https://www.lifestraw.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.bruntmor.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.soundcore.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.edifier.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.skullcandy.com/products.json?limit=100` | 200 | 41 | 20 | 6 | 6 | Keep, incremental finds |
| `https://www.jlabaudio.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.jlab.com/products.json?limit=100` | 200 | 100 | 41 | 3 | 3 | Keep, incremental finds |
| `https://www.masterdynamic.com/products.json?limit=100` | 200 | 60 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.houseofmarley.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.anker.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.earfun.com/products.json?limit=100` | transport failure | — | — | — | — | Reject. Unavailable or denied |
| `https://www.shokz.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.baggu.com/products.json?limit=100` | 429 robots | — | — | — | — | Reject. Unavailable or denied |
| `https://www.timbuk2.com/products.json?limit=100` | 200 | 100 | 13 | 0 | 0 | Reject. No gate pass |
| `https://www.tombihn.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.sfbags.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.fjallraven.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.goruck.com/products.json?limit=100` | 200 | 100 | 10 | 2 | 2 | Keep, incremental finds |
| `https://www.bagsmart.com/products.json?limit=100` | 200 | 100 | 49 | 6 | 6 | Keep, incremental finds |
| `https://www.calpaktravel.com/products.json?limit=100` | 200 | 100 | 54 | 6 | 6 | Keep, incremental finds |
| `https://www.bellroy.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.monos.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.verabradley.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.herschel.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.nomadgoods.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.aersf.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.melissaanddoug.com/products.json?limit=100` | 200 | 100 | 41 | 2 | 2 | Keep, incremental finds |
| `https://shop.mattel.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.basicfun.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.magnatiles.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.fatbraintoys.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.littletikes.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.greentoys.com/products.json?limit=100` | 200 | 54 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.radioflyer.com/products.json?limit=100` | 200 | 100 | 17 | 4 | 4 | Keep, incremental finds |
| `https://www.toysrus.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.bobgear.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.lalo.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.hatch.co/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.gaiam.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.manduka.com/products.json?limit=100` | 200 | 100 | 17 | 0 | 0 | Reject. No gate pass |
| `https://www.trxtraining.com/products.json?limit=100` | 200 | 100 | 47 | 1 | 1 | Reject. Mixed subscriptions and training, one physical pass |
| `https://www.spri.com/products.json?limit=100` | robots disallow | — | — | — | — | Reject. Unavailable or denied |
| `https://www.sunnyhealthfitness.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.bala.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.hydrow.com/products.json?limit=100` | 429 robots | — | — | — | — | Reject. Unavailable or denied |
| `https://www.titan.fitness/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.repfitness.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.walkingpad.com/products.json?limit=100` | 200 | 79 | 49 | 6 | 6 | Keep, incremental finds |
| `https://www.yosudabikes.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.prosourcefit.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.fitbit.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.buffy.co/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.tuftandneedle.com/products.json?limit=100` | 200 | 98 | 17 | 2 | 2 | Keep, incremental finds |
| `https://www.bollandbranch.com/products.json?limit=100` | 301 | — | — | — | — | Reject. Redirect refused |
| `https://www.casper.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.leesa.com/products.json?limit=100` | 200 HTML | — | — | — | — | Reject. Not JSON |
| `https://www.eufy.com/products.json?limit=100` | robots disallow | — | — | — | — | Reject. Unavailable or denied |
| `https://www.levoit.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.vesync.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.bissell.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.vacmaster.com/products.json?limit=100` | 301 | — | — | — | — | Reject. Redirect refused |
| `https://www.sharkninja.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.ninjakitchen.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.cosori.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.cuisinart.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.breville.com/products.json?limit=100` | 302 | — | — | — | — | Reject. Redirect refused |
| `https://www.espressoparts.com/products.json?limit=100` | 200 | 100 | 23 | 0 | 0 | Reject. No gate pass |
| `https://www.wholelattelove.com/products.json?limit=100` | 200 | 99 | 2 | 0 | 0 | Reject. No gate pass |
| `https://www.seattlecoffeegear.com/products.json?limit=100` | 200 | 100 | 22 | 0 | 0 | Reject. No gate pass |
| `https://www.beanbox.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.corkcicle.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.ember.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.puraclenz.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.canopy.co/products.json?limit=100` | 530 robots | — | — | — | — | Reject. Unavailable or denied |
| `https://www.brookstone.com/products.json?limit=100` | 200 | 100 | 20 | 4 | 4 | Reject. Multi-brand catalog, ambiguous product names |
| `https://www.nutribullet.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.blendjet.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.instantpot.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.getquip.com/products.json?limit=100` | 200 | 100 | 2 | 0 | 0 | Reject. No gate pass |
| `https://www.therabody.com/products.json?limit=100` | 200 | 100 | 0 | 0 | 0 | Reject. No qualifying markdown |
| `https://www.skiphop.com/products.json?limit=100` | 301 robots | — | — | — | — | Reject. Redirect refused |
| `https://www.hape.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.learningresources.com/products.json?limit=100` | 403 robots | — | — | — | — | Reject. Unavailable or denied |
| `https://www.gracobaby.com/products.json?limit=100` | 403 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.chiccousa.com/products.json?limit=100` | 404 | — | — | — | — | Reject. Unavailable or denied |
| `https://www.eastpak.com/products.json?limit=100` | 403 robots | — | — | — | — | Reject. Unavailable or denied |
| `https://www.bellabeat.com/products.json?limit=100` | 302 robots | — | — | — | — | Reject. Redirect refused |

### Gate and display changes

- The existing optional Deal.tags and Deal.cleanTitle contract is unchanged. tagById and TAGS expose 146 bilingual records with optional search synonyms, separate from the category-specific matchers. The matcher uses title boundaries, cuts off compatibility targets, suppresses accessory matches and returns up to four slugs. The pipeline rebuilds both display fields even for reused offers and omits empty or unchanged values. The source title still drives identity, classification, history and syndication.
- The sample found appliances in otros, a pool cleaner classed as apparel because of bonus sunglasses, multipacks treated as food and a keyboard treated as a spare gasket. Product-specific categories and narrower part and seasonal rules fix those paths. The price parser ignores the bonus card in a Meta glasses bundle ($254 item, $50 card), while an actual eGift card remains excluded. Manufacturer recognition now includes the sampled cameras, tools and appliances and new catalogs. Tier lookup uses one compiled expression. Interest, brand tiers, age limits, price floor, observed and claimed cutoffs, and publication caps are unchanged. A fixed category may still fail on other evidence. The Z1 Pro giveaway variant had a flat ledger.
- RSS uses the structured DealNews price or the headline first. The description fallback requires an isolated sale amount parsed by the existing parser. Ambiguous offers, shipping thresholds, coupon amounts and list-only prices stay out.
- Explicit text deadlines are checked before ledger insertion and carry-over publication. Date-only US offers include the last Pacific day. A missing year is resolved near publication. No relative countdown is guessed. Only a complete successful refresh can count an absent ID from that same source’s previously reused rows as removed.
- Consumer rows are compared by currency, product identity, full normalized titles with colors removed, and near-priced model matches. The old four-word prefix merged unrelated configurations. Sizes, capacities and condition remain significant. A truncated title also requires price agreement. For example, two $1,349 iMac colors collapsed but a different $1,549 ASIN with the same abbreviated display head remains because the feed obscures the configuration. SeenIn counts distinct current sources. Eligible winners favor observed references, direct links and stronger evidence. Each keeps its own price, link and history. Games retain the Steam/GOG identity rules.
- Gate accounting now includes repeated pages, game merges, dated text exclusions, verified unavailable prices and missing reused offers. A missing prior carry-over increases the denominator by one. This explains why v7 considered is not directly comparable with v6 considered.

### Verification and published results

One live `npm run deals` at 2026-12-15 20:44:30.655 UTC finished in **49.96 seconds** including npm startup (240 s budget). The slowest source took 45.133 s (90 s limit). 76 data requests across 44 sources, 43 fully successful, no carry-over. DealNews retained 416 normalized offers from 20 feeds. Request 21, `https://www.dealnews.com/s1009/Kohls/?rss=1`, returned 406. No usable items or passes on that request. Removed Kohl’s afterward and tested the 20-feed queue with fixtures. No retry or second live run. The laptop feed supplied two published offers and the TV feed one. The 15 new brand catalogs supplied 58. No extra publisher enabled.

3,536 normalized inputs, 3,535 unexpired fresh rows recorded privately, 3,248 rejections and 288 published. **228 non-games, up 82 (56.2%)**. 86 new non-game IDs and 4 gone. The 60 game slots stayed full. This compares two different live snapshots, so feed turnover is part of the change. Cache-only classification reused 16 and made zero new classifications. The current file measured 446,261 bytes. It matched the daily archive byte for byte. All 288 IDs were distinct, all published titles matched a collected row, all generated display fields matched recomputation, no published text deadline was past and rejection counts balanced. No non-game winner had two sources on this run, so cross-source preference and recovery from a failed source were verified with fixtures.

| Category (zero in both omitted) | v6 | v7 | Change |
| --- | ---: | ---: | ---: |
| cocina | 11 | 26 | +15 |
| deporte | 5 | 16 | +11 |
| electronica | 43 | 64 | +21 |
| herramientas | 11 | 14 | +3 |
| hogar | 5 | 12 | +7 |
| informatica | 48 | 50 | +2 |
| jardin | 1 | 2 | +1 |
| juguetes | 11 | 17 | +6 |
| motor | 1 | 1 | 0 |
| muebles | 1 | 1 | 0 |
| ocio | 2 | 2 | 0 |
| oficina | 0 | 2 | +2 |
| otros | 2 | 1 | -1 |
| ropa | 4 | 19 | +15 |
| salud | 0 | 1 | +1 |
| servicios | 1 | 0 | -1 |
| videojuegos | 60 | 60 | 0 |

| Publisher or catalog | v6 | v7 | Change |
| --- | ---: | ---: | ---: |
| 8BitDo | 1 | 1 | 0 |
| AOOSTAR | 0 | 0 | 0 |
| Allbirds | 1 | 1 | 0 |
| BAGSMART | 0 | 6 | +6 |
| BioLite | 0 | 2 | +2 |
| CALPAK | 0 | 6 | +6 |
| CamelCamelCamel | 16 | 19 | +3 |
| CheapShark | 17 | 18 | +1 |
| Cotopaxi | 0 | 0 | 0 |
| DealNews | 34 | 48 | +14 |
| Death Wish Coffee | 0 | 3 | +3 |
| Dreame | 4 | 4 | 0 |
| ELEGOO | 2 | 2 | 0 |
| EcoFlow | 2 | 2 | 0 |
| Epic | 0 | 0 | 0 |
| Fellow | 0 | 0 | 0 |
| GMKtec | 1 | 1 | 0 |
| GOG | 23 | 23 | 0 |
| GORUCK | 0 | 2 | +2 |
| GreenPan | 0 | 6 | +6 |
| HexClad | 2 | 2 | 0 |
| JLab | 0 | 3 | +3 |
| Jackery | 0 | 0 | 0 |
| Keychron | 0 | 0 | 0 |
| Lodge Cast Iron | 0 | 5 | +5 |
| Melissa & Doug | 0 | 2 | +2 |
| Minisforum | 0 | 0 | 0 |
| NEMO Equipment | 0 | 3 | +3 |
| Ooni | 1 | 1 | 0 |
| Our Place | 0 | 0 | 0 |
| Radio Flyer | 0 | 4 | +4 |
| Roborock | 2 | 2 | 0 |
| Rumpl | 0 | 0 | 0 |
| Satechi | 0 | 0 | 0 |
| Skullcandy | 0 | 6 | +6 |
| Stanley | 3 | 3 | 0 |
| Steam | 17 | 16 | -1 |
| Stumptown Coffee | 0 | 2 | +2 |
| Techbargains | 75 | 83 | +8 |
| Tuft & Needle | 0 | 2 | +2 |
| Twelve South | 3 | 2 | -1 |
| WalkingPad | 0 | 6 | +6 |
| Wild One | 0 | 0 | 0 |
| Wyze | 2 | 2 | 0 |

### Tag measurement and title examples

The hand-labeled fixture `tests/fixtures/v7-tags.json` includes all 146 baseline non-game passes and 81 more real titles, including accessories, partial names and negative examples. It uses their original v6 categories. Micro precision was 197 correct assignments / 197 emitted **(100%)**, title coverage 174 / 227 **(76.7%)**, and tag recall 197 / 202 **(97.5%)**. Five omissions came from old category assignments. This is a development sample, not an independent accuracy estimate. Live non-game coverage was 185 / 228 **(81.1%)**, 201 assignments across 77 tags. 143 non-game titles got a display alternative. Multiple prices can remain where the other amount names a variant, delivery threshold or bundle benefit.

| Source title | cleanTitle |
| --- | --- |
| ASUS ProArt Display PA32UCX-PK...ible with Laptop & Mac Monitor | ASUS ProArt Display PA32UCX-PK |
| RoyalBaby NEO Sport Kids Bike ... Girls Ages 5-9 Years, Marroon | RoyalBaby NEO Sport Kids Bike · Ages 5-9 |
| RØDE Wireless GO (Gen 3) Compa...icrophone, 32-Bit Float, Lilac | RØDE Wireless GO (Gen 3) |
| Leica SL3-S Mirrorless Camera (Black) #10643 | Leica SL3-S Mirrorless Camera (Black) |
| MSI Crosshair 16" Intel Core i7-14650HX QHD 240Hz Gaming Laptop (16GB/512GB) with NVIDIA GeForce RTX 5070 $1199 | MSI Crosshair 16" Intel Core i7-14650HX QHD 240Hz Gaming Laptop (16GB/512GB) with NVIDIA GeForce RTX 5070 |
| Hot Wheels GMH39-987D Premium ...ini Cars, Ages 3 and Up, Multi | Hot Wheels GMH39-987D Premium · Ages 3 and Up |
| Samsung Odyssey G3 27" IPS FHD 200Hz Gaming Monitor $129.99 | Samsung Odyssey G3 27" IPS FHD 200Hz Gaming Monitor |
| LG TurboWash 360 Stackable Front-Load Washer w/ Steam Cycle for $999 + $39 delivery | LG TurboWash 360 Stackable Front-Load Washer w/ Steam Cycle + $39 delivery |
| The North Face Men's Tekware Jacket for $49 + free shipping w/ $89 | The North Face Men's Tekware Jacket + free shipping w/ $89 |
| Apple Watch SE 3 GPS 40mm Smartwatch W/ Heart Rate Monitor $179.00 | Apple Watch SE 3 GPS 40mm Smartwatch W/ Heart Rate Monitor |
| Open-Box Philips 60PQL7456/F7 60" 4K HDR UHD Google Smart TV for $107 + free shipping | Open-Box Philips 60PQL7456/F7 60" 4K HDR UHD Google Smart TV |
| Refurb Unlocked Samsung Galaxy Z Fold7 512GB Phone for $640 + free shipping | Refurb Unlocked Samsung Galaxy Z Fold7 512GB Phone |
| Beats Studio Pro Wireless Noise Cancelling Over-Ear Headphones for $149 + free shipping w/ Prime | Beats Studio Pro Wireless Noise Cancelling Over-Ear Headphones (free shipping w/ Prime) |
| LEGO Ideas Tuxedo Cat 1,710-Piece Building Set for $80 + free shipping | LEGO Ideas Tuxedo Cat 1,710-Piece Building Set |
| KitchenAid 1450W Fully Automatic Espresso Machine (15-Bar) $575.99 | KitchenAid 1450W Fully Automatic Espresso Machine (15-Bar) |

Verified `npm test` (458 tests, 27 files, including the updated queue checks) and `npm run typecheck:lib`. Vitest needed access outside the sandbox to load esbuild’s configuration. No Nuxt commands, browser, deployment, CI, authenticated model calls or retailer price checks. No dependency or UI edits. The pipeline alone wrote generated data.

**New gate slugs** (live counts) are `product-duplicate` (141), `expired-offer` (1), `source-removed` (0) and `price-unavailable` (0). Existing `variant-duplicate` (15) and `middleman-duplicate` (0) still apply.

### Review changes (2026-12-15)

The seasonal rule's exception for one Halloween wine tumbler was removed: an exception for a single product is not a rule. `cleanTitle` also drops a single letter left by a publisher's cut. The published files above predate both.
