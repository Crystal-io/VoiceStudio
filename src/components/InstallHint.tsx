import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dismissHint, hintDismissed, useInstallState } from '@/lib/install'
import { CloseIcon, ShareIcon } from '@/components/icons'

/**
 * Полоска над нижним меню: «добавьте на экран „Домой“». Показывается только
 * на iPhone, только пока приложение не установлено и только до первого
 * «Позже» — навязываться нельзя, человек работает, а не ставит приложения.
 */
export function InstallHint() {
  const { ios, safari, installed } = useInstallState()
  const [hidden, setHidden] = useState(hintDismissed)

  if (!ios || installed || hidden) return null

  function later() {
    dismissHint()
    setHidden(true)
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md px-3 pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
      {/* контур обязателен: в тёмной теме фон полоски близок к фону карточек */}
      <div className="flex items-start gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl ring-1 ring-black/10 dark:bg-slate-800 dark:ring-white/15">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
          <ShareIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 text-sm leading-snug">
          {safari ? (
            <p>
              Поставьте VoiceStage на экран «Домой»: кнопка «Поделиться» внизу → «На экран „Домой“».
            </p>
          ) : (
            <p>Чтобы поставить VoiceStage на экран «Домой», откройте эту страницу в Safari.</p>
          )}
          <div className="mt-2 flex items-center gap-4">
            <Link to="/install" className="font-medium text-brand-300 hover:underline">
              Как это сделать
            </Link>
            <button type="button" onClick={later} className="text-white/60 hover:text-white/90">
              Позже
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={later}
          aria-label="Скрыть подсказку"
          className="-mr-1 -mt-1 shrink-0 rounded-lg p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          <CloseIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}
