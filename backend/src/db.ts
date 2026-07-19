import { DuckDBInstance } from '@duckdb/node-api';

// DuckDB is embedded: the whole database lives in a single local file and runs
// inside this Node process. That means zero setup for anyone cloning the repo
// (no Docker, no database server to install/start), while still giving us fast
// analytical scans over millions of ingested log rows.

// count(*) in DuckDB returns BigInt, which JSON.stringify would crash on.
// Serializing as Number is safe here — log counts stay far below 2^53.
(BigInt.prototype as unknown as { toJSON: () => number }).toJSON = function (
  this: bigint,
) {
  return Number(this);
};

const instance = await DuckDBInstance.create('logs.db');

/** The single shared connection used by every route. */
export const connection = await instance.connect();

await connection.run(`
  CREATE TABLE IF NOT EXISTS logs (
    timestamp VARCHAR,
    timestamp_iso TIMESTAMP,
    level VARCHAR,
    service VARCHAR,
    request_type VARCHAR,
    message VARCHAR,
    source_path VARCHAR,
    client_id INTEGER,
    is_service_log INTEGER,
    file_name VARCHAR
  )
`);

// Idempotent migration: adds file_name to databases created before the column
// existed. DuckDB has no "ADD COLUMN IF NOT EXISTS", hence the try/catch.
try {
  await connection.run(`ALTER TABLE logs ADD COLUMN file_name VARCHAR`);
} catch {
  // Column already exists — nothing to do.
}

// Backfill file_name for legacy rows ingested before the column was added.
await connection.run(`
  UPDATE logs
  SET file_name = regexp_extract(source_path, '([^/]+)$', 1)
  WHERE file_name IS NULL AND source_path IS NOT NULL
`);
