import { useEffect, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useProfile } from '@/lib/profile'
import { useDirectory, type Directory } from '@/lib/directory'
import type { Attendance, RoomBooking, Session } from '@/lib/types'
import {
  addDays,
  endOfMonth,
  addMonths,
  formatDayLong,
  formatDayShort,
  formatMonth,
  formatWeekRange,
  fromISO,
  isISODate,
  startOfWeek,
  startOfMonth,
  todayISO,
  weekdayOf,
  weekDays,
  WEEKDAYS_SHORT,
} from '@/lib/dates'
import { ensureSessions, loadSessions } from '@/lib/schedule'
import { loadAttendance } from '@/lib/attendance'
import { loadBookings } from '@/lib/bookings'
import { Button, Card, EmptyState, ErrorNote, Modal, Segmented, SelectField, Spinner } from '@/components/ui'
import { BoltIcon, CalendarIcon, ChevronLeftIcon, ChevronRightIcon, DoorIcon, PlusIcon } from '@/components/icons'
import { LessonCard } from '@/components/schedule/LessonCard'
import { NewLessonModal } from '@/components/schedule/NewLessonModal'
import { LessonDialogs } from '@/components/schedule/LessonDialogs'
import { RoomGrid } from '@/components/schedule/RoomGrid'
import { MonthGrid } from '@/components/schedule/MonthGrid'
import { BookingModal, BookingSheet } from '@/components/schedule/BookingDialogs'
import { QuickBook } from '@/components/schedule/QuickBook'

/**
 * rooms — сетка «кабинет × время» за день.
 * Видна всем: директору — все занятия, педагогу — свои, чужие как «занято».
 */
type View = 'day' | 'week' | 'rooms' | 'month'

/** Нажали на свободное место в сетке — что ставим. */
type Slot = { roomId: string | null; start: string }

