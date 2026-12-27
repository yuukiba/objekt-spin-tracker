# Objekt Spin Tracker

**English** | [繁體中文](README.zh-TW.md)

> **UI language:** The application interface is primarily **Traditional Chinese (zh-TW)**. Documentation is available in English (this file) and [Traditional Chinese](README.zh-TW.md).

A self-hosted Progressive Web App (PWA) for tracking **Objekt Spin** records for Cosmo, supporting Windows, iPad, and iPhone with PWA installation.  
Current version: **v3.8.2**.

## Features

- **Multi-account management** — track multiple accounts with email, account ID, numeric code, Objekt count, and device; enable/disable accounts without deleting their history.
- **Spin recording** — record FCO, Fail (碎), or PCO results with PCO appearance flag, PCO position (1–16), and editable timestamps.
- **Spin counter & timers** — automatic spin count (0–3), configurable countdown timer, auto-recovery when a timer expires, and manual spin-count editing.
- **Statistics dashboard** — global and per-account totals, daily and monthly summaries, paginated history, fail/PCO rates, PCO hit probability with 95% Wilson score interval, and built-in reference rates.
- **Advanced analytics panel** — rolling win-rate chart, daily fluctuation chart, account performance ranking, 4×4 Bayesian PCO position heatmap, and SPRT-based PCO burst detection.
- **Efficient workflow** — list and card views, multi-column sorting, instant search, account detail modal, and keyboard shortcuts (F/S/P recording with Y/N confirmation).
- **Sidebar tools** — paginated PCO position log with inline position editing and a 1–16 random number picker.
- **Data management** — JSON backup export/import, CSV export, and incremental cloud sync.
- **PWA experience** — installable on Windows, iPad, and iPhone; service-worker asset caching; dark/light themes; responsive Traditional Chinese UI.

## Architecture

```
+----------------------------------------------------+
| Cloudflare Pages (Static Hosting)                  |
| public/index.html + manifest.json + sw.js           |
|         | fetch('/api/...')                         |
|  Windows Chrome ---+                                |
|  iPad Safari  -----+----> HTTPS                     |
|  iPhone Safari ---+                                 |
+---------------------------+------------------------+
                            |
+---------------------------v------------------------+
| Pages Functions (API Layer)                        |
| functions/api/[[path]].js                          |
|  +-- GET    /api/data         -> Full data read    |
|  +-- POST   /api/data         -> Full sync (import)  |
|  +-- POST   /api/accounts     -> Create account    |
|  +-- PUT    /api/accounts/:id -> Update account    |
|  +-- DELETE /api/accounts/:id -> Delete account    |
|  +-- POST   /api/records      -> Create record     |
|  +-- PUT    /api/records/:id  -> Update record     |
|  +-- DELETE /api/records/:id  -> Delete record     |
+---------------------------+------------------------+
                            | D1 binding
+---------------------------v------------------------+
| D1 Database (serverless SQLite)                    |
|  +-- accounts (with disabled column)               |
|  +-- records                                       |
+----------------------------------------------------+
```

