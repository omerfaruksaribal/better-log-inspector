import { useState } from 'react';
import { List } from 'react-window';
import LogRow from './LogRow';
import FilterableColumnHeader from './FilterableColumnHeader';
import { CheckboxListFilter } from './filters/CheckboxListFilter';
import { SourceFilter } from './filters/SourceFilter';
import { RangeFilter } from './filters/RangeFilter';
import { TextContainsFilter } from './filters/TextContainsFilter';
import { stripExtension } from '../utils/logFormat';
import type { LogItem, Filters, Facets } from '../types';

interface LogTableProps {
  logs: LogItem[];
  onNearEnd: () => void;
  filters: Filters;
  facets: Facets;
  onApplyFilters: (filters: Filters) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

// Level and request type have a fixed vocabulary, so their filter options are
// hardcoded here; open-ended options (files, clients) come from /facets.
const LEVEL_OPTIONS = ['info', 'warning', 'error'];
const REQUEST_TYPE_OPTIONS = ['event', 'query', 'command', 'commandResult'];

// Start fetching the next page when the user scrolls within this many rows of
// the end — the fetch finishes before they reach the bottom, so pagination is
// invisible.
const FETCH_THRESHOLD = 300;

type OpenFilterKey =
  | 'timestamp'
  | 'level'
  | 'service'
  | 'requestType'
  | 'message'
  | 'source'
  | null;

/**
 * The virtualized log table: a header row of filterable columns above a
 * react-window List. Virtualization renders only the visible rows, which is
 * what makes scrolling through very large datasets smooth.
 */
const LogTableReactWindow = ({
  logs,
  onNearEnd,
  filters,
  facets,
  onApplyFilters,
  hasActiveFilters,
  onClearFilters,
}: LogTableProps) => {
  // At most one filter popover is open at a time; this holds which one.
  const [openFilter, setOpenFilter] = useState<OpenFilterKey>(null);
  const close = () => setOpenFilter(null);
  const toggle = (key: OpenFilterKey) =>
    setOpenFilter(openFilter === key ? null : key);

  return (
    <div
      className={`lv-tablewrap ${logs.length === 0 && openFilter ? 'lv-tablewrap-popover-space' : ''}`}
    >
      {/* Header is always rendered, even when there are no logs to show. */}
      <div className="lv-vheader">
        <FilterableColumnHeader
          title="Timestamp"
          columnClass="lv-col-timestamp"
          isActive={!!(filters.from || filters.to)}
          isOpen={openFilter === 'timestamp'}
          onToggle={() => toggle('timestamp')}
          onClose={close}
          extra={
            <button
              className="lv-sort-btn"
              title={
                filters.sortDir === 'asc'
                  ? 'Ascending — click for descending'
                  : 'Descending — click for ascending'
              }
              onClick={() =>
                onApplyFilters({
                  ...filters,
                  sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc',
                })
              }
            >
              {filters.sortDir === 'asc' ? '▲' : '▼'}
            </button>
          }
        >
          <RangeFilter
            value={{ from: filters.from, to: filters.to }}
            onApply={({ from, to }) => onApplyFilters({ ...filters, from, to })}
            onClose={close}
          />
        </FilterableColumnHeader>

        <FilterableColumnHeader
          title="Level"
          columnClass="lv-col-level"
          isActive={filters.levels.length > 0}
          isOpen={openFilter === 'level'}
          onToggle={() => toggle('level')}
          onClose={close}
        >
          <CheckboxListFilter
            title="Level"
            options={LEVEL_OPTIONS}
            selected={filters.levels}
            onApply={(levels) => onApplyFilters({ ...filters, levels })}
            onClose={close}
          />
        </FilterableColumnHeader>

        <FilterableColumnHeader
          title="File"
          columnClass="lv-col-service"
          isActive={filters.files.length > 0}
          isOpen={openFilter === 'service'}
          onToggle={() => toggle('service')}
          onClose={close}
        >
          <CheckboxListFilter
            title="File"
            options={facets.files}
            selected={filters.files}
            onApply={(files) => onApplyFilters({ ...filters, files })}
            onClose={close}
            formatOption={stripExtension}
          />
        </FilterableColumnHeader>

        <FilterableColumnHeader
          title="Request Type"
          columnClass="lv-col-request"
          isActive={filters.requestTypes.length > 0}
          isOpen={openFilter === 'requestType'}
          onToggle={() => toggle('requestType')}
          onClose={close}
        >
          <CheckboxListFilter
            title="Request Type"
            options={REQUEST_TYPE_OPTIONS}
            selected={filters.requestTypes}
            onApply={(requestTypes) =>
              onApplyFilters({ ...filters, requestTypes })
            }
            onClose={close}
          />
        </FilterableColumnHeader>

        <FilterableColumnHeader
          title="Message"
          columnClass="lv-col-message"
          isActive={!!filters.messageContains}
          isOpen={openFilter === 'message'}
          onToggle={() => toggle('message')}
          onClose={close}
        >
          <TextContainsFilter
            value={filters.messageContains}
            onApply={(messageContains) =>
              onApplyFilters({ ...filters, messageContains })
            }
            onClose={close}
          />
        </FilterableColumnHeader>

        <FilterableColumnHeader
          title="Source"
          columnClass="lv-col-source"
          isActive={filters.clientIds.length > 0 || filters.scope !== 'all'}
          isOpen={openFilter === 'source'}
          onToggle={() => toggle('source')}
          onClose={close}
        >
          <SourceFilter
            availableClientIds={facets.clientIds}
            value={{ clientIds: filters.clientIds, scope: filters.scope }}
            onApply={({ clientIds, scope }) =>
              onApplyFilters({ ...filters, clientIds, scope })
            }
            onClose={close}
          />
        </FilterableColumnHeader>
      </div>

      {logs.length === 0 ? (
        hasActiveFilters ? (
          <div className="lv-empty lv-empty-inline">
            No logs match the current filters.
            <button
              className="lv-btn lv-btn-primary lv-empty-clear-btn"
              onClick={onClearFilters}
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="lv-empty lv-empty-inline">
            No logs yet. Drag a log folder into the area above to get started.
          </div>
        )
      ) : (
        <List
          rowComponent={LogRow}
          rowCount={logs.length}
          rowHeight={52}
          rowProps={{ logs }}
          className="lv-vlist"
          onRowsRendered={(visibleRows) => {
            if (visibleRows.stopIndex >= logs.length - FETCH_THRESHOLD) {
              onNearEnd();
            }
          }}
        />
      )}
    </div>
  );
};

export default LogTableReactWindow;