export function SchedulePage() {
  const { profile } = useProfile()
  const { dir, error: dirError, reload: reloadDir } = useDirectory()
  const [params, setParams] = useSearchParams()

  const isDirector = profile?.role === 'director'
  const today = todayISO()
  const date = isISODate(params.get('date')) ? params.get('date')! : today
  const viewParam = params.get('view')
  const view: View =
    viewParam === 'week'
      ? 'week'
      : viewParam === 'rooms'
        ? 'rooms'
        : viewParam === 'month'
          ? 'month'
          : 'day'
  // педагог видит только свои занятия; директор — всех или выбранного
  const teacherFilter = isDirector ? (params.get('teacher') ?? 'all') : (profile?.id ?? '')
  // сетке кабинетов нужны занятия всех педагогов
  const loadTeacher = view === 'rooms' || teacherFilter === 'all' ? undefined : teacherFilter

  const weekStart = startOfWeek(date)
  const weekEnd = addDays(weekStart, 6)
  const days = weekDays(weekStart)

  // «Месяц»: сетка начинается с понедельника недели, в которую попало первое
  // число, и занимает столько недель, сколько нужно этому месяцу (5 или 6)
  const monthStart = startOfMonth(date)
  const gridStart = startOfWeek(monthStart)
  const monthWeeks = Math.ceil((weekdayOf(monthStart) + Number(endOfMonth(date).slice(8))) / 7)
  const monthDays = Array.from({ length: monthWeeks * 7 }, (_, i) => addDays(gridStart, i))
  // что грузим: месяц целиком или одну неделю
  const from = view === 'month' ? gridStart : weekStart
  const to = view === 'month' ? monthDays[monthDays.length - 1] : weekEnd

  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [attendance, setAttendance] = useState<Map<string, Attendance[]>>(new Map())
  const [loadError, setLoadError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  /** открыта форма нового занятия; из сетки — с кабинетом и временем */
  const [creating, setCreating] = useState<{ start?: string; roomId?: string | null } | null>(
    null,
  )
  const [selected, setSelected] = useState<Session | null>(null)
  const [bookings, setBookings] = useState<RoomBooking[]>([])
  const [choosing, setChoosing] = useState<Slot | null>(null)
  const [booking, setBooking] = useState<Partial<Slot> | null>(null)
  const [selectedBooking, setSelectedBooking] = useState<RoomBooking | null>(null)
  /** быстрая запись из нажатой клетки: время и кабинет уже известны */
  const [quick, setQuick] = useState<Slot | null>(null)

  useEffect(() => {
    let alive = true
    void (async () => {
      const ensureError = await ensureSessions(to)
      const [res, book] = await Promise.all([
        loadSessions(from, to, loadTeacher),
        loadBookings(from, to),
      ])
      const att = await loadAttendance(res.sessions.map((s) => s.id), { money: true })
      if (!alive) return
      setSessions(res.sessions)
      setBookings(book.bookings)
      setAttendance(att.bySession)
      setLoadError(ensureError ?? res.error ?? book.error ?? att.error)
    })()
    return () => {
      alive = false
    }
  }, [from, to, loadTeacher, version])

  function update(next: { date?: string; view?: View; teacher?: string }) {
    const p = new URLSearchParams(params)
    if (next.date !== undefined) p.set('date', next.date)
    if (next.view !== undefined) {
      if (next.view === 'day') p.delete('view')
      else p.set('view', next.view)
    }
    if (next.teacher !== undefined) {
      if (next.teacher === 'all') p.delete('teacher')
      else p.set('teacher', next.teacher)
    }
    setParams(p, { replace: true })
  }

  function changed(goTo?: string) {
    setSelected(null)
    setCreating(null)
    setBooking(null)
    setSelectedBooking(null)
    if (goTo) update({ date: goTo })
    setVersion((v) => v + 1)
  }

  const byDay = new Map<string, Session[]>()
  for (const s of sessions ?? []) {
    const list = byDay.get(s.date) ?? []
    list.push(s)
    byDay.set(s.date, list)
  }
  const showTeacher = isDirector && teacherFilter === 'all'

  const teacherOptions = dir?.profiles.filter((p) => p.is_active) ?? []

  const renderList = (list: Session[]) => (
    <div className="space-y-2">
      {list.map((s) => (
        <LessonCard
          key={s.id}
          session={s}
          dir={dir!}
          attendance={attendance.get(s.id) ?? []}
          showTeacher={showTeacher}
          onClick={() => setSelected(s)}
        />
      ))}
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Расписание</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isDirector ? 'Все занятия студии.' : 'Ваши занятия.'}
          </p>
        </div>
        <Button onClick={() => setCreating({})} disabled={!dir} className="shrink-0">
          <PlusIcon className="size-5" />
          Добавить
        </Button>
      </div>

      <Card className="p-3">
        <div className="flex items-center justify-between gap-2">
          <NavButton
            label={view === 'month' ? 'Предыдущий месяц' : 'Предыдущая неделя'}
            onClick={() => update({ date: view === 'month' ? addMonths(date, -1) : addDays(date, -7) })}
          >
            <ChevronLeftIcon className="size-5" />
          </NavButton>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">
              {view === 'month' ? formatMonth(date) : formatWeekRange(weekStart)}
            </span>
            {(view === 'month'
              ? date.slice(0, 7) !== today.slice(0, 7)
              : date < startOfWeek(today) || date > addDays(startOfWeek(today), 6)) && (
              <button
                type="button"
                onClick={() => update({ date: today })}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 ring-1 ring-brand-200 transition hover:bg-brand-50 dark:text-brand-400 dark:ring-brand-800 dark:hover:bg-brand-950/40"
              >
                Сегодня
              </button>
            )}
          </div>
          <NavButton
            label={view === 'month' ? 'Следующий месяц' : 'Следующая неделя'}
            onClick={() => update({ date: view === 'month' ? addMonths(date, 1) : addDays(date, 7) })}
          >
            <ChevronRightIcon className="size-5" />
          </NavButton>
        </div>

        {view !== 'month' && (
        <div className="mt-2 grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const count = (byDay.get(d) ?? []).filter((s) => s.status !== 'cancelled').length
            const isSelected = view !== 'week' && d === date
            const holiday = dir?.holidays.get(d)
            return (
              <button
                key={d}
                type="button"
                onClick={() => update({ date: d, view: view === 'week' ? 'day' : undefined })}
                aria-label={holiday ? `${formatDayLong(d)}, праздник: ${holiday}` : formatDayLong(d)}
                title={holiday}
                aria-pressed={isSelected}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
                  isSelected
                    ? 'bg-brand-600 text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`text-[11px] font-medium uppercase ${
                    isSelected ? 'text-white/80' : i >= 5 ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  {WEEKDAYS_SHORT[i]}
                </span>
                <span
                  className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold ${
                    d === today && !isSelected ? 'ring-2 ring-brand-500' : ''
                  } ${holiday && !isSelected ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300' : ''}`}
                >
                  {fromISO(d).getDate()}
                </span>
                <span
                  className={`size-1.5 rounded-full ${
                    count === 0 ? 'bg-transparent' : isSelected ? 'bg-white' : 'bg-brand-500'
                  }`}
                />
              </button>
            )
          })}
        </div>
        )}
      </Card>

      <Segmented<View>
        value={view}
        onChange={(v) => update({ view: v })}
        options={[
          { value: 'day', label: 'День' },
          { value: 'week', label: 'Неделя' },
          { value: 'month', label: 'Месяц' },
          { value: 'rooms', label: 'Кабинеты' },
        ]}
      />

      {isDirector && view !== 'rooms' && (
        <SelectField
          value={teacherFilter}
          onChange={(e) => update({ teacher: e.target.value })}
          aria-label="Педагог"
        >
          <option value="all">Все педагоги</option>
          {teacherOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </SelectField>
      )}

      {(dirError || loadError) && <ErrorNote text={(dirError ?? loadError)!} />}

      {!sessions || !dir ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : view === 'month' ? (
        <section className="space-y-2">
          <MonthGrid
            month={monthStart}
            days={monthDays}
            byDay={byDay}
            dir={dir}
            today={today}
            selected={date}
            onPick={(d) => update({ date: d, view: 'day' })}
          />
          <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
            Число под датой — сколько в этот день занятий. Нажмите день, чтобы открыть его
            списком.
          </p>
        </section>
      ) : view === 'rooms' && profile ? (
        <div className="space-y-4">
          {/* таблица «Загрузка кабинетов» (RoomHeatmap, расчёт roomLoad) убрана
              с экрана по решению директора — код оставлен */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <DayHeading date={date} today={today} dir={dir} />
              <div className="flex shrink-0 gap-1.5">
                <Link
                  to="/board"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800"
                >
                  Табло
                </Link>
                <button
                  type="button"
                  onClick={() => setBooking({})}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 ring-1 ring-brand-200 transition hover:bg-brand-50 dark:text-brand-400 dark:ring-brand-800 dark:hover:bg-brand-950/40"
                >
                  Забронировать
                </button>
              </div>
            </div>
            <RoomGrid
              date={date}
              sessions={byDay.get(date) ?? []}
              bookings={bookings.filter((b) => b.date === date)}
              dir={dir}
              me={profile}
              canCreate={date >= today}
              onSelect={setSelected}
              onSelectBooking={setSelectedBooking}
              onCreate={(roomId, start) => setChoosing({ roomId, start })}
            />
          </section>
        </div>
      ) : view === 'day' ? (
        <section className="space-y-2">
          <DayHeading date={date} today={today} dir={dir} />
          {(byDay.get(date) ?? []).length > 0 ? (
            renderList(byDay.get(date)!)
          ) : (
            <Card>
              <EmptyState
                icon={<CalendarIcon className="size-6" />}
                title="Занятий нет"
                hint="Нажмите «Добавить», чтобы поставить занятие на этот день."
              />
            </Card>
          )}
        </section>
      ) : (sessions ?? []).length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarIcon className="size-6" />}
            title="На этой неделе занятий нет"
            hint="Добавьте разовое или повторяющееся занятие."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {days
            .filter((d) => byDay.has(d))
            .map((d) => (
              <section key={d} className="space-y-2">
                <DayHeading date={d} today={today} dir={dir} />
                {renderList(byDay.get(d)!)}
              </section>
            ))}
        </div>
      )}

      {creating && dir && profile && (
        <NewLessonModal
          dir={dir}
          me={profile}
          defaultDate={date < today ? today : date}
          defaultStart={creating.start}
          defaultRoomId={creating.roomId}
          onClose={() => setCreating(null)}
          onDone={changed}
          reloadDir={reloadDir}
        />
      )}

      {selected && dir && profile && (
        <LessonDialogs
          key={selected.id}
          session={selected}
          dir={dir}
          me={profile}
          onClose={() => setSelected(null)}
          onChanged={changed}
          reloadDir={reloadDir}
        />
      )}

      {choosing && dir && (
        <SlotChoice
          slot={choosing}
          date={date}
          dir={dir}
          onQuick={() => {
            setQuick(choosing)
            setChoosing(null)
          }}
          onLesson={() => {
            setCreating(choosing)
            setChoosing(null)
          }}
          onBooking={() => {
            setBooking(choosing)
            setChoosing(null)
          }}
          onClose={() => setChoosing(null)}
        />
      )}

      {quick && dir && profile && (
        <QuickBook
          dir={dir}
          me={profile}
          slot={{ date, start: quick.start }}
          roomId={quick.roomId}
          onClose={() => setQuick(null)}
          onDone={(d) => {
            setQuick(null)
            changed(d)
          }}
        />
      )}

      {booking && dir && profile && (
        <BookingModal
          dir={dir}
          me={profile}
          defaultDate={date < today ? today : date}
          defaultStart={booking.start}
          defaultRoomId={booking.roomId}
          onClose={() => setBooking(null)}
          onDone={changed}
        />
      )}

      {selectedBooking && dir && profile && (
        <BookingSheet
          key={selectedBooking.id}
          booking={selectedBooking}
          dir={dir}
          me={profile}
          onClose={() => setSelectedBooking(null)}
          onChanged={() => changed()}
        />
      )}
    </div>
  )
}