- **Frontend**: PWA deployed on Cloudflare Pages (free, global CDN)
- **API Layer**: Cloudflare Pages Functions with **incremental CRUD** operations (single-row inserts/updates/deletes). Full-data POST endpoint kept for backup import compatibility.
- **Database**: Cloudflare D1 (serverless SQLite; the free tier is sufficient for personal use) with `accounts` and `records` tables
- **Cross-device sync**: All devices access the same domain and share the same data via the API

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Cloudflare Account](https://dash.cloudflare.com/sign-up) (free)
- A Cloudflare API token with **Workers Scripts**, **Cloudflare Pages**, and **D1: Edit** permissions (or authenticate interactively with `npx wrangler login`)
- Domain is optional (default `*.pages.dev` subdomain provided)

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure your D1 database
npx wrangler d1 create objekt-spin-tracker-db
# Copy the output database_id

# 3. Copy and edit the configuration template
cp wrangler.toml.example wrangler.toml
# Paste the database_id and change "name" to your own unique Pages project name

# 4. Apply database schema (must use --remote for production D1)
npx wrangler d1 migrations apply objekt-spin-tracker-db --remote

# 5. Create the Pages project (replace YOUR_PROJECT_NAME with the name in wrangler.toml)
npx wrangler pages project create YOUR_PROJECT_NAME --production-branch master

# 6. Deploy
npx wrangler pages deploy public --branch master
```

After deployment, visit `https://<project>.pages.dev` to use the application.

## Local Development

```bash
npm install
npm run dev
```

The preview server starts at `http://localhost:8788` by default with hot reload support. Note that the local preview uses a temporary Miniflare D1 instance - data is not persisted unless `--persist-to` is supplied. Apply the schema to local D1 first:

```bash
npx wrangler d1 migrations apply objekt-spin-tracker-db --local
```

## Configuration

The repository provides `wrangler.toml.example` as a configuration template. Copy it to `wrangler.toml` and fill in your D1 database ID. Also change the `name` field to a unique Cloudflare Pages project name of your choice — because this app has no built-in login, avoid a predictable `*.pages.dev` URL if your data is private.

```bash
cp wrangler.toml.example wrangler.toml
```

The `wrangler.toml` file contains your D1 database ID and is excluded from version control. See [Deploy to Cloudflare](#deploy-to-cloudflare) for full setup instructions.

## Deploy to Cloudflare

### 1. Authenticate

Set your Cloudflare API token as an environment variable:

```bash
export CLOUDFLARE_API_TOKEN="your-api-token"
```

Alternatively, use `npx wrangler login` for OAuth authentication.

### 2. Create D1 Database

```bash
npx wrangler d1 create objekt-spin-tracker-db
```

Copy the output `database_id` and paste it into `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "objekt-spin-tracker-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 3. Apply Database Schema

```bash
npx wrangler d1 migrations apply objekt-spin-tracker-db --remote
```

### 4. Create the Pages Project

Replace `YOUR_PROJECT_NAME` with the same unique name set in `wrangler.toml`:

```bash
npx wrangler pages project create YOUR_PROJECT_NAME --production-branch master
```

### 5. Deploy

```bash
npx wrangler pages deploy public --branch master
```

### 6. Configure D1 Binding (if needed)

If the API returns 500 errors after deployment, manually verify the D1 binding in Cloudflare Dashboard:
1. Go to **Cloudflare Dashboard** > **Workers & Pages** > select the project
2. **Settings** > **Functions** > **D1 database bindings**
3. Variable name: `DB`, select the created D1 database

## Data Management

Use the **Export JSON Backup** feature in the application to save your data regularly. D1 databases can be viewed and managed in the Cloudflare Dashboard under Storage & Databases > D1.

To restore data from a JSON backup, use the **Import Restore** feature in the application.

## PWA Installation

- **Windows Chrome**: Click the install icon in the address bar
- **iPad/iPhone Safari**: Share button > "Add to Home Screen"
- Static assets (HTML/CSS/JS/icons/font files) are cached by the Service Worker for offline loading, but **data viewing and data operations require network**. Opening the app offline shows the load-failure overlay with a retry button.

## API Endpoints

All endpoints are served by a single `functions/api/[[path]].js` handler, wrapped by `functions/api/_middleware.js` (5 MB body limit, D1-backed 120 req/min per IP rate limit, security headers, `Cache-Control: no-store`). Primary operations use **incremental CRUD** (single-row writes); full-data sync is kept for backup import compatibility.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/data` | Retrieve all data |
| POST | `/api/data` | Full data sync (import backup; validates/filters rows and restores previous data if a mid-import failure occurs) |
| POST | `/api/accounts` | Create an account |
| PUT | `/api/accounts/:id` | Update an account |
| DELETE | `/api/accounts/:id` | Delete an account and its records |
| POST | `/api/records` | Create a record |
| PUT | `/api/records/:id` | Update a record |
| DELETE | `/api/records/:id` | Delete a record |

Input rules (v3.8.2): account/record IDs must match `^[a-zA-Z0-9_-]{1,200}$`; email is capped at 320 chars and text fields at 500; `objektCount`/`spinCount`/`timerDuration` must be non-negative integers; `result` must be `FCO`, `碎`, or `PCO`; `pcoPosition` must be an integer 1-16; `time`/`timerEnd` must be valid dates. Duplicate IDs return 409; creating a record requires an existing account.

## Security Notes

- The API has **no built-in user authentication** by design: an API key embedded in the frontend is visible to every visitor and provides no real protection (the legacy `X-API-Key` scheme was intentionally removed). This project is intended as a self-hosted template for each user's own instance; no access control is required. **Optional suggestion**: if an instance URL may be exposed, its owner can independently protect the site at the edge with **Cloudflare Zero Trust Access** (email/identity policy) rather than re-adding a frontend key.
- Basic security headers are emitted by `functions/api/_middleware.js` for API routes and by `public/_headers` for static assets. CSP is not enabled yet because the UI still uses inline `onclick` handlers and inline styles.
- Body-bearing requests (`POST`/`PUT`/`PATCH`) must send `Content-Length`; chunked requests without it are rejected with 411 and bodies over 5 MB with 413.

## Changelog

### [v3.8.2] - Security Hardening

- **API validation**: unified field validation for accounts/records and import (types, integer ranges, dates, `result` enum, `pcoPosition` 1-16); duplicate IDs return 409; record creation verifies account existence; API responses set `Cache-Control: no-store`
- **Safer import**: invalid rows are filtered consistently with incremental CRUD, duplicate IDs/orphan records are dropped, and a snapshot is used to restore previous data if a mid-import failure occurs; frontend waits for server success before swapping local data and reports failure
- **Middleware**: requires `Content-Length` for POST/PUT/PATCH (411 otherwise); D1 rate limiting uses a single `UPSERT ... RETURNING` with periodic TTL cleanup; added migration `0003_add_rate_limits.sql`
- **Frontend hardening/UX**: `esc()` now escapes quotes; defensive attribute escaping and numeric coercion; theme initialization matches the pre-paint system-preference fallback; touch-friendly export dropdown; fixed duplicate final bar in rolling win-rate chart; import sanitizer mirrors server rules
- **PWA**: Service Worker cache bumped to v8 with GET/ok caching guards and navigation fallback; manifest adds `id`/`scope`/`lang`, `orientation: "any"`, and dedicated maskable icons; added `public/_headers`
- **Docs**: corrected `--remote` migration instructions, offline behavior wording, and synchronized documentation for the public release

### [v3.8.1] - Maintenance Fixes

- Precached local icons and font; unified spin submission into `commitSpin()`
- Bumped Service Worker cache to v7

### [v3.8.0] - Monochrome Terminal Aesthetic

- Replaced blue accent with black/white high-contrast monochrome scheme across all UI elements
- Added pixel-grid SVG background with scanline overlay for terminal aesthetic
- Introduced loading overlay with 5-second AbortSignal timeout and error recovery with retry
- Unified icon system with consistent Unicode glyphs and redesigned edit form
- Added CSS custom properties for retro buttons, circular pagination with wrap-around, and disabled button states
- Applied pixel-bevel styling to SVG daily chart bars and PCO bar elements
- Bumped Service Worker cache to v6

### [v3.7.0] - Advanced Analytics Panel

- Added Advanced Analytics panel (toolbar toggle) with five statistical modules: Rolling Win Rate, Daily Fluctuation, Account Performance, PCO Position Distribution, and PCO Burst Detection (SPRT)
- Replaced Wald CI with Wilson Score Interval for PCO probability estimation
- Added James-Stein empirical Bayes shrinkage for daily fail-rate and per-account PCO-rate ranking (K=100)
- Added Dirichlet-Multinomial Bayesian heatmap for 4×4 PCO position posterior probability
- Added Wald SPRT sequential test for real-time PCO burst detection
- Added dynamic Y-axis rolling win-rate chart with dual-column flex layout
- Upgraded daily fluctuation to dual Y-axis SVG line+bar chart with confidence-weighted segments
- Restored sidebar to clean probability-only view
- Bumped Service Worker cache to v5

### [v3.6.0] - Security Hardening & iOS PWA

- Added security middleware (D1 rate limiting, body size limit, security headers) and hardened API endpoints with input validation and error sanitization
- Migrated API error messages to English with Traditional Chinese frontend translations
- Fixed iOS PWA white flash with inline theme injection and dual theme-color meta for system dark/light mode
- Unlocked iOS :active button state, restored touch press feedback, and suppressed tap highlight
- Improved tickTimers fault tolerance with error isolation and sequential sync
- Added `.gitattributes` for line ending normalization
- Replaced app icons with transparent PNG variants and added apple-touch-icon

### [v3.5.0] - Incremental Data Sync

- Replaced monolithic full-data sync with granular per-resource API operations (PUT/POST/DELETE)
- Added dedicated helper functions: syncAccount, createAccount, syncRecord, createRecord, delAccount, delRecord
- Reduced D1 writes per user action from O(M+N) full table delete/re-insert to O(1) single-row operations
- Kept full-data save() only for backup import compatibility
- Updated tickTimers to sync only affected accounts instead of the entire dataset

### [v3.4.0] - Pixel-Bevel UI & Fusion Pixel Font

- Replaced Electrolize font with Fusion Pixel 12px Monospaced TC, disabled font smoothing, and enabled pixelated image rendering
- Overhauled visual design: replaced Apple-style rounded borders and backdrop-blur with 2px solid borders and bevel inset/outset shadows
- Standardized all buttons and inputs to flat bevel style with active press states
- Loaded font via `<link>` tag instead of CSS `@import` for earlier resource discovery
- Introduced new CSS custom properties (`--warn`, `--bevel-hi/lo`, `--glow`, `--fab-*`, `--warn`)
- Compacted PCO count display across all stat views using fractional (`/ N`) format
- Bumped Service Worker cache to v4 for fresh static asset delivery

### [v3.3.0] - Account Disable, UI Compactness & iOS Scroll Lock Fix

- Added account enable/disable toggle with persistent D1 column, disabled row opacity, and hidden action buttons
- Compacted UI layout: reduced card spacing, tightened global stat grid, and optimized mobile breakpoint padding
- Standardized stat card vertical alignment and mini-stat styling for visual consistency
- Hid delete button on disabled account rows at narrow viewport widths
- Reworked body scroll lock for iOS Safari using position-fixed approach with safe-area-inset support

### [v3.2.0] - Account Code System, Sorting, Detail Modal & UI Overhaul

- Replaced free-text nickname with a numeric account code system: auto-suggestion, duplicate detection, gap warnings, and code-based row indexing
- Added multi-column sorting in list view (account ID, code, spin count, timer, objekt count, last spin time) with ascending/descending toggle
- Introduced account detail modal accessible via double-click or Enter key, displaying stats, daily/monthly panels, and paginated history
- Migrated all UI text to Traditional Chinese
- Redesigned timer column into stacked spins/countdown layout with color-coded spin count (full/has/empty states)
- Rebalanced list view column proportions and added overflow/ellipsis handling for narrow viewports
- Refactored CSS to a custom-property spacing system (`--space-1` through `--space-10`) for design consistency
- Improved keyboard accessibility with `:focus-visible` outlines and enhanced visual contrast
- Hid auxiliary action buttons on narrow screens, keeping only the primary Spin button

### [v3.1.0] - List View, Keyboard Shortcuts & Search

- Added spreadsheet-style list view as an alternative to the card layout with in-memory persistence of view preference
- Implemented keyboard-driven navigation and spin recording: Arrow keys and number shortcuts for account selection, F/S/P keys for instant FCO/Break/PCO results, with Shift modifier for PCO flagging
- Introduced real-time search filtering across account ID, nickname, email, and device fields
- Added confirmation bar with Y/N keyboard input for deliberate spin recording
- Added toast notification system for non-intrusive operation feedback
- Added responsive list column layout with automatic column hiding on narrow viewports

### [v3.0.0] - Migration to Cloudflare Pages + D1

- Migrated from Railway (Express + PostgreSQL) to Cloudflare Pages + Functions + D1
- Database switched to D1 (serverless SQLite), free tier with no usage limits for personal use
- Zero frontend changes; all rendering logic preserved
- Added PWA icons and Service Worker registration
- Deployment now via `wrangler pages deploy` with API token

### [v2.1.0] - PostgreSQL Persistence & Mobile Sidebar Restructure

- Introduced PostgreSQL as production database to prevent data loss on container rebuild
- Dual-mode database adapter: SQLite for local development, PostgreSQL for production
- Mobile sidebar redesigned as a drawer triggered by a floating button

### [v2.0.0] - Backend + PWA Cross-Platform Rewrite

- Added Node.js + Express + SQLite backend
- Frontend transformed into PWA with install-to-homescreen support
- Cross-device data synchronization
- One-click JSON backup migration to database

### [v1.5.1] - Sidebar Layout Adjustment

- Fixed PCO log section border overlap issue
- Reordered sidebar module positions

### [v1.5.0] - PCO Record Management & Position Tracking

- Added PCO position tracking (1-16) with editing support
- Paginated PCO records in sidebar

### [v1.4.0] - Excel Export & Randomization Tools

- Added Excel export (SheetJS) with account overview and spin detail sheets
- Added random number generation tool in sidebar

### [v1.3.0] - Sidebar Ecosystem & Probability Calculation

- Fixed right sidebar (adaptive layout at 1300px or less)
- Probability statistics panel (drop rate, PCO appearance, PCO hit rate)

### [v1.2.0] - Multi-Dimensional Statistics Expansion

- Global and per-account daily statistics panel
- Collapsible monthly statistics panel
- PCO occurrence count tracking

### [v1.1.0] - Apple Design Language Visual Overhaul

- Apple SF Pro font, pure white/black color scheme
- Apple-style shadows, rounded corners, animations
- Responsive layout optimization

## License

MIT
