import { useState } from 'react';

interface CheckboxListFilterProps {
  title: string;
  options: string[];
  selected: string[];
  onApply: (selected: string[]) => void;
  onClose: () => void;
  /** Optional display transform (e.g. stripping file extensions) — the raw option value is still what gets applied. */
  formatOption?: (opt: string) => string;
}

/**
 * Multi-select checkbox filter (used for Level, File and Request Type columns).
 * Selections are kept in local draft state and only lifted to the table on
 * Apply — closing the popover without applying discards the changes, so
 * half-finished selections never trigger refetches.
 */
export const CheckboxListFilter = ({
  title,
  options,
  selected,
  onApply,
  onClose,
  formatOption,
}: CheckboxListFilterProps) => {
  const [draft, setDraft] = useState<string[]>(selected);

  const toggle = (opt: string) => {
    setDraft((prev) =>
      prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt],
    );
  };

  return (
    <div className="lv-popover-body">
      <div className="lv-popover-title">{title}</div>
      <div className="lv-popover-list">
        {options.map((opt) => (
          <label key={opt} className="lv-checkbox-row">
            <input
              type="checkbox"
              checked={draft.includes(opt)}
              onChange={() => toggle(opt)}
            />
            <span>{formatOption ? formatOption(opt) : opt}</span>
          </label>
        ))}
      </div>
      <div className="lv-popover-actions">
        <button className="lv-btn" onClick={() => setDraft([])}>
          Clear
        </button>
        <button
          className="lv-btn lv-btn-primary"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
        >
          Apply
        </button>
      </div>
    </div>
  );
};
