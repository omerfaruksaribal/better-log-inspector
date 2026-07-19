// Small pure formatting helpers shared by the log table components.

/** Strips a trailing log-file extension for display ("gateway.ndjson" → "gateway"). */
export function stripExtension(fileName: string | null | undefined): string {
  return (fileName ?? '').replace(/\.(ndjson|json|log)$/i, '');
}

/** Normalizes a raw level string to one of the three known levels (used to pick badge/stripe CSS classes). */
export const levelKey = (level: string | null | undefined) => {
  const l = (level ?? '').toLowerCase();
  if (l === 'error' || l === 'warning' || l === 'info') return l;
  return 'info';
};
