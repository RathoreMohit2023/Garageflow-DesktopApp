import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_LABELS } from '../../utils/businessReports';

/** Month navigator shared by Accounts and Reports. */
export default function PeriodPicker({ month, year, allTime, onShift, onAllTime }) {
  return (
    <div className="gf-period">
      <button type="button" className="gf-icon-btn" onClick={() => onShift(-1)} aria-label="Previous month">
        <ChevronLeft size={18} />
      </button>
      <strong>{allTime ? 'All Time' : `${MONTH_LABELS[month]} ${year}`}</strong>
      <button type="button" className="gf-icon-btn" onClick={() => onShift(1)} aria-label="Next month">
        <ChevronRight size={18} />
      </button>
      {onAllTime ? (
        <button
          type="button"
          className={`gf-btn gf-btn-sm ${allTime ? 'gf-btn-primary' : 'gf-btn-ghost'}`}
          onClick={onAllTime}
        >
          All Time
        </button>
      ) : null}
    </div>
  );
}
