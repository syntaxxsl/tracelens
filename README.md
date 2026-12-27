# TraceLens

> **Live Demo:** https://syntaxxsl.github.io/tracelens/

TraceLens turns a HAR export into a local view of every request and a client-side security audit. Files stay in the browser.

## Features

- Drag-and-drop or browse for `.har` or `.json` HAR files up to 50 MB.
- Load a built-in 15-request vulnerable sample capture.
- Summary stats: total requests, failed requests, total size, load time.
- Request table with method and status badges, host and path, resource type, size, duration, and timing bars.
- Search, method and status filters, plus a findings-only switch.
- Waterfall timeline with DNS, connect and SSL, wait and TTFB, and receive segments.
- Security audit view grouped by severity, with masked evidence and one-line fixes.
- Inspector with Headers, Payload and Query, Response, and Security tabs.
- Security score from 0 to 100 and severity counts.
- One-click Markdown and JSON report export.
- Keyboard shortcuts: `/` focuses search, `Escape` closes the inspector.

## Detection rules

| Rule | Severity | What it checks |
| --- | --- | --- |
| Exposed secrets and API keys | Critical | High-confidence tokens in bodies and URLs, plus sensitive JSON fields and query parameters. Evidence is masked. |
| Misconfigured CORS | High | Wildcard origin with credentials, or wildcard origin on authenticated requests. |
| Unencrypted sensitive traffic | High | HTTP requests carrying authorization, cookies, or login payloads. |
| Missing security headers | Medium or Low | HSTS, CSP, X-Content-Type-Options, and X-Frame-Options on HTTPS document and API responses. |
| Insecure cookies | Medium | Set-Cookie headers missing HttpOnly, Secure, or SameSite. |
| Information disclosure | Low | Versioned Server headers, X-Powered-By headers, and stack traces in 5xx responses. |

## Scoring

The score starts at 100 and subtracts a fixed weight for each unique finding.

| Severity | Deduction |
| --- | --- |
| Critical | 30 |
| High | 15 |
| Medium | 6 |
| Low | 2 |
| Info | 0 |

## Architecture

```
HAR file
  |
  v
harParser.ts -> TrafficEntry[] + TrafficSummary
  |
  +--> filter.ts -> visible entries
  |
  +--> securityAnalyzer.ts -> findings + score
  |
  +--> reportExporter.ts -> Markdown / JSON download
  |
  v
React views: Landing, Workspace, RequestTable, WaterfallView, SecurityAudit, Inspector
```

## Project structure

```
src/
  App.tsx
  components/
    Landing.tsx
    Dropzone.tsx
    TopBar.tsx
    RequestTable.tsx
    WaterfallView.tsx
    SecurityAudit.tsx
    Inspector.tsx
    JsonViewer.tsx
    Badges.tsx
    Brand.tsx
  data/sampleHar.ts
  types/har.ts
  types/security.ts
  utils/harParser.ts
  utils/securityAnalyzer.ts
  utils/reportExporter.ts
  utils/filter.ts
  utils/format.ts
```

## Local development

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Privacy

There is no backend, analytics, or external request. Refreshing or clearing the workspace drops the loaded capture from memory.
