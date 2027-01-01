import React, { useMemo } from 'react';
import { cn } from '../ui';
import { getMonthKey, getWeekdayIndex } from '../../lib/dates';

interface HeatmapCell {
  date: string;
  score: number;
  level: 0 | 1 | 2 | 3 | 4;
  details: string;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const ContributionHeatmap: React.FC<{
  cells: HeatmapCell[];
  year: number;
  onSelectDate?: (date: string) => void;
}> = React.memo(({ cells, year, onSelectDate }) => {
  const { weeks, monthLabels } = useMemo(() => {
    if (cells.length === 0) return { weeks: [], monthLabels: [] };
    const startOffset = getWeekdayIndex(cells[0].date); // 0=Sun
    const padded: Array<HeatmapCell | null> = Array(startOffset).fill(null).concat(cells);
    const cols: Array<Array<HeatmapCell | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }

    const seen = new Set<string>();
    const labels: Array<{ col: number; label: string }> = [];
    cols.forEach((col, colIdx) => {
      const firstReal = col.find((c) => c !== null);
      if (firstReal) {
        const mk = getMonthKey(firstReal.date);
        if (!seen.has(mk)) {
          seen.add(mk);
          labels.push({ col: colIdx, label: MONTH_NAMES[Number(mk.slice(5, 7)) - 1] });
        }
      }
    });
    return { weeks: cols, monthLabels: labels };
  }, [cells]);

  const levelStyles: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: 'bg-[var(--surface-2)]',
    1: 'bg-[var(--accent)]/25',
    2: 'bg-[var(--accent)]/50',
    3: 'bg-[var(--accent)]/75',
    4: 'bg-[var(--accent)]',
  };

  const activeDays = cells.filter((c) => c.score > 0).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>
          <strong className="text-[var(--text)] tabular-nums">{activeDays}</strong> active days logged in {year}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Quiet</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span key={lvl} className={cn('w-2.5 h-2.5 rounded-[3px]', levelStyles[lvl])} />
          ))}
          <span>Consistent</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-[680px]">
          <div className="relative h-4 mb-1 text-[10px] text-[var(--text-muted)]">
            {monthLabels.map((m) => (
              <span
                key={m.label}
                style={{ left: `${m.col * 13}px` }}
                className="absolute top-0"
              >
                {m.label}
              </span>
            ))}
          </div>
          <div className="flex gap-[3px]">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-[3px]">
                {Array.from({ length: 7 }).map((_, dIdx) => {
                  const cell = week[dIdx];
                  if (!cell) return <span key={dIdx} className="w-[10px] h-[10px]" />;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => onSelectDate?.(cell.date)}
                      title={`${cell.date} — ${cell.details}`}
                      aria-label={`${cell.date}: ${cell.details}`}
                      className={cn(
                        'w-[10px] h-[10px] rounded-[2.5px] transition-transform hover:scale-125 cursor-pointer',
                        levelStyles[cell.level],
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
ContributionHeatmap.displayName = 'ContributionHeatmap';
