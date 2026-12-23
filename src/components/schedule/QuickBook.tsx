import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Directory } from '@/lib/directory'
import type { Profile, RoomBooking, Session, Student } from '@/lib/types'
import {
  addDays,
  formatDayLong,
  formatWeekRange,
  startOfWeek,
  timeRange,
  todayISO,
} from '@/lib/dates'
import { ensureSessions, horizonFrom, loadSessions } from '@/lib/schedule'
import { loadBookings } from '@/lib/bookings'
import { money, pickTariff, rateFor, tariffTitle } from '@/lib/tariffs'
import { ageFrom } from '@/lib/format'
import { weekSlots, hasFree } from '@/lib/slots'
import { Button, ErrorNote, Modal, SearchField, Segmented, Spinner } from '@/components/ui'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import { StudentAvatar } from '@/components/students/StudentAvatar'
import { WeekSlots } from '@/components/schedule/WeekSlots'

/** Длительность быстрой записи: только два варианта, по умолчанию час. */
const DURATIONS = [30, 60] as const
type Duration = (typeof DURATIONS)[number]

type Step = 'slot' | 'student' | 'confirm'
type Picked = { date: string; start: string }

/**
 * Быстрая запись ученика на урок — два входа:
 *  1. из карточки ученика: ученик известен, выбираем время;
 *  2. из расписания: время известно, выбираем ученика.
 * В обоих случаях заканчивается экраном подтверждения.
 *
 * Занятие разовое, кабинет — «свой» (profiles.default_room_id), тариф
 * подбирается по составу и длительности. Серию по-прежнему заводят через
 * полную форму «Новое занятие».
 */
