// Свободное время для быстрой записи: неделя «понедельник — воскресенье»,
// строки — получасовые отметки внутри рабочих часов студии. Считается на
// клиенте из уже загруженных занятий и броней — их за неделю немного.

import type { Directory } from '@/lib/directory'
import type { RoomBooking, Session } from '@/lib/types'
import { toMinutes, weekDays } from '@/lib/dates'
import { isLiveBooking } from '@/lib/bookings'
import { merge, workRange, isWorkDay, type Interval } from '@/lib/rooms'

/** Шаг сетки: получас. */
export const STEP = 30

/** Почему в этот день записывать некуда. */
export type DayClosed = 'holiday' | 'dayOff' | 'past'

export type Slot = {
  /** «ЧЧ:ММ» */
  start: string
  /** минуты от полуночи — для отрисовки и сравнений */
  min: number
  free: boolean
  /** почему занято: своим занятием, кабинетом или временем, которое прошло */
  busy: 'lesson' | 'room' | 'past' | null
}

export type DaySlots = {
  date: string
  /** null — день рабочий */
  closed: DayClosed | null
  /** название праздника, если closed === 'holiday' */
  holiday?: string
  slots: Slot[]
}

export type Week = {
  /** общая шкала времени для всех дней недели, минуты от полуночи */
  times: number[]
  days: DaySlots[]
}

/** «ЧЧ:ММ» из минут от полуночи. */
function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** Пересекается ли [from, from+len) с любым из отрезков. */
function overlaps(list: Interval[], from: number, len: number): boolean {
  const to = from + len
  return list.some(([s, e]) => s < to && from < e)
}

/**
 * Занятость педагога в этот день — его занятия в любом кабинете: одновременно
 * в двух местах он не окажется.
 */
function teacherBusy(teacherId: string, date: string, sessions: Session[]): Interval[] {
  const list: Interval[] = []
  for (const s of sessions) {
    if (s.teacher_id !== teacherId || s.date !== date || s.status === 'cancelled') continue
    const start = toMinutes(s.start_time)
    list.push([start, start + s.duration_min])
  }
  return merge(list)
}

/**
 * Занятость кабинета: любые занятия в нём (включая чужие) и живые брони.
 * roomId === null — «без кабинета», тогда мешают только занятия педагога.
 */
function roomBusy(
  roomId: string | null,
  date: string,
  sessions: Session[],
  bookings: RoomBooking[],
): Interval[] {
  if (roomId === null) return []
  const list: Interval[] = []
  for (const s of sessions) {
    if (s.room_id !== roomId || s.date !== date || s.status === 'cancelled') continue
    const start = toMinutes(s.start_time)
    list.push([start, start + s.duration_min])
  }
  for (const b of bookings) {
    if (b.room_id !== roomId || b.date !== date || !isLiveBooking(b)) continue
    const start = toMinutes(b.start_time)
    list.push([start, start + b.duration_min])
  }
  return merge(list)
}

/**
 * Сетка свободного времени на неделю.
 *
 * Слот свободен, когда занятие целиком (duration минут) укладывается в
 * рабочие часы, не задевает другие занятия педагога, не занимает кабинет и
 * не находится в прошлом. Праздники и нерабочие дни закрыты целиком —
 * так же, как их показывает расписание.
 */
export function weekSlots({
  weekStart,
  teacherId,
  roomId,
  duration,
  sessions,
  bookings,
  dir,
  today,
  nowMin,
}: {
  weekStart: string
  teacherId: string
  roomId: string | null
  duration: number
  sessions: Session[]
  bookings: RoomBooking[]
  dir: Directory
  /** «ГГГГ-ММ-ДД» сегодня */
  today: string
  /** минут от полуночи сейчас — чтобы не предлагать прошедшее время */
  nowMin: number
}): Week {
  const [open, close] = workRange(dir.studio)
  // последний слот должен успеть закончиться до закрытия студии
  const last = close - duration
  const times: number[] = []
  for (let t = open; t <= last; t += STEP) times.push(t)

  const days = weekDays(weekStart).map((date): DaySlots => {
    const holiday = dir.holidays.get(date)
    if (holiday) return { date, closed: 'holiday', holiday, slots: [] }
    if (!isWorkDay(dir.studio, date)) return { date, closed: 'dayOff', slots: [] }
    if (date < today) return { date, closed: 'past', slots: [] }

    const mine = teacherBusy(teacherId, date, sessions)
    const room = roomBusy(roomId, date, sessions, bookings)
    const floor = date === today ? nowMin : -1

    const slots = times.map((min): Slot => {
      if (min < floor) return { start: hhmm(min), min, free: false, busy: 'past' }
      if (overlaps(mine, min, duration)) return { start: hhmm(min), min, free: false, busy: 'lesson' }
      if (overlaps(room, min, duration)) return { start: hhmm(min), min, free: false, busy: 'room' }
      return { start: hhmm(min), min, free: true, busy: null }
    })
    return { date, closed: null, slots }
  })

  return { times, days }
}

/** Есть ли на неделе хоть одно свободное место. */
export function hasFree(week: Week): boolean {
  return week.days.some((d) => d.slots.some((s) => s.free))
}
