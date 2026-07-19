# Better Log Inspector

A fast, local log viewer for large ndjson log datasets. Drop a folder of logs onto the window and browse millions of rows with instant filtering, without setting up a database server or Docker.

![Stack](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript%20%2B%20Vite-blue)
![Stack](https://img.shields.io/badge/backend-Node%20%2B%20Express%205-green)
![Stack](https://img.shields.io/badge/storage-embedded%20DuckDB-yellow)

## What it does

- **Drag & drop ingestion** — drop a whole log folder (or use the *Upload Logs* picker); the app walks the directory tree, uploads each `.json`/`.ndjson` file, and reports per-file results (inserted / skipped / degraded rows).
- **Fast filtering** — every column is filterable: level, file, request type, message substring, timestamp range, and source (client + service/other scope). Filters are executed in SQL by DuckDB, not in the browser.
- **Invisible pagination** — the table loads rows in pages of 3,000 as you scroll; the next page is fetched ~300 rows before you reach the end, so there are no pagination controls and no visible loading gaps.
- **List virtualization** — rows are rendered with [react-window](https://github.com/bvaughn/react-window), so only the rows in the viewport exist in the DOM regardless of how many are loaded.
- **Layered reliability** — the ingest pipeline counts the file's raw lines independently of DuckDB and reports any silently-dropped (broken JSON) or silently-degraded (missing-field) rows; uploads clean up their temp files with retries; a React error boundary keeps a table crash from taking down the app.

## Architecture

```
┌────────────────────────┐        HTTP (CORS)        ┌───────────────────────────┐
│  React 19 + Vite       │  ────────────────────────▶ │  Express 5 (Node)         │
│  react-window table    │   /upload /logs /facets   │  embedded DuckDB (logs.db)│
│  filter popovers       │   /reset                  │  SQL filtering/pagination │
└────────────────────────┘                           └───────────────────────────┘
```

- **Embedded DuckDB** instead of a client-server database: the whole store is a single local file (`backend/logs.db`) running in-process. Nothing to install or start, while DuckDB's columnar engine keeps `WHERE`/`ORDER BY`/`LIMIT` queries over millions of rows fast.
- **Parameterized SQL** — all filter values from the UI are bound through prepared statements (`$1..$n`), never string-interpolated, so free-form input (e.g. the message-contains filter) can't inject SQL.
- **No Docker required** — the only prerequisites are Node.js and npm.

## Folder structure

```
├── generate-mock-logs.mjs      # mock data generator (3 scales of ndjson datasets)
├── backend/
│   └── src/
│       ├── index.ts            # Express app setup + router mounting
│       ├── db.ts               # DuckDB connection, schema, migrations
│       ├── routes/
│       │   ├── upload.ts       # POST /upload — ndjson ingest (multer + read_json_auto)
│       │   ├── logs.ts         # GET /logs — filtered, paginated query
│       │   ├── facets.ts       # GET /facets — distinct filter options
│       │   └── reset.ts        # POST /reset — truncate the logs table
│       └── utils/
│           ├── sql.ts          # SQL literal escaping
│           └── files.ts        # retrying temp-file cleanup
└── frontend/
    └── src/
        ├── App.tsx             # top-level composition only
        ├── api.ts              # backend base URL
        ├── types.ts            # LogItem / Filters / Facets shared shapes
        ├── hooks/
        │   ├── useLogs.ts      # all data fetching, pagination + filter state
        │   └── useTheme.ts     # dark/light theme persistence
        ├── utils/
        │   ├── filterQuery.ts  # filter → query-string building
        │   ├── logFormat.ts    # small display helpers
        │   └── dragDropFiles.ts# File & Directory Entries API helpers
        ├── Components/
        │   ├── LogTableReactWindow.tsx   # virtualized table shell
        │   ├── LogRow.tsx                # one virtualized row
        │   ├── FilterableColumnHeader.tsx# shared filterable-header layout
        │   ├── FilterPopover.tsx         # popover shell w/ outside-click close
        │   ├── DropOverlay.tsx           # drag & drop + upload progress UI
        │   ├── ErrorBoundary.tsx
        │   └── filters/                  # one focused component per filter type
        │       ├── CheckboxListFilter.tsx
        │       ├── SourceFilter.tsx
        │       ├── RangeFilter.tsx
        │       └── TextContainsFilter.tsx
        └── styles/logviewer.css
```

## Getting started

Prerequisites: Node.js 20+ and npm.

```bash
# 1. Backend (Express + DuckDB) — http://localhost:3000
cd backend
npm install
npm run dev

# 2. Frontend (Vite dev server) — http://localhost:5173
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, then drag a log folder into the window (or click *Upload Logs*).

### Generating sample data

```bash
node generate-mock-logs.mjs
```

This creates three datasets (`mock-logs-1/2/3`, largest to smallest — row counts are configured in the `SCALES` array at the top of the script) with the structure the ingest pipeline expects:

```
mock-logs-3/
├── client_1/
│   ├── serviceLogs/            # auth-service, payment-service, ...
│   ├── gateway.ndjson          # gateway, scheduler, audit, ...
│   └── ...
├── client_2/
└── client_3/
```

Each line is one JSON log record:

```json
{"timestamp":"17.07.2026 18:43:11746","level":"warning","service":"auth-service","requestType":"command","message":"..."}
```

The client id and the service/other classification are derived from each file's relative path during ingest.

### Useful scripts

| Where | Command | What it does |
|---|---|---|
| `backend/` | `npm run dev` | start the API with hot reload (tsx watch) |
| `backend/` | `npm run typecheck` | TypeScript check without emitting |
| `frontend/` | `npm run dev` | start the Vite dev server |
| `frontend/` | `npm run build` | typecheck + production build |
| `frontend/` | `npm run lint` | ESLint |
