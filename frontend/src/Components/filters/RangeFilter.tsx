import { useState } from 'react';
import DatePicker, { registerLocale } from 'react-datepicker';
import { format, isAfter } from 'date-fns';
import { tr } from 'date-fns/locale';
import 'react-datepicker/dist/react-datepicker.css';

// Turkish locale for the calendar: day/month names and 24-hour time.
// Registered here (module scope) since RangeFilter is the only datepicker user.
registerLocale('tr', tr);

export interface RangeFilterValue {
  from: string | null;
  to: string | null;
}

interface RangeFilterProps {
  value: RangeFilterValue;
  onApply: (value: RangeFilterValue) => void;
  onClose: () => void;
}

// The backend expects a "YYYY-MM-DDTHH:mm" string — convert it into the Date
// type the DatePicker works with (and back on apply).
function parseIso(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * From/To timestamp range filter for the Timestamp column. The pickers render
 * into a portal (#lv-datepicker-portal) so the calendar isn't clipped by the
 * popover's overflow; FilterPopover's outside-click handler knows about that
 * portal and won't treat calendar clicks as "outside".
 */
export const RangeFilter = ({ value, onApply, onClose }: RangeFilterProps) => {
  const [fromDate, setFromDate] = useState<Date | null>(parseIso(value.from));
  const [toDate, setToDate] = useState<Date | null>(parseIso(value.to));

  const isInvalidRange = fromDate && toDate && isAfter(fromDate, toDate);

  return (
    <div className="lv-popover-body">
      <div className="lv-popover-title">Timestamp range</div>

      <div className="lv-popover-field">
        <span>From</span>
        <DatePicker
          selected={fromDate}
          onChange={(date: Date | null) => setFromDate(date)}
          showTimeSelect
          timeIntervals={5}
          locale="tr"
          dateFormat="dd.MM.yyyy HH:mm"
          placeholderText="dd.mm.yyyy hh:mm"
          className="lv-popover-input"
          isClearable
          portalId="lv-datepicker-portal"
        />
      </div>

      <div className="lv-popover-field">
        <span>To</span>
        <DatePicker
          selected={toDate}
          onChange={(date: Date | null) => setToDate(date)}
          showTimeSelect
          timeIntervals={5}
          locale="tr"
          dateFormat="dd.MM.yyyy HH:mm"
          placeholderText="dd.mm.yyyy hh:mm"
          className="lv-popover-input"
          isClearable
          portalId="lv-datepicker-portal"
        />
      </div>

      {isInvalidRange && (
        <div className="lv-popover-error">"From" must be before "To"</div>
      )}
      <div className="lv-popover-actions">
        <button
          className="lv-btn"
          onClick={() => {
            setFromDate(null);
            setToDate(null);
          }}
        >
          Clear
        </button>
        <button
          className="lv-btn lv-btn-primary"
          disabled={!!isInvalidRange}
          onClick={() => {
            onApply({
              from: fromDate ? format(fromDate, "yyyy-MM-dd'T'HH:mm") : null,
              to: toDate ? format(toDate, "yyyy-MM-dd'T'HH:mm") : null,
            });
            onClose();
          }}
        >
          Apply
        </button>
      </div>
    </div>
  );
};