export function QuickBook({
  dir,
  me,
  student: fixedStudent,
  slot: fixedSlot,
  roomId: fixedRoomId,
  onClose,
  onDone,
}: {
  dir: Directory
  me: Profile
  /** сценарий 1: ученик известен заранее */
  student?: Student
  /** сценарий 2: время известно заранее */
  slot?: Picked
  /** кабинет из нажатой клетки сетки — важнее «своего» */
  roomId?: string | null
  onClose: () => void
  onDone: (date: string) => void
}) {
  const today = todayISO()
  const rooms = dir.rooms.filter((r) => r.is_active)
  // «свой» кабинет педагога; не задан — первый активный
  const [roomId, setRoomId] = useState<string | null>(
    fixedRoomId !== undefined ? fixedRoomId : (me.default_room_id ?? rooms[0]?.id ?? null),
  )
  const [duration, setDuration] = useState<Duration>(60)
  const [student, setStudent] = useState<Student | null>(fixedStudent ?? null)
  const [picked, setPicked] = useState<Picked | null>(fixedSlot ?? null)
  const [step, setStep] = useState<Step>(
    fixedSlot ? (fixedStudent ? 'confirm' : 'student') : 'slot',
  )
  const [weekStart, setWeekStart] = useState(() => startOfWeek(fixedSlot?.date ?? today))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // занятия и брони недели — для расчёта свободного времени
  const [data, setData] = useState<{ sessions: Session[]; bookings: RoomBooking[] } | null>(null)
  useEffect(() => {
    let alive = true
    setData(null)
    void (async () => {
      const weekEnd = addDays(weekStart, 6)
      await ensureSessions(weekEnd)
      const [res, book] = await Promise.all([
        loadSessions(weekStart, weekEnd),
        loadBookings(weekStart, weekEnd),
      ])
      if (!alive) return
      setData({ sessions: res.sessions, bookings: book.bookings })
      setError(res.error ?? book.error)
    })()
    return () => {
      alive = false
    }
  }, [weekStart])

  const week = useMemo(() => {
    if (!data) return null
    const now = new Date()
    return weekSlots({
      weekStart,
      teacherId: me.id,
      roomId,
      duration,
      sessions: data.sessions,
      bookings: data.bookings,
      dir,
      today,
      nowMin: now.getHours() * 60 + now.getMinutes(),
    })
  }, [data, weekStart, me.id, roomId, duration, dir, today])

  const roomName = roomId ? (dir.roomById.get(roomId)?.name ?? '—') : 'Без кабинета'
  const tariff = pickTariff(dir, false, duration)
  // цена тарифа — по ставке на дату занятия, с учётом особых условий педагога
  const rate =
    tariff && picked ? rateFor(dir, tariff.id, me.id, picked.date) : null

  /** Кабинет из подтверждения запоминается в профиле — в следующий раз он же. */
  async function chooseRoom(next: string | null) {
    setRoomId(next)
    if (next === me.default_room_id) return
    await supabase.from('profiles').update({ default_room_id: next }).eq('id', me.id)
  }

  async function save() {
    if (!student || !picked) return
    setError(null)
    setBusy(true)
    const { error } = await supabase.rpc('create_lesson', {
      p_teacher: me.id,
      p_room: roomId,
      p_group: null,
      p_students: [student.id],
      p_date: picked.date,
      p_start: picked.start,
      p_duration: duration,
      p_weekdays: null,
      p_end: null,
      p_until: horizonFrom(picked.date),
      p_tariff: me.role === 'director' ? (tariff?.id ?? null) : null,
    })
    if (error) {
      setBusy(false)
      setError(error.message)
      return
    }
    onDone(picked.date)
  }

  // ------------------------------------------------------------------ шаги --

  if (step === 'student') {
    return (
      <Modal
        title="Кого записываем"
        onClose={fixedSlot ? onClose : () => setStep('slot')}
      >
        <PickStudent
          students={dir.students.filter((s) => s.is_active)}
          myId={me.id}
          onPick={(s) => {
            setStudent(s)
            setStep(picked ? 'confirm' : 'slot')
          }}
        />
      </Modal>
    )
  }

  if (step === 'confirm' && student && picked) {
    return (
      <Modal title="Записать на урок" onClose={onClose}>
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-3 dark:bg-slate-800/60">
            <StudentAvatar student={student} size="md" />
            <div className="min-w-0">
              <p className="truncate font-semibold">{student.full_name}</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {student.birth_date ? `${ageFrom(student.birth_date)} лет` : 'возраст не указан'}
              </p>
            </div>
          </div>

          <dl className="space-y-2 text-sm">
            <Row label="Когда">
              {formatDayLong(picked.date)}, {timeRange(picked.start, duration)}
            </Row>
            <Row label="Длительность">{duration} минут</Row>
            {tariff && me.role === 'director' && (
              <Row label="Тариф">
                {tariffTitle(tariff)}
                {rate ? ` · ${money(rate.price, dir.studio.currency)}` : ''}
              </Row>
            )}
          </dl>

          <label className="block space-y-1">
            <span className="text-sm font-medium">Кабинет</span>
            <select
              value={roomId ?? ''}
              onChange={(e) => void chooseRoom(e.target.value || null)}
              className="w-full rounded-xl border-0 bg-white px-3 py-2.5 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700"
            >
              <option value="">Без кабинета</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              Запомним и подставим в следующий раз.
            </span>
          </label>

          {error && <ErrorNote text={error} />}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep('slot')}
              className="flex-1"
            >
              Другое время
            </Button>
            <Button type="button" onClick={() => void save()} disabled={busy} className="flex-[2]">
              {busy ? 'Записываем…' : 'Записать'}
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  // шаг выбора времени
  return (
    <Modal
      title={student ? `Когда: ${student.full_name}` : 'Быстрая запись'}
      onClose={onClose}
    >
      <div className="space-y-3">
        <Segmented<string>
          value={String(duration)}
          onChange={(v) => setDuration(Number(v) as Duration)}
          options={DURATIONS.map((d) => ({ value: String(d), label: `${d} минут` }))}
        />

        <div className="flex items-center justify-between gap-2">
          <IconButton
            label="Предыдущая неделя"
            disabled={weekStart <= startOfWeek(today)}
            onClick={() => setWeekStart(addDays(weekStart, -7))}
          >
            <ChevronLeftIcon className="size-5" />
          </IconButton>
          <span className="text-sm font-semibold">{formatWeekRange(weekStart)}</span>
          <IconButton
            label="Следующая неделя"
            onClick={() => setWeekStart(addDays(weekStart, 7))}
          >
            <ChevronRightIcon className="size-5" />
          </IconButton>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Кабинет: {roomName}. Нажмите свободное время — дальше подтверждение.
        </p>

        {error && <ErrorNote text={error} />}

        {!week ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : (
          <>
            <WeekSlots
              week={week}
              today={today}
              duration={duration}
              onPick={(date, start) => {
                setPicked({ date, start })
                setStep(student ? 'confirm' : 'student')
              }}
            />
            {!hasFree(week) && (
              <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                На этой неделе свободного времени нет — посмотрите следующую.
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  )
}

/** Список учеников с поиском: одно нажатие — выбран, без кнопки «Готово». */
function PickStudent({
  students,
  myId,
  onPick,
}: {
  students: Student[]
  myId: string
  onPick: (s: Student) => void
}) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const found = students
    .filter((s) => !q || s.full_name.toLowerCase().includes(q))
    .sort((a, b) => {
      // свои ученики первыми — у директора-педагога это его дети
      const mine = Number(b.main_teacher_id === myId) - Number(a.main_teacher_id === myId)
      return mine || a.full_name.localeCompare(b.full_name, 'ru')
    })

  return (
    <div className="space-y-3">
      <SearchField value={query} onChange={setQuery} placeholder="Поиск" />
      {found.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Никого не нашли.
        </p>
      ) : (
        <ul className="max-h-[55vh] divide-y divide-slate-100 overflow-y-auto rounded-2xl ring-1 ring-slate-200 dark:divide-slate-800 dark:ring-slate-700">
          {found.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onPick(s)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <StudentAvatar student={s} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{s.full_name}</span>
                  {s.main_teacher_id === myId && (
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      мой ученик
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
