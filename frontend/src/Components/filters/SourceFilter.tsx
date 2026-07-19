import { useState } from 'react';

export interface SourceFilterValue {
  clientIds: number[];
  scope: 'all' | 'service' | 'other';
}

interface SourceFilterProps {
  availableClientIds: number[];
  value: SourceFilterValue;
  onApply: (value: SourceFilterValue) => void;
  onClose: () => void;
}

/**
 * Filter for the Source column: which clients to include (checkboxes, options
 * come from the /facets endpoint) combined with a service/other scope (radio).
 * Like the other filters, edits stay in draft state until Apply.
 */
export const SourceFilter = ({
  availableClientIds,
  value,
  onApply,
  onClose,
}: SourceFilterProps) => {
  const [draftClientIds, setDraftClientIds] = useState<number[]>(
    value.clientIds,
  );
  const [draftScope, setDraftScope] = useState<SourceFilterValue['scope']>(
    value.scope,
  );

  const toggleClient = (c: number) => {
    setDraftClientIds((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c],
    );
  };

  return (
    <div className="lv-popover-body">
      <div className="lv-popover-title">Client</div>
      <div className="lv-popover-list">
        {availableClientIds.map((c) => (
          <label key={c} className="lv-checkbox-row">
            <input
              type="checkbox"
              checked={draftClientIds.includes(c)}
              onChange={() => toggleClient(c)}
            />
            <span>Client {c}</span>
          </label>
        ))}
      </div>

      <div className="lv-popover-title">Scope</div>
      <div className="lv-popover-list">
        {(['all', 'service', 'other'] as const).map((s) => (
          <label key={s} className="lv-checkbox-row">
            <input
              type="radio"
              name="scope"
              checked={draftScope === s}
              onChange={() => setDraftScope(s)}
            />
            <span>
              {s === 'all'
                ? 'Show all logs'
                : s === 'service'
                  ? 'Only service logs'
                  : 'Only other logs'}
            </span>
          </label>
        ))}
      </div>

      <div className="lv-popover-actions">
        <button
          className="lv-btn"
          onClick={() => {
            setDraftClientIds([]);
            setDraftScope('all');
          }}
        >
          Clear
        </button>
        <button
          className="lv-btn lv-btn-primary"
          onClick={() => {
            onApply({ clientIds: draftClientIds, scope: draftScope });
            onClose();
          }}
        >
          Apply
        </button>
      </div>
    </div>
  );
};
