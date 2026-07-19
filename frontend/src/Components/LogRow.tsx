import { type RowComponentProps } from 'react-window';
import type { LogItem } from '../types';
import { levelKey, stripExtension } from '../utils/logFormat';

/**
 * A single virtualized table row, rendered by react-window. Only the rows
 * currently in the viewport are mounted, which is what keeps the table
 * responsive with hundreds of thousands of loaded rows.
 */
function LogRow({
  index,
  style,
  logs,
}: RowComponentProps<{
  logs: LogItem[];
}>) {
  const log = logs[index];
  const lvl = levelKey(log.level);
  // The raw timestamp is "DD.MM.YYYY HH:MM:sssss" — split once so date and
  // time can be styled differently.
  const [date, ...rest] = (log.timestamp ?? '').split(' ');
  const time = rest.join(' ');

  return (
    <div
      className={`lv-vrow ${index % 2 === 1 ? 'lv-vrow-odd' : ''}`}
      style={style}
    >
      <div
        className={`lv-vcell lv-col-timestamp lv-td-stripe lv-stripe-${lvl}`}
      >
        <span className="lv-ts-date">{date} </span>
        <span className="lv-ts-time">{time}</span>
      </div>
      <div className="lv-vcell lv-col-level">
        <span className={`lv-badge lv-badge-${lvl}`}>{log.level}</span>
      </div>
      <div
        className="lv-vcell lv-col-service lv-cell-clip lv-service"
        title={log.file_name}
      >
        {stripExtension(log.file_name)}
      </div>
      <div
        className="lv-vcell lv-col-request lv-cell-clip lv-request"
        title={log.request_type}
      >
        {log.request_type}
      </div>
      <div className="lv-vcell lv-col-message lv-msg" title={log.message}>
        {log.message}
      </div>
      <div className="lv-vcell lv-col-source lv-src" title={log.source_path}>
        {log.source_path}
      </div>
    </div>
  );
}

export default LogRow;
