import { useState, type ReactNode } from 'react'
import { useInstallState } from '@/lib/install'
import { Card } from '@/components/ui'
import { CheckIcon, MobileIcon, ShareIcon } from '@/components/icons'

/** Шаги установки на экран «Домой» — для iPhone и для Android. */
export function InstallPage() {
  const { ios, safari, installed } = useInstallState()
  const [copied, setCopied] = useState(false)
  const address = typeof window === 'undefined' ? '' : window.location.origin

  async function share() {
    const text = `VoiceStage — расписание студии: ${address}`
    // на телефоне откроется системное «Поделиться» (WhatsApp и прочее),
    // на компьютере такого нет — просто копируем адрес
    if (navigator.share) {
      try {
        await navigator.share({ title: 'VoiceStage', text, url: address })
        return
      } catch {
        return // закрыли окно «Поделиться» — это не ошибка
      }
    }
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Установить на телефон</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Иконка на экране «Домой», запуск без адресной строки — и позже сюда же придут
          напоминания о занятиях.
        </p>
      </div>

      {installed && (
        <Card className="flex items-center gap-3 px-4 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <CheckIcon className="size-5" />
          </span>
          <p className="text-sm font-medium">Уже установлено — вы открыли приложение с экрана «Домой».</p>
        </Card>
      )}

      {!installed && ios && !safari && (
        <Card className="px-4 py-3">
          <p className="text-sm">
            Сейчас страница открыта не в Safari. Скопируйте адрес, откройте его в{' '}
            <span className="font-medium">Safari</span> — и вернитесь на эту страницу.
          </p>
        </Card>
      )}

      <Section title="iPhone и iPad" icon={<MobileIcon className="size-5" />}>
        <Step n={1}>
          Откройте приложение в <span className="font-medium">Safari</span> (в Chrome на iPhone
          кнопка называется иначе и работает не везде).
        </Step>
        <Step n={2}>
          Нажмите <span className="font-medium">«Поделиться»</span> — квадрат со стрелкой вверх{' '}
          <ShareIcon className="inline size-4 align-text-bottom" /> в нижней панели Safari.
        </Step>
        <Step n={3}>
          Пролистайте список вниз и выберите{' '}
          <span className="font-medium">«На экран „Домой“»</span>.
        </Step>
        <Step n={4}>
          Нажмите <span className="font-medium">«Добавить»</span> в правом верхнем углу. Иконка
          VoiceStage появится на экране — дальше открывайте приложение только с неё.
        </Step>
      </Section>

      <Section title="Android" icon={<MobileIcon className="size-5" />}>
        <Step n={1}>Откройте приложение в Chrome.</Step>
        <Step n={2}>
          Меню <span className="font-medium">⋮</span> в правом верхнем углу →{' '}
          <span className="font-medium">«Установить приложение»</span> (или «Добавить на главный
          экран»).
        </Step>
      </Section>

      <Card className="space-y-3 px-4 py-4">
        <div>
          <p className="font-medium">Отправить ссылку</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Чтобы педагог поставил приложение себе — пришлите ему адрес.
          </p>
        </div>
        <p className="break-all rounded-xl bg-slate-100 px-3 py-2 font-mono text-sm dark:bg-slate-800">
          {address}
        </p>
        <button
          type="button"
          onClick={share}
          className="w-full rounded-xl bg-brand-600 px-4 py-2.5 font-medium text-white transition hover:bg-brand-700"
        >
          {copied ? 'Адрес скопирован' : 'Поделиться'}
        </button>
      </Card>
    </div>
  )
}

function Section({
  title,
  icon,
  children,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {icon}
        {title}
      </h3>
      <Card className="divide-y divide-slate-100 dark:divide-slate-800">{children}</Card>
    </section>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
        {n}
      </span>
      <p className="text-sm leading-relaxed">{children}</p>
    </div>
  )
}
