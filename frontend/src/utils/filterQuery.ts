import type { Filters } from '../types';

export const DEFAULT_FILTERS: Filters = {
  levels: [],
  requestTypes: [],
  files: [],
  clientIds: [],
  scope: 'all',
  from: null,
  to: null,
  messageContains: '',
  sortDir: 'desc',
};

/** Builds the /logs query string for a page + filter combination; empty filters are omitted. */
export const buildQuery = (
  targetPage: number,
  pageSize: number,
  f: Filters,
) => {
  const params = new URLSearchParams();
  params.set('page', String(targetPage));
  params.set('limit', String(pageSize));
  if (f.levels.length) params.set('levels', f.levels.join(','));
  if (f.requestTypes.length)
    params.set('requestTypes', f.requestTypes.join(','));
  if (f.files.length) params.set('files', f.files.join(','));
  if (f.clientIds.length) params.set('clientIds', f.clientIds.join(','));
  if (f.scope !== 'all') params.set('scope', f.scope);
  if (f.from) params.set('from', f.from);
  if (f.to) params.set('to', f.to);
  if (f.messageContains) params.set('messageContains', f.messageContains);
  params.set('sortDir', f.sortDir);
  return params.toString();
};

/** True if any filter differs from its default (sort direction doesn't count as a filter). */
export function hasActiveFilters(f: Filters): boolean {
  return (
    f.levels.length > 0 ||
    f.requestTypes.length > 0 ||
    f.files.length > 0 ||
    f.clientIds.length > 0 ||
    f.scope !== 'all' ||
    !!f.from ||
    !!f.to ||
    !!f.messageContains
  );
}
