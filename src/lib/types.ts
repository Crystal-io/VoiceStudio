// Общие типы данных, отражающие таблицы в БД (см. supabase/schema.sql).

export type Role = 'teacher' | 'director'

export type Profile = {
  id: string
  studio_id: string
  full_name: string
  role: Role
  color: string | null
  is_active: boolean
  created_at: string
  /** кабинет, который подставляется при быстрой записи (M10.5) */
  default_room_id: string | null
}

export type Invitation = {
  id: string
  studio_id: string
  email: string
  full_name: string
  role: Role
  created_at: string
  /** после этой даты по приглашению не войти — директор может продлить */
  expires_at: string
}

export type Room = {
  id: string
  studio_id: string
  name: string
  is_active: boolean
  created_at: string
}

/** Карточка ученика. full_name база собирает сама из имени и фамилии. */
export type Student = {
  id: string
  studio_id: string
  first_name: string
  last_name: string
  full_name: string
  birth_date: string | null
  main_teacher_id: string | null
  /** ФИО родителя */
  parent_name: string | null
  /** телефон родителя (WhatsApp) */
  parent_phone: string | null
  /** файл в хранилище student-photos */
  photo_path: string | null
  /** в студии с */
  joined_on: string
  notes: string | null
  is_active: boolean
  /** карточка создана */
  created_at: string
}

export type Group = {
  id: string
  studio_id: string
  name: string
  is_active: boolean
  created_at: string
}

export type GroupMember = {
  group_id: string
  student_id: string
}

/** missed — «не состоялось»: отметки есть, но никто не пришёл (ставит база). */
export type SessionStatus = 'scheduled' | 'done' | 'missed' | 'cancelled'

/**
 * Шаблон повторяющегося занятия: «каждый вторник 15:00».
 * Состав: группа (необязательно) и/или отдельные ученики.
 */
export type LessonSeries = {
  id: string
  studio_id: string
  teacher_id: string
  room_id: string | null
  group_id: string | null
  /** тариф серии (пусто — подберётся при отметке) */
  tariff_id: string | null
  /** ученики серии, кроме группы */
  student_ids: string[]
  weekday: number
  start_time: string
  duration_min: number
  start_date: string
  end_date: string | null
  is_active: boolean
  created_at: string
}

/**
 * Конкретное занятие в календаре (разовое или из серии). Состав — нынешние
 * ученики группы + student_ids + все, у кого уже есть отметка.
 */
export type Session = {
  id: string
  studio_id: string
  series_id: string | null
  teacher_id: string
  room_id: string | null
  group_id: string | null
  /** тариф занятия (пусто — подберётся при отметке) */
  tariff_id: string | null
  /** ученики занятия, кроме группы */
  student_ids: string[]
  date: string
  /** исходная дата вхождения серии; отличается от date, если занятие перенесли */
  occurrence_date: string | null
  start_time: string
  duration_min: number
  status: SessionStatus
  note: string | null
  created_at: string
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused'

/**
 * Ребёнок × занятие: посещение (может быть ещё не отмечено) и цена, которую
 * база начислила при «Есть» (без «Есть» — пусто).
 */
export type Attendance = {
  session_id: string
  student_id: string
  status: AttendanceStatus | null
  amount: number | null
  /** сколько из цены уже покрыто деньгами ученика (см. charge_status); не известно — нет поля */
  covered?: number
}

export type PaymentMethod = 'cash' | 'transfer'

/** Оплата ученика: только оставленная сумма; не удаляется — отменяется с причиной. */
export type Payment = {
  id: string
  student_id: string
  amount: number
  method: PaymentMethod
  received_by: string
  received_at: string
  note: string | null
  cancelled_at: string | null
  cancelled_by: string | null
  cancel_reason: string | null
}

/** Начисление за занятие и сколько из него покрыто оплатами (с самого старого). */
export type ChargeStatus = {
  session_id: string
  student_id: string
  date: string
  start_time: string
  teacher_id: string
  amount: number
  covered: number
}

/** Студия: часы работы и рабочие дни (0=Пн … 6=Вс) — от них считается загрузка. */
export type Studio = {
  id: string
  name: string
  open_time: string
  close_time: string
  work_days: number[]
  /** валюта касс — код ISO, «EUR» */
  currency: string
  /** часовой пояс студии — для «до конца дня»; ставит приложение директора */
  timezone: string | null
}

export type TariffKind = 'group' | 'private'

/** Тариф — вид занятия и длительность; цены — в ставках с датой. */
export type Tariff = {
  id: string
  studio_id: string
  kind: TariffKind
  duration_min: number
  /** своё название; пусто — «Группа · 60 мин» */
  name: string | null
  is_active: boolean
  created_at: string
}

/** Ставка тарифа с даты: цена с ребёнка и доля педагога (студии — остаток). */
export type TariffRate = {
  id: string
  tariff_id: string
  valid_from: string
  price: number
  teacher_share: number
}

/** Особые условия педагога по тарифу с даты; пусто — как у всех. */
export type TariffOverride = {
  id: string
  tariff_id: string
  teacher_id: string
  valid_from: string
  price: number | null
  teacher_share: number | null
}

/**
 * Бронь кабинета без урока: репетиция, концерт, настройщик… С auto_release
 * снимается сама, если её не подтвердили в течение 15 минут после начала.
 */
export type RoomBooking = {
  id: string
  studio_id: string
  room_id: string
  date: string
  start_time: string
  duration_min: number
  title: string
  note: string | null
  auto_release: boolean
  confirmed_at: string | null
  created_by: string | null
  created_at: string
}

/** Праздник — только пометка в календаре, занятия в этот день идут как обычно. */
export type Holiday = {
  id: string
  studio_id: string
  date: string
  name: string
}
