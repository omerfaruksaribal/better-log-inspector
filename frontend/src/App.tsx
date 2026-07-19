import LogTableReactWindow from './Components/LogTableReactWindow';
import DropOverlay from './Components/DropOverlay';
import ErrorBoundary from './Components/ErrorBoundary';
import { useLogs } from './hooks/useLogs';
import { useTheme } from './hooks/useTheme';

import './styles/logviewer.css';

/**
 * Top-level composition: header (brand, upload, reset, theme), toolbar
 * (row count / loading / clear-filters), and the virtualized log table.
 * All data fetching and filter state lives in the useLogs hook.
 */
function App() {
  const {
    logs,
    loading,
    filters,
    facets,
    filtersActive,
    applyFilters,
    clearFilters,
    handleNearEnd,
    resetDatabase,
    reloadAfterUpload,
  } = useLogs();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="lv-shell">
      <header className="lv-header">
        <div className="lv-brand">
          <h1>Better Log Inspector</h1>
        </div>
        <div className="lv-spacer" />
        <DropOverlay onUploadComplete={reloadAfterUpload} />
        <button className="lv-btn lv-btn-danger" onClick={resetDatabase}>
          Clear logs
        </button>
        <button className="lv-btn" onClick={toggleTheme}>
          {theme === 'dark' ? '☀ Light' : '● Dark'}
        </button>
      </header>

      <div className="lv-toolbar">
        <span className="lv-page">
          {logs.length.toLocaleString()} rows loaded
        </span>
        {filtersActive && (
          <button className="lv-btn" onClick={clearFilters}>
            Clear all filters
          </button>
        )}
        {loading && <span className="lv-loading">loading…</span>}
      </div>

      {/* The error boundary keeps a rendering crash inside the table from
          blanking the whole app — the header/upload controls stay usable. */}
      <ErrorBoundary>
        <LogTableReactWindow
          logs={logs}
          onNearEnd={handleNearEnd}
          filters={filters}
          facets={facets}
          onApplyFilters={applyFilters}
          hasActiveFilters={filtersActive}
          onClearFilters={clearFilters}
        />
      </ErrorBoundary>
    </div>
  );
}

export default App;
