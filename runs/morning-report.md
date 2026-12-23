# Nightwatch — Morning Handover Report

> Generated at: 2026-12-23T11:35:30.309Z
> Shift started: 2026-12-23T05:04:53.172Z
> Restarts survived: **0**
> Cycles completed: **387**

## Summary
- **Probes executed:** 22
- **Failures caught:** 6
- **Tirion fixes applied:** 0
- **Queued for Tirion (dry-run):** 6
- **Fixes that failed (needs review):** 0
- **Latest test suite:** PASSED
- **Latest SonarQube gate:** SKIPPED

## Findings
### post-api-users-slug-empty-object — `POST /api/users/slug` (seen 387x) · 1ms
- **Reason:** Server crashed with HTTP 500: Cannot read properties of undefined (reading 'trim')
- **Repro:** `curl -i -X POST "http://127.0.0.1:4000/api/users/slug" -H "Content-Type: application/json" -d '{}'`

### post-api-users-slug-null-payload — `POST /api/users/slug` (seen 387x) · 1ms
- **Reason:** Server crashed with HTTP 500: Cannot read properties of null (reading 'trim')
- **Repro:** `curl -i -X POST "http://127.0.0.1:4000/api/users/slug" -H "Content-Type: application/json" -d '{"value":null,"name":null,"items":"not-an-array","amount":-1,"percent":150,"people":0}'`

### post-api-users-slug-edge-number — `POST /api/users/slug` (seen 387x) · 1ms
- **Reason:** Server crashed with HTTP 500: name.trim is not a function
- **Repro:** `curl -i -X POST "http://127.0.0.1:4000/api/users/slug" -H "Content-Type: application/json" -d '{"id":-1,"count":0,"total":-50,"people":-2,"amount":50,"percent":-25,"name":12345}'`

### post-api-invoices-parse-empty-object — `POST /api/invoices/parse` (seen 774x) · 2ms
- **Reason:** Server crashed with HTTP 500: Cannot read properties of undefined (reading 'reduce')
- **Repro:** `curl -i -X POST "http://127.0.0.1:4000/api/invoices/parse" -H "Content-Type: application/json" -d '{}'`

### post-api-invoices-parse-null-payload — `POST /api/invoices/parse` (seen 387x) · 1ms
- **Reason:** Server crashed with HTTP 500: invoice.items.reduce is not a function
- **Repro:** `curl -i -X POST "http://127.0.0.1:4000/api/invoices/parse" -H "Content-Type: application/json" -d '{"value":null,"name":null,"items":"not-an-array","amount":-1,"percent":150,"people":0}'`

### get-api-search-query-q-regex — `GET /api/search?q=(invalid%5B` (seen 387x) · 0ms
- **Reason:** Server crashed with HTTP 500: Invalid regular expression: /(invalid[/i: Unterminated character class
- **Repro:** `curl -i "http://127.0.0.1:4000/api/search?q=(invalid%5B"`

## Notes
- 6 finding(s) queued for Tirion autofix. Set `ENABLE_TIRION_AUTOFIX=true` once Tirion is authenticated.
