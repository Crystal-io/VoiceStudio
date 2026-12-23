/**
 * Мок базы VoiceStage для проверки интерфейса без настоящего входа.
 *
 * Инструмент разработки, а не часть приложения: ни один файл из src его не
 * импортирует, в сборку он не попадает (лежит вне public/). Подменяет
 * window.fetch для хоста Supabase и отвечает вместо PostgREST, GoTrue и
 * Storage.
 *
 * Применение в консоли страницы с запущенным dev-сервером:
 *   const m = await import('/tools/vs-mock.js')
 *   await m.install()                 // войти директором
 *   await m.install(m.IDS.teacher)    // войти педагогом
 *   m.uninstall()                     // снять мок и убрать ключи sb-*
 *
 * Важно про перезагрузку: подмена сети живёт только до неё, а поддельный
 * токен остаётся в localStorage — после F5 приложение пойдёт на настоящий
 * сервер и застрянет на «Доступ ещё не открыт». Порядок такой: снять ключи
 * sb-*, перезагрузить, потом install() (он тоже чистит их перед входом).
 */

const HOST = /supabase\.co/
const STUDIO = 's0000000-0000-4000-8000-000000000001'

export const IDS = {
  studio: STUDIO,
  director: 'd0000000-0000-4000-8000-000000000001',
  teacher: 'd0000000-0000-4000-8000-000000000002',
  room1: 'r0000000-0000-4000-8000-000000000001',
  room2: 'r0000000-0000-4000-8000-000000000002',
}

// ---------------------------------------------------------------- даты ----

const DAY = 86400000
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const today = () => iso(new Date())
const shift = (days) => iso(new Date(Date.now() + days * DAY))
/** 0 — понедельник, как в приложении. */
const weekdayOf = (s) => (new Date(s + 'T00:00:00').getDay() + 6) % 7
const hhmmss = (t) => (t.length === 5 ? t + ':00' : t)
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

let seq = 0
const uid = (p) => `${p}${String(++seq).padStart(8, '0')}-0000-4000-8000-${String(seq).padStart(12, '0')}`

// ----------------------------------------------------------- засев базы ----

