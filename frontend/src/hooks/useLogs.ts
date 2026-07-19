import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../api';
import {
  buildQuery,
  DEFAULT_FILTERS,
  hasActiveFilters,
} from '../utils/filterQuery';
import type { LogItem, Filters, Facets } from '../types';

// How many rows one /logs request returns. Large enough that the user can
// scroll for a while before the next (invisible) page fetch kicks in.
const PAGE_SIZE = 3000;

/**
 * Owns all log-viewing state and backend communication: the loaded rows,
 * transparent pagination, the active filters, and the filter facets. App.tsx
 * stays a pure composition component by delegating everything here.
 */
export function useLogs() {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [facets, setFacets] = useState<Facets>({ files: [], clientIds: [] });

  // fetchingRef: prevents overlapping page fetches (scroll events fire faster
  // than requests complete). filtersRef: gives the stable loadPage callback
  // access to the latest filters without re-creating it on every filter change.
  const fetchingRef = useRef(false);
  const filtersRef = useRef(filters);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  const loadPage = useCallback(
    async (targetPage: number, replace: boolean, filtersOverride?: Filters) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      setLoading(true);
      try {
        const activeFilters = filtersOverride ?? filtersRef.current;
        const response = await fetch(
          `${API_BASE_URL}/logs?${buildQuery(targetPage, PAGE_SIZE, activeFilters)}`,
        );
        if (!response.ok) {
          console.error(
            `[logs] request fail: ${response.status} ${response.statusText}`,
          );
          if (replace) setLogs([]);
          return;
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          console.error(`[logs] not expected type:`, data);
          if (replace) setLogs([]);
          return;
        }

        setLogs((prev) => (replace ? data : [...prev, ...data]));
        // A short page means the database has no more rows for this filter set.
        setHasMore(data.length === PAGE_SIZE);
        setPage(targetPage);
        console.log(`[logs] page ${targetPage} loaded: ${data.length} rows`);
      } catch (error) {
        console.error('[logs] fetch error:', error);
      } finally {
        setLoading(false);
        fetchingRef.current = false;
      }
    },
    [],
  );

  const fetchFacets = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/facets`);
      if (!response.ok) {
        console.error(`[facets] request fail: ${response.status}`);
        return;
      }
      const data = await response.json();
      if (data && Array.isArray(data.files) && Array.isArray(data.clientIds)) {
        setFacets(data);
        console.log(
          `[facets] loaded: ${data.files.length} file(s), ${data.clientIds.length} client(s)`,
        );
      } else {
        console.error('[facets] unexpected type:', data);
      }
    } catch (error) {
      console.error('[facets] fetching error:', error);
    }
  }, []);

  /** POST /reset, then clear all local state back to defaults. */
  const resetDatabase = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/reset`, {
        method: 'POST',
      });
      if (!response.ok) {
        console.error(`[reset] request fail: ${response.status}`);
        return;
      }
      setLogs([]);
      setPage(1);
      setHasMore(true);
      setFilters(DEFAULT_FILTERS);
      setFacets({ files: [], clientIds: [] });
      console.log('[reset] cleaned');
    } catch (error) {
      console.error('[reset] error:', error);
    }
  };

  /** Called by the table when the user scrolls near the end — appends the next page. */
  const handleNearEnd = () => {
    if (!hasMore || fetchingRef.current) return;
    loadPage(page + 1, false);
  };

  /** Applies a new filter set and reloads from page 1. */
  const applyFilters = (newFilters: Filters) => {
    setFilters(newFilters);
    setHasMore(true);
    loadPage(1, true, newFilters);
  };

  /** Called after an upload batch finishes: reset filters and reload everything. */
  const reloadAfterUpload = () => {
    setFilters(DEFAULT_FILTERS);
    setHasMore(true);
    loadPage(1, true, DEFAULT_FILTERS);
    fetchFacets();
  };

  // Initial load. queueMicrotask defers the fetches out of the render phase.
  useEffect(() => {
    queueMicrotask(() => {
      loadPage(1, true);
      fetchFacets();
    });
  }, [loadPage, fetchFacets]);

  return {
    logs,
    loading,
    filters,
    facets,
    filtersActive: hasActiveFilters(filters),
    applyFilters,
    clearFilters: () => applyFilters(DEFAULT_FILTERS),
    handleNearEnd,
    resetDatabase,
    reloadAfterUpload,
  };
}
