import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth'
import { useProfile } from '@/lib/profile'
import { BuildingIcon, CalendarIcon, HomeIcon, MusicIcon, WalletIcon } from '@/components/icons'
import { Suspense, type ComponentType, type SVGProps } from 'react'
import { Spinner } from '@/components/ui'
import { MicMark } from '@/components/logo'
import { InstallHint } from '@/components/InstallHint'

type NavItem = {
  to: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
}

const directorNav: NavItem[] = [
  { to: '/', label: 'Главная', icon: HomeIcon },
  { to: '/schedule', label: 'Расписание', icon: CalendarIcon },
  // ученики, группы, педагоги и кабинеты — табы «Студии»
  { to: '/studio', label: 'Студия', icon: BuildingIcon },
  { to: '/cash', label: 'Касса', icon: WalletIcon },
]

const teacherNav: NavItem[] = [
  { to: '/', label: 'Главная', icon: HomeIcon },
  { to: '/schedule', label: 'Расписание', icon: CalendarIcon },
  { to: '/students', label: 'Ученики', icon: MusicIcon },
  // своя касса: принятые деньги и оплата своих занятий
  { to: '/cash', label: 'Касса', icon: WalletIcon },
]

export function AppShell() {
  const { user, signOut } = useAuth()
  const { profile } = useProfile()
  const { pathname } = useLocation()
  // отчёты открываются с главной — пока они открыты, подсвечиваем «Главную»
  const inReports = pathname.startsWith('/reports')

  const nav = profile?.role === 'director' ? directorNav : teacherNav
  const roleLabel = profile?.role === 'director' ? 'Директор' : 'Педагог'

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col">
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-ink shadow-lg shadow-ink/20 dark:bg-slate-900 dark:ring-1 dark:ring-slate-800">
            <MicMark className="size-6 text-gold" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold leading-tight tracking-tight">
              Voice<span className="font-light">Stage</span>
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {profile?.full_name ?? user?.email} · {roleLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="shrink-0 rounded-lg px-3 py-1.5 text-sm text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-100 dark:ring-slate-700 dark:hover:bg-slate-800"
        >
          Выйти
        </button>
      </header>

      <main className="flex-1 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-2">
        <Suspense
          fallback={
            <div className="flex justify-center py-16">
              <Spinner />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <InstallHint />

      {nav.length > 1 && (
        <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex pb-[env(safe-area-inset-bottom)]">
            {nav.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium transition ${
                    isActive || (to === '/' && inReports)
                      ? 'text-brand-600 dark:text-brand-400'
                      : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                  }`
                }
              >
                <Icon className="size-6" />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}