export function seed() {
  seq = 0
  const db = {
    studios: [
      {
        id: STUDIO,
        name: 'VoiceStage Studio',
        created_at: '2026-01-01T00:00:00Z',
        open_time: '10:00:00',
        close_time: '21:00:00',
        work_days: [0, 1, 2, 3, 4, 5],
        currency: 'EUR',
        timezone: 'Europe/Riga',
      },
    ],
    profiles: [
      {
        id: IDS.director,
        studio_id: STUDIO,
        full_name: 'Светлана Орлова',
        role: 'director',
        color: '#4f46e5',
        is_active: true,
        created_at: '2026-01-01T00:00:00Z',
        default_room_id: IDS.room1,
      },
      {
        id: IDS.teacher,
        studio_id: STUDIO,
        full_name: 'Анна Соколова',
        role: 'teacher',
        color: '#0ea5e9',
        is_active: true,
        created_at: '2026-01-02T00:00:00Z',
        default_room_id: null,
      },
    ],
    invitations: [],
    rooms: [
      { id: IDS.room1, studio_id: STUDIO, name: 'Кабинет 1', is_active: true, created_at: '2026-01-01T00:00:00Z' },
      { id: IDS.room2, studio_id: STUDIO, name: 'Кабинет 2', is_active: true, created_at: '2026-01-01T00:00:00Z' },
    ],
    students: [],
    groups: [],
    group_members: [],
    lesson_series: [],
    series_students: [],
    sessions: [],
    session_students: [],
    attendance: [],
    holidays: [{ id: uid('h'), studio_id: STUDIO, date: shift(2), name: 'Рождество', created_at: '2026-01-01T00:00:00Z' }],
    room_bookings: [],
    tariffs: [],
    tariff_rates: [],
    tariff_overrides: [],
    payments: [],
    teacher_accruals: [],
    __photos: {},
  }

  const names = [
    ['Алиса', 'Петрова', IDS.director],
    ['Борис', 'Иванов', IDS.teacher],
    ['Нина', 'Орлова', IDS.teacher],
    ['Пётр', 'Смирнов', IDS.director],
    ['Мария', 'Кузнецова', IDS.director],
    ['Егор', 'Попов', IDS.teacher],
  ]
  for (const [first, last, teacher] of names) {
    db.students.push({
      id: uid('c'),
      studio_id: STUDIO,
      first_name: first,
      last_name: last,
      full_name: `${first} ${last}`,
      birth_date: `20${12 + (seq % 6)}-0${1 + (seq % 9)}-1${seq % 9}`,
      notes: null,
      is_active: true,
      created_at: '2026-02-01T00:00:00Z',
      parent_name: `Родитель ${last}`,
      main_teacher_id: teacher,
      parent_phone: '+371 20000000',
      photo_path: null,
      joined_on: '2026-02-01',
    })
  }

  const group = { id: uid('g'), studio_id: STUDIO, name: 'Ансамбль', is_active: true, created_at: '2026-02-01T00:00:00Z' }
  db.groups.push(group)
  for (const s of db.students.slice(0, 3)) {
    db.group_members.push({ group_id: group.id, student_id: s.id, studio_id: STUDIO })
  }

  // тарифы: частное 30 / 60 и группа 60, со ставкой с начала года
  for (const [kind, dur, price, share] of [
    ['private', 30, 15, 9],
    ['private', 60, 25, 15],
    ['group', 60, 12, 7],
  ]) {
    const t = { id: uid('t'), studio_id: STUDIO, kind, duration_min: dur, name: null, is_active: true, created_at: '2026-01-01T00:00:00Z' }
    db.tariffs.push(t)
    db.tariff_rates.push({
      id: uid('a'), studio_id: STUDIO, tariff_id: t.id, valid_from: '2026-01-01',
      price, teacher_share: share, created_by: IDS.director, created_at: '2026-01-01T00:00:00Z',
    })
  }

  // немного занятий вокруг сегодня, чтобы в сетке было что показать
  const plan = [
    [-3, '11:00', 60, IDS.room1, IDS.director, 0],
    [-1, '15:00', 45, IDS.room1, IDS.teacher, 1],
    [0, '12:00', 60, IDS.room2, IDS.teacher, 2],
    [0, '18:00', 60, IDS.room1, IDS.director, 3],
    [1, '16:00', 60, IDS.room1, IDS.director, 4],
    [4, '17:00', 30, IDS.room2, IDS.director, 5],
  ]
  for (const [days, start, dur, room, teacher, si] of plan) {
    const date = shift(days)
    const tariff = db.tariffs.find((t) => t.kind === 'private' && t.duration_min === dur) ?? db.tariffs[1]
    const s = {
      id: uid('e'), studio_id: STUDIO, series_id: null, teacher_id: teacher, room_id: room,
      group_id: null, date, start_time: hhmmss(start), duration_min: dur, status: 'planned',
      note: null, created_at: '2026-12-01T00:00:00Z', occurrence_date: null, tariff_id: tariff.id,
    }
    db.sessions.push(s)
    db.session_students.push({ session_id: s.id, student_id: db.students[si].id, studio_id: STUDIO })
    // прошедшие — уже отмечены, чтобы были деньги и начисления
    if (days < 0) markCame(db, s, db.students[si].id, teacher)
  }

  db.payments.push({
    id: uid('p'), studio_id: STUDIO, student_id: db.students[0].id, amount: 50, method: 'cash',
    received_by: IDS.director, received_at: new Date().toISOString(), note: null,
    cancelled_at: null, cancelled_by: null, cancel_reason: null, created_at: new Date().toISOString(),
  })

  return db
}

/** Отметка «пришёл»: цена ребёнку и доля педагогу — как делают триггеры базы. */
function markCame(db, session, studentId, teacherId) {
  const rate = rateOn(db, session.tariff_id, teacherId, session.date)
  db.attendance.push({
    session_id: session.id, student_id: studentId, studio_id: STUDIO, status: 'came',
    amount: rate ? rate.price : null, marked_by: teacherId, marked_at: new Date().toISOString(),
    tariff_id: session.tariff_id,
  })
  if (rate) {
    db.teacher_accruals.push({
      session_id: session.id, student_id: studentId, studio_id: STUDIO, teacher_id: teacherId,
      tariff_id: session.tariff_id, amount: rate.share, special: false, created_at: new Date().toISOString(),
    })
  }
}

function rateOn(db, tariffId, teacherId, date) {
  if (!tariffId) return null
  const base = db.tariff_rates
    .filter((r) => r.tariff_id === tariffId && r.valid_from <= date)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]
  if (!base) return null
  const ov = db.tariff_overrides
    .filter((o) => o.tariff_id === tariffId && o.teacher_id === teacherId && o.valid_from <= date)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from))[0]
  const price = ov?.price ?? base.price
  return { price, share: Math.min(ov?.teacher_share ?? base.teacher_share, price) }
}

