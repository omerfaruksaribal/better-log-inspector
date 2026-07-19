import { useState } from 'react';

interface TextContainsFilterProps {
  value: string;
  onApply: (value: string) => void;
  onClose: () => void;
}

/**
 * Free-text substring filter for the Message column (case-insensitive ILIKE
 * on the backend). Draft state until Apply, like the other filters.
 */
export const TextContainsFilter = ({
  value,
  onApply,
  onClose,
}: TextContainsFilterProps) => {
  const [draft, setDraft] = useState(value);

  return (
    <div className="lv-popover-body">
      <div className="lv-popover-title">Message contains</div>
      <input
        type="text"
        className="lv-popover-input"
        placeholder="e.g. timeout, .., error code"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={200}
        autoFocus
      />
      <div className="lv-popover-actions">
        <button className="lv-btn" onClick={() => setDraft('')}>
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
