import type { Directory } from '@/lib/directory'
import type { Session } from '@/lib/types'
import { formatDayLong, fromISO, WEEKDAYS_SHORT } from '@/lib/dates'

/**
 * Месяц целиком: колонки — дни недели, строки — недели. В клетке число и
 * сколько в этот день занятий. Нажатие открывает день списком.
 *
 * Сетка начинается с понедельника недели, в которую попало первое число,
 * поэтому с краёв видны несколько дней соседних месяцев — они приглушены.
 */
export function MonthGrid({
  month,
  days,
  byDay,
  dir,
  today,
  selected,
  onPick,
}: {
  /** любая дата месяца — по ней отличаем «свои» дни от соседних */
  month: string
  /** все дни сетки подряд, кратно семи */
  days: string[]
  byDay: Map<string, Session[]>
  dir: Directory
  today: string
  selected: string
  onPick: (date: string) => void
}) {
  const prefix = month.slice(0, 7)

  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200 dark:ring-slate-700">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
        {WEEKDAYS_SHORT.map((w, i) => (
          <div
            key={w}
            className={`py-1.5 text-center text-[11px] font-semibold uppercase ${
              i >= 5 ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((d) => {
          const count = (byDay.get(d) ?? []).filter((s) => s.status !== 'cancelled').length
          const holiday = dir.holidays.get(d)
          const outside = !d.startsWith(prefix)
          const isToday = d === today
          const isSelected = d === selected
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              aria-label={
                holiday
                  ? `${formatDayLong(d)}, праздник: ${holiday}, занятий: ${count}`
                  : `${formatDayLong(d)}, занятий: ${count}`
              }
              aria-pressed={isSelected}
              title={holiday}
              className={`flex h-14 flex-col items-center justify-center gap-1 border-b border-l border-slate-100 transition first:border-l-0 dark:border-slate-800 ${
                isSelected ? 'bg-brand-50 dark:bg-brand-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              } ${outside ? 'opacity-40' : ''}`}
            >
              <span
                className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold ${
                  isToday
                    ? 'bg-brand-600 text-white'
                    : holiday
                      ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300'
                      : ''
                }`}
              >
                {fromISO(d).getDate()}
              </span>
              <span className="h-3.5 text-[11px] font-medium leading-none text-slate-500 dark:text-slate-400">
                {count > 0 ? count : ''}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