// ------------------------------------------------------- движок запросов ----

/** Представления считаются на лету из таблиц. */
function viewRows(db, name) {
  if (name === 'student_balances') {
    return db.students.map((s) => {
      const paid = db.payments.filter((p) => p.student_id === s.id && !p.cancelled_at)
        .reduce((n, p) => n + Number(p.amount), 0)
      const charged = db.attendance.filter((a) => a.student_id === s.id && a.amount != null)
        .reduce((n, a) => n + Number(a.amount), 0)
      return { student_id: s.id, studio_id: STUDIO, paid, charged, balance: paid - charged }
    })
  }
  if (name === 'charge_status') {
    const out = []
    for (const a of db.attendance) {
      if (a.amount == null) continue
      const se = db.sessions.find((x) => x.id === a.session_id)
      if (!se || se.status === 'cancelled') continue
      out.push({
        session_id: a.session_id, student_id: a.student_id, studio_id: STUDIO, date: se.date,
        start_time: se.start_time, teacher_id: se.teacher_id, amount: Number(a.amount),
        covered: Number(a.amount),
      })
    }
    return out
  }
  return null
}

function rowsOf(db, table) {
  return viewRows(db, table) ?? db[table] ?? []
}

const CMP = {
  eq: (a, b) => String(a) === b,
  neq: (a, b) => String(a) !== b,
  gte: (a, b) => String(a) >= b,
  lte: (a, b) => String(a) <= b,
  gt: (a, b) => String(a) > b,
  lt: (a, b) => String(a) < b,
}

/** `is.null`, `eq.<v>`, `in.(a,b)`, `gte.<v>` … */
function test(value, expr) {
  const dot = expr.indexOf('.')
  const op = expr.slice(0, dot)
  const arg = expr.slice(dot + 1)
  if (op === 'is') return arg === 'null' ? value == null : arg === 'true' ? value === true : value === false
  if (op === 'in') {
    const list = arg.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, ''))
    return list.includes(String(value))
  }
  if (op === 'like' || op === 'ilike') {
    const re = new RegExp('^' + arg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i')
    return re.test(String(value ?? ''))
  }
  return (CMP[op] ?? CMP.eq)(value, arg)
}

function applyQuery(rows, params) {
  let out = rows
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue
    if (key === 'or') {
      // or=(a.is.null,a.gte.2026-01-01)
      const parts = raw.replace(/^\(|\)$/g, '').split(',')
      // части идут парами «поле.оператор.значение»
      const conds = []
      for (const p of parts) {
        const i = p.indexOf('.')
        conds.push([p.slice(0, i), p.slice(i + 1)])
      }
      out = out.filter((r) => conds.some(([f, e]) => test(r[f], e)))
      continue
    }
    out = out.filter((r) => test(r[key], raw))
  }
  const order = params.filter(([k]) => k === 'order').map(([, v]) => v).join(',')
  if (order) {
    const keys = order.split(',').filter(Boolean).map((part) => {
      const [field, ...rest] = part.split('.')
      return { field, desc: rest.includes('desc'), nullsFirst: rest.includes('nullsfirst') }
    })
    out = [...out].sort((a, b) => {
      for (const k of keys) {
        const x = a[k.field], y = b[k.field]
        if (x == null && y == null) continue
        if (x == null) return k.nullsFirst ? -1 : 1
        if (y == null) return k.nullsFirst ? 1 : -1
        if (x === y) continue
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru')
        return k.desc ? -cmp : cmp
      }
      return 0
    })
  }
  const limit = params.find(([k]) => k === 'limit')?.[1]
  const offset = params.find(([k]) => k === 'offset')?.[1]
  if (offset) out = out.slice(Number(offset))
  if (limit) out = out.slice(0, Number(limit))
  return out
}

/** Оставить только запрошенные колонки; вложенные выборки отдаём как есть. */
function project(rows, select, db) {
  if (!select || select === '*') return rows
  const fields = splitSelect(select)
  return rows.map((r) => {
    const o = {}
    for (const f of fields) {
      if (f.nested) {
        const kids = (db[f.table] ?? []).filter((k) => k[f.fk] === r.id)
        o[f.table] = project(kids, f.inner, db)
      } else {
        o[f.name] = r[f.name]
      }
    }
    return o
  })
}

