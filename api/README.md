# Dragonfly Identifier API

Complete API for people and AIs. No login, no API key, free.

**Base URL (use this exact address for every endpoint):** `https://dragonfly-api-andradepsageral.andradepsageral.workers.dev`

Full step-by-step documentation: https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/docs
Machine-readable: https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/docs?format=json · OpenAPI: https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/openapi.json

## Step by step

1. Health: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/health` -> `{"ok":true,...}`
2. Register a URL, get its code (same URL always returns the same code, never a duplicate):

   ```bash
   curl -X POST https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/register -H 'content-type: application/json' -d '{"url":"https://www.matematico10.com.br/"}'
   ```

   201 new / 200 existing: `{"code":"Dragonfly-<12>","url":"...","title":null,"existing":false,"resolver":"https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/r/Dragonfly-<12>"}`
   Only a public https URL without credentials. Limit 20 new/day per visitor, 500/day total (429).
3. Resolve: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/resolve/Dragonfly-<12>` -> JSON code/title/discipline/url. 404 unknown, 400 malformed.
   Real example: https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/resolve/Dragonfly-r58dOYbowBYY
4. Open: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/r/Dragonfly-<12>` -> 302 redirect to the URL.
5. Search where a code was placed: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/search/Dragonfly-<12>`
6. Export/stats: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/register/export` · `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/stats`

Errors are always JSON `{"error":"..."}` with HTTP 400/404/405/429/503. CORS open (`*`).

## Program

`worker-api.js` is the whole API (Cloudflare Worker, account andradepsageral@gmail.com,
D1 bound as `DB`, tables `dg_codes`/`dg_code_rate`). Deploy: PUT the script with the D1
binding, enable the workers.dev subdomain. Article codes resolve from the static
`resolve-map.json` of the central dragonfly repo; registered URLs resolve from D1.

Signed: andradepsageral@gmail.com, 2027-01-01.

7. All 14 disciplines with paper counts: `GET https://dragonfly-api-andradepsageral.andradepsageral.workers.dev/api/disciplines`
   One discipline with sample papers: `GET .../api/disciplines/biology?limit=10` (slugs: mathematics, portuguese, english, chemistry, physics, history, geography, biology, philosophy, sociology, literature, general-knowledge, computer-science, game). `/api/stats` also returns total_papers and the 14 disciplines with counts.