/** «Вторник, 27 октября · сегодня · праздник: …» */
function DayHeading({ date, today, dir }: { date: string; today: string; dir: Directory }) {
  const holiday = dir.holidays.get(date)
  return (
    <h3 className="min-w-0 px-1 text-sm font-semibold text-slate-500 first-letter:uppercase dark:text-slate-400">
      {formatDayLong(date)}
      {date === today ? ' · сегодня' : ''}
      {holiday && <span className="text-rose-500"> · {holiday}</span>}
    </h3>
  )
}

/** Свободное место в сетке: поставить занятие или забронировать кабинет. */
function SlotChoice({
  slot,
  date,
  dir,
  onQuick,
  onLesson,
  onBooking,
  onClose,
}: {
  slot: Slot
  date: string
  dir: Directory
  onQuick: () => void
  onLesson: () => void
  onBooking: () => void
  onClose: () => void
}) {
  const room = slot.roomId ? dir.roomById.get(slot.roomId)?.name : 'Без кабинета'
  return (
    <Modal title="Что поставить?" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {room} · {formatDayShort(date)}, {slot.start}
        </p>
        <Button type="button" onClick={onQuick} className="w-full">
          <BoltIcon className="size-5" />
          Записать ученика
        </Button>
        <Button type="button" variant="ghost" onClick={onLesson} className="w-full">
          <CalendarIcon className="size-5" />
          Занятие с разбором (группа, повтор…)
        </Button>
        {slot.roomId && (
          <Button type="button" variant="ghost" onClick={onBooking} className="w-full">
            <DoorIcon className="size-5" />
            Бронь кабинета (репетиция, концерт…)
          </Button>
        )}
      </div>
    </Modal>
  )
}

function NavButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  )
}