/** Разбор `a, b, tbl(x, y)` с учётом скобок. */
function splitSelect(select) {
  const out = []
  let depth = 0, buf = ''
  for (const ch of select) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(buf); buf = '' } else buf += ch
  }
  if (buf.trim()) out.push(buf)
  return out.map((raw) => {
    const s = raw.trim()
    const m = /^([a-z_]+)\((.*)\)$/s.exec(s)
    if (!m) return { name: s }
    // вложенные ученики занятия/серии: session_students(student_id) и т. п.
    const table = m[1]
    const fk = table === 'session_students' ? 'session_id' : table === 'series_students' ? 'series_id' : 'id'
    return { nested: true, table, inner: m[2], fk }
  })
}

// ----------------------------------------------------------------- RPC ----

function rpc(db, name, body, userId) {
  const me = db.profiles.find((p) => p.id === userId)
  switch (name) {
    case 'ensure_sessions':
    case 'claim_invitation':
      return null

    case 'create_lesson': {
      const dates = body.p_weekdays
        ? datesFor(body.p_date, body.p_end, body.p_weekdays, body.p_until)
        : [body.p_date]
      let series = null
      if (body.p_weekdays) {
        series = {
          id: uid('s'), studio_id: STUDIO, teacher_id: body.p_teacher, room_id: body.p_room,
          group_id: body.p_group, weekday: body.p_weekdays[0], start_time: hhmmss(body.p_start),
          duration_min: body.p_duration, start_date: body.p_date, end_date: body.p_end,
          is_active: true, created_at: new Date().toISOString(), tariff_id: body.p_tariff,
        }
        db.lesson_series.push(series)
        for (const st of body.p_students ?? []) {
          db.series_students.push({ series_id: series.id, student_id: st, studio_id: STUDIO })
        }
      }
      for (const date of dates) {
        const s = {
          id: uid('e'), studio_id: STUDIO, series_id: series?.id ?? null, teacher_id: body.p_teacher,
          room_id: body.p_room, group_id: body.p_group, date, start_time: hhmmss(body.p_start),
          duration_min: body.p_duration, status: 'planned', note: null,
          created_at: new Date().toISOString(), occurrence_date: series ? date : null,
          tariff_id: body.p_tariff ?? pickTariff(db, !!body.p_group, body.p_duration),
        }
        db.sessions.push(s)
        for (const st of body.p_students ?? []) {
          db.session_students.push({ session_id: s.id, student_id: st, studio_id: STUDIO })
        }
      }
      return null
    }

    case 'schedule_conflicts': {
      const out = []
      for (const date of body.p_dates ?? []) {
        const from = minutes(body.p_start), to = from + body.p_duration
        for (const s of db.sessions) {
          if (s.date !== date || s.status === 'cancelled') continue
          if (body.p_skip_series && s.series_id === body.p_skip_series) continue
          const a = minutes(s.start_time), b = a + s.duration_min
          const sameTeacher = s.teacher_id === body.p_teacher
          const sameRoom = body.p_room && s.room_id === body.p_room
          if ((sameTeacher || sameRoom) && a < to && from < b) {
            out.push({ date, start_time: s.start_time, duration_min: s.duration_min, kind: sameTeacher ? 'teacher' : 'room' })
          }
        }
      }
      return out
    }

    case 'set_session_roster': {
      db.session_students = db.session_students.filter((x) => x.session_id !== body.p_session)
      for (const st of body.p_students ?? []) {
        db.session_students.push({ session_id: body.p_session, student_id: st, studio_id: STUDIO })
      }
      const s = db.sessions.find((x) => x.id === body.p_session)
      if (s) s.group_id = body.p_group ?? null
      return null
    }

    case 'set_series_roster': {
      db.series_students = db.series_students.filter((x) => x.series_id !== body.p_series)
      for (const st of body.p_students ?? []) {
        db.series_students.push({ series_id: body.p_series, student_id: st, studio_id: STUDIO })
      }
      return null
    }

    case 'stop_series': {
      const s = db.lesson_series.find((x) => x.id === body.p_series)
      if (s) { s.is_active = false; s.end_date = body.p_from }
      db.sessions = db.sessions.filter((x) => x.series_id !== body.p_series || x.date < body.p_from)
      return null
    }

    case 'update_series': {
      const s = db.lesson_series.find((x) => x.id === body.p_series)
      if (s) Object.assign(s, {
        teacher_id: body.p_teacher ?? s.teacher_id, room_id: body.p_room ?? s.room_id,
        start_time: hhmmss(body.p_start ?? s.start_time), duration_min: body.p_duration ?? s.duration_min,
      })
      for (const x of db.sessions) {
        if (x.series_id === body.p_series && x.date >= (body.p_from ?? today())) {
          x.teacher_id = s.teacher_id; x.room_id = s.room_id
          x.start_time = s.start_time; x.duration_min = s.duration_min
        }
      }
      return null
    }

    case 'cancel_payment': {
      const p = db.payments.find((x) => x.id === body.p_payment)
      if (p) {
        p.cancelled_at = new Date().toISOString()
        p.cancelled_by = userId
        p.cancel_reason = body.p_reason ?? null
      }
      return null
    }

    case 'confirm_booking': {
      const b = db.room_bookings.find((x) => x.id === body.p_booking)
      if (b) b.confirmed_at = new Date().toISOString()
      return null
    }

    case 'disable_member': {
      const p = db.profiles.find((x) => x.id === body.p_member)
      if (p) p.is_active = false
      return null
    }

    default:
      console.warn('[мок] неизвестный RPC:', name, body, 'от', me?.full_name)
      return null
  }
}

