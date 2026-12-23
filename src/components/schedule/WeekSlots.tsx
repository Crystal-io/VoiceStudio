import { fromISO, formatDayLong, WEEKDAYS_SHORT } from '@/lib/dates'
import { STEP, type DaySlots, type Week } from '@/lib/slots'

/** Высота получасовой строки, px. */
const ROW = 26

/**
 * Неделя «понедельник — воскресенье» для выбора времени: колонки — дни,
 * строки — получасовые отметки рабочих часов студии. Нажимается только
 * свободное время; занятое, прошедшее, праздники и выходные закрыты.
 */
export function WeekSlots({
  week,
  today,
  duration,
  onPick,
}: {
  week: Week
  today: string
  /** нужна для подписи: место под занятие такой длины */
  duration: number
  onPick: (date: string, start: string) => void
}) {
  const { times, days } = week

  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200 dark:ring-slate-700">
      {/* шапка с днями — не уезжает при прокрутке времени */}
      <div className="flex border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
        <div className="w-10 shrink-0" />
        {days.map((d, i) => (
          <DayHead key={d.date} day={d} index={i} today={today} />
        ))}
      </div>

      <div className="max-h-[60vh] overflow-y-auto">
        {/* отступ сверху: иначе подпись первого часа обрезается краем прокрутки */}
        <div className="flex pt-2">
          {/* шкала времени: подписываем только круглые часы */}
          <div className="w-10 shrink-0">
            {times.map((min) => (
              <div
                key={min}
                style={{ height: ROW }}
                className="relative text-[10px] font-medium text-slate-400"
              >
                {min % 60 === 0 && (
                  <span className="absolute right-1 -top-1.5">{Math.floor(min / 60)}:00</span>
                )}
              </div>
            ))}
          </div>

          {days.map((day) => (
            <div key={day.date} className="flex-1 border-l border-slate-100 dark:border-slate-800">
              {day.closed ? (
                <ClosedColumn rows={times.length} reason={day.closed} />
              ) : (
                day.slots.map((slot) => {
                  const hour = slot.min % 60 === 0
                  const border = hour
                    ? 'border-t border-slate-200 dark:border-slate-700'
                    : 'border-t border-dashed border-slate-100 dark:border-slate-800'
                  if (!slot.free) {
                    return (
                      <div
                        key={slot.min}
                        style={{ height: ROW }}
                        aria-hidden
                        className={`${border} ${
                          slot.busy === 'past'
                            ? 'bg-slate-50 dark:bg-slate-900'
                            : 'bg-slate-200/70 dark:bg-slate-700/60'
                        }`}
                      />
                    )
                  }
                  return (
                    <button
                      key={slot.min}
                      type="button"
                      onClick={() => onPick(day.date, slot.start)}
                      style={{ height: ROW }}
                      aria-label={`${formatDayLong(day.date)}, ${slot.start}, свободно ${duration} минут`}
                      className={`${border} block w-full bg-brand-50/60 transition hover:bg-brand-200 active:bg-brand-300 dark:bg-brand-950/40 dark:hover:bg-brand-800/60`}
                    />
                  )
                })
              )}
            </div>
          ))}
        </div>
      </div>

      <Legend />
    </div>
  )
}

function DayHead({ day, index, today }: { day: DaySlots; index: number; today: string }) {
  const isToday = day.date === today
  const dim = day.closed !== null
  return (
    <div
      className="flex-1 py-1.5 text-center"
      title={day.holiday ?? (day.closed === 'dayOff' ? 'Студия не работает' : undefined)}
    >
      <div
        className={`text-[10px] font-medium uppercase ${
          index >= 5 ? 'text-rose-400' : 'text-slate-400'
        }`}
      >
        {WEEKDAYS_SHORT[index]}
      </div>
      <div
        className={`mx-auto flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
          isToday ? 'bg-brand-600 text-white' : dim ? 'text-slate-400' : ''
        }`}
      >
        {fromISO(day.date).getDate()}
      </div>
    </div>
  )
}

/** День целиком закрыт: праздник, выходной студии или уже прошёл. */
function ClosedColumn({ rows, reason }: { rows: number; reason: 'holiday' | 'dayOff' | 'past' }) {
  return (
    <div
      style={{ height: rows * ROW }}
      className={
        reason === 'past'
          ? 'bg-slate-50 dark:bg-slate-900'
          : 'bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,rgb(0_0_0/0.05)_5px,rgb(0_0_0/0.05)_10px)] dark:bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,rgb(255_255_255/0.06)_5px,rgb(255_255_255/0.06)_10px)]'
      }
    />
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-brand-200 dark:bg-brand-800/70" />
        свободно
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-slate-200 dark:bg-slate-700" />
        занято
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded bg-[repeating-linear-gradient(45deg,transparent,transparent_3px,rgb(0_0_0/0.12)_3px,rgb(0_0_0/0.12)_6px)] ring-1 ring-slate-200 dark:ring-slate-700" />
        выходной
      </span>
      <span className="text-slate-400">шаг {STEP} мин</span>
    </div>
  )
}
