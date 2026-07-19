// SQL string-literal escape: double any single quote (' -> '') so a quote in a
// file name/path can't break out of the literal. Only used where a value must be
// inlined into SQL (the /upload ingest query); everything user-facing in /logs
// uses prepared-statement parameters instead.
export const sqlEscape = (s: string) => s.replace(/'/g, "''");