function pickTariff(db, isGroup, duration) {
  const kind = isGroup ? 'group' : 'private'
  const fit = db.tariffs.filter((t) => t.is_active && t.kind === kind)
    .sort((a, b) => Math.abs(a.duration_min - duration) - Math.abs(b.duration_min - duration))
  return fit[0]?.id ?? null
}

function datesFor(from, end, weekdays, until) {
  const stop = end && end < until ? end : until
  const out = []
  for (let d = from; d <= stop; d = iso(new Date(new Date(d + 'T00:00:00').getTime() + DAY))) {
    if (weekdays.includes(weekdayOf(d))) out.push(d)
  }
  return out
}

// ------------------------------------------------------------- установка ----

function fakeJwt(sub) {
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', exp: 4102444800 })}.c2ln`
}

function userOf(db, id) {
  const p = db.profiles.find((x) => x.id === id)
  return {
    id, aud: 'authenticated', role: 'authenticated',
    email: `${p?.role ?? 'user'}@voicestage.test`,
    user_metadata: { full_name: p?.full_name ?? 'Гость' },
    app_metadata: { provider: 'google' },
    created_at: '2026-01-01T00:00:00Z',
  }
}

/**
 * Поставить мок и войти. userId — кто входит (по умолчанию директор);
 * fresh — засеять базу заново (иначе берётся сохранённая в sessionStorage).
 */
