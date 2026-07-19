import type { ReactNode } from 'react';
import FilterPopover from './FilterPopover';

interface FilterableColumnHeaderProps {
  /** Text shown on the header button. */
  title: string;
  /** Extra lv-col-* class that sets this column's width. */
  columnClass: string;
  /** Highlights the header button when its column has an active filter. */
  isActive: boolean;
  /** Whether this column's filter popover is currently open. */
  isOpen: boolean;
  /** Toggles this column's popover open/closed. */
  onToggle: () => void;
  /** Closes the popover (passed through to FilterPopover's outside-click handling). */
  onClose: () => void;
  /** The filter content rendered inside the popover. */
  children: ReactNode;
  /** Optional extra control rendered next to the title (the Timestamp column's sort toggle). */
  extra?: ReactNode;
}

/**
 * Shared layout for one filterable column header: the toggle button (with
 * active-filter highlight) plus the popover that hosts the column's filter
 * content. Every column header in the table is one instance of this, which
 * keeps the six columns from repeating the same markup.
 */
const FilterableColumnHeader = ({
  title,
  columnClass,
  isActive,
  isOpen,
  onToggle,
  onClose,
  children,
  extra,
}: FilterableColumnHeaderProps) => {
  const button = (
    <button
      className={`lv-vheader-btn ${isActive ? 'lv-vheader-btn-active' : ''}`}
      onClick={onToggle}
    >
      {title}
    </button>
  );

  return (
    <div className={`lv-vheader-cell ${columnClass} lv-vheader-filterable`}>
      {extra ? (
        <div className="lv-vheader-inner">
          {button}
          {extra}
        </div>
      ) : (
        button
      )}
      <FilterPopover open={isOpen} onClose={onClose}>
        {children}
      </FilterPopover>
    </div>
  );
};

export default FilterableColumnHeader;
