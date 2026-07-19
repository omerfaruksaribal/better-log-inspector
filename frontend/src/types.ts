// Shared shapes for the data exchanged with the backend API.

/** One log row as returned by GET /logs (mirrors the DuckDB `logs` table). */
export interface LogItem {
  timestamp: string;
  timestamp_iso: string;
  level: string;
  service: string;
  request_type: string;
  message: string;
  source_path: string;
  client_id: number | null;
  is_service_log: number;
  file_name: string;
}

/** The full filter state; serialized into GET /logs query params by buildQuery. */
export interface Filters {
  levels: string[];
  requestTypes: string[];
  files: string[];
  clientIds: number[];
  scope: 'all' | 'service' | 'other';
  from: string | null;
  to: string | null;
  messageContains: string;
  sortDir: 'asc' | 'desc';
}

/** Distinct values for the open-ended filter options, from GET /facets. */
export interface Facets {
  files: string[];
  clientIds: number[];
}