export async function install(userId = IDS.director, fresh = true) {
  for (const k of Object.keys(localStorage)) if (k.startsWith('sb-')) localStorage.removeItem(k)

  const db = fresh || !sessionStorage.__mockDb ? seed() : JSON.parse(sessionStorage.__mockDb)
  if (fresh) sessionStorage.__mockDb = JSON.stringify(db)
  window.__db = db
  window.__mockLog = []

  const real = window.__realFetch ?? window.fetch.bind(window)
  window.__realFetch = real

  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    if (!HOST.test(url)) return real(input, init)

    const u = new URL(url)
    const method = (init.method ?? 'GET').toUpperCase()
    const headers = new Headers(init.headers ?? {})
    const token = (headers.get('Authorization') ?? '').replace('Bearer ', '')
    let who = userId
    try {
      who = JSON.parse(atob(token.split('.')[1])).sub ?? userId
    } catch { /* анонимный ключ — оставляем текущего */ }

    const body = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : null
    window.__mockLog.push({ method, path: u.pathname + u.search, body })

    const reply = (data, extra = {}) =>
      new Response(data === undefined ? null : JSON.stringify(data), {
        status: extra.status ?? 200,
        headers: { 'Content-Type': 'application/json', ...(extra.headers ?? {}) },
      })

    // --- GoTrue -----------------------------------------------------------
    if (u.pathname.startsWith('/auth/v1/user')) return reply(userOf(db, who))
    if (u.pathname.startsWith('/auth/v1/logout')) return reply({})
    if (u.pathname.startsWith('/auth/v1/token')) {
      return reply({
        access_token: fakeJwt(who), refresh_token: 'mock', token_type: 'bearer',
        expires_in: 3600, expires_at: 4102444800, user: userOf(db, who),
      })
    }

    // --- Storage (фото) ---------------------------------------------------
    if (u.pathname.startsWith('/storage/v1')) {
      if (u.pathname.includes('sign')) {
        const paths = body?.paths ?? []
        return reply(paths.map((p) => ({ path: p, signedURL: db.__photos[p] ?? '' })))
      }
      return reply({})
    }

    // --- PostgREST --------------------------------------------------------
    const m = /^\/rest\/v1\/(?:rpc\/)?([a-z_]+)$/.exec(u.pathname)
    if (!m) return reply([])
    const name = m[1]

    if (u.pathname.includes('/rpc/')) {
      const res = rpc(db, name, body ?? {}, who)
      sessionStorage.__mockDb = JSON.stringify(db)
      return reply(res)
    }

    const params = [...u.searchParams.entries()]
    const select = u.searchParams.get('select')
    const wantsOne = (headers.get('Accept') ?? '').includes('vnd.pgrst.object')
    const prefer = headers.get('Prefer') ?? ''

    if (method === 'GET' || method === 'HEAD') {
      const rows = applyQuery(rowsOf(db, name), params)
      if (method === 'HEAD' || prefer.includes('count=')) {
        const headersOut = { 'Content-Range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` }
        if (method === 'HEAD') return new Response(null, { status: 200, headers: headersOut })
        return reply(project(rows, select, db), { headers: headersOut })
      }
      const out = project(rows, select, db)
      return reply(wantsOne ? (out[0] ?? null) : out)
    }

    if (method === 'POST') {
      const list = Array.isArray(body) ? body : [body]
      const made = list.map((row) => {
        const full = { id: uid('n'), studio_id: STUDIO, created_at: new Date().toISOString(), ...row }
        if (name === 'students') {
          full.full_name = `${full.first_name ?? ''} ${full.last_name ?? ''}`.trim()
          full.is_active = full.is_active ?? true
        }
        if (['rooms', 'groups'].includes(name)) full.is_active = full.is_active ?? true
        db[name] = db[name] ?? []
        db[name].push(full)
        if (name === 'attendance') applyAttendance(db, full)
        return full
      })
      sessionStorage.__mockDb = JSON.stringify(db)
      const out = project(made, select, db)
      return reply(wantsOne ? (out[0] ?? null) : out, { status: 201 })
    }

    if (method === 'PATCH') {
      const hit = applyQuery(db[name] ?? [], params)
      for (const row of hit) {
        Object.assign(row, body)
        if (name === 'students') row.full_name = `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()
        if (name === 'attendance') applyAttendance(db, row)
      }
      sessionStorage.__mockDb = JSON.stringify(db)
      const out = project(hit, select, db)
      return reply(wantsOne ? (out[0] ?? null) : out)
    }

    if (method === 'DELETE') {
      const hit = applyQuery(db[name] ?? [], params)
      db[name] = (db[name] ?? []).filter((r) => !hit.includes(r))
      if (name === 'attendance') for (const r of hit) dropAccrual(db, r)
      sessionStorage.__mockDb = JSON.stringify(db)
      return reply([])
    }

    return reply([])
  }

  // входим: приложение слушает onAuthStateChange
  const { supabase } = await import('/src/lib/supabase.ts')
  await supabase.auth.setSession({ access_token: fakeJwt(userId), refresh_token: 'mock' })
  return db
}

/** Цена и доля при «Есть», снятие — при «Нет» (повторяет триггеры базы). */
function applyAttendance(db, row) {
  const se = db.sessions.find((x) => x.id === row.session_id)
  if (!se) return
  dropAccrual(db, row)
  if (row.status !== 'came') {
    row.amount = null
    return
  }
  const rate = rateOn(db, se.tariff_id, se.teacher_id, se.date)
  row.amount = rate ? rate.price : null
  row.tariff_id = se.tariff_id
  if (rate) {
    db.teacher_accruals.push({
      session_id: se.id, student_id: row.student_id, studio_id: STUDIO, teacher_id: se.teacher_id,
      tariff_id: se.tariff_id, amount: rate.share, special: false, created_at: new Date().toISOString(),
    })
  }
}

function dropAccrual(db, row) {
  db.teacher_accruals = db.teacher_accruals.filter(
    (a) => !(a.session_id === row.session_id && a.student_id === row.student_id),
  )
}

/** Снять мок и вернуть настоящую сеть. */
export function uninstall() {
  if (window.__realFetch) window.fetch = window.__realFetch
  for (const k of Object.keys(localStorage)) if (k.startsWith('sb-')) localStorage.removeItem(k)
  delete sessionStorage.__mockDb
}
