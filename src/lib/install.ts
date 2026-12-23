import { useEffect, useState } from 'react'

/**
 * Установка на экран «Домой». На iPhone приложение нельзя поставить из кода:
 * владелец сам нажимает «Поделиться» → «На экран „Домой“». Наше дело —
 * вовремя подсказать и не мешать тем, кто уже поставил.
 */

const DISMISSED_KEY = 'vs-install-hint'

/** Запущены с экрана «Домой», а не во вкладке браузера. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  // display-mode — стандарт; navigator.standalone — старый способ Apple,
  // на части версий iOS только он и отвечает правдой
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** iPhone или iPad (iPad с iPadOS 13 представляется Маком с сенсорным экраном). */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return true
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1
}

/**
 * Safari, а не Chrome / Firefox / Edge внутри iOS. Все они на одном движке,
 * но «На экран „Домой“» лежит у каждого в своём месте, поэтому подсказка
 * для не-Safari другая: «откройте эту страницу в Safari».
 */
export function isIOSSafari(): boolean {
  if (!isIOS()) return false
  return !/CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser|DuckDuckGo/.test(navigator.userAgent)
}

export function hintDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === 'off'
  } catch {
    // приватный режим может запретить хранилище — тогда просто покажем снова
    return false
  }
}

export function dismissHint() {
  try {
    localStorage.setItem(DISMISSED_KEY, 'off')
  } catch {
    /* не страшно */
  }
}

export type InstallState = {
  /** iPhone или iPad */
  ios: boolean
  /** открыто в Safari (а не в Chrome и подобных на iOS) */
  safari: boolean
  /** уже стоит на экране «Домой» */
  installed: boolean
}

/**
 * Состояние установки. Пересчитывается при возвращении в приложение:
 * поставили на экран «Домой» и вернулись — подсказка пропадёт сама.
 */
export function useInstallState(): InstallState {
  const read = (): InstallState => ({
    ios: isIOS(),
    safari: isIOSSafari(),
    installed: isStandalone(),
  })
  const [state, setState] = useState<InstallState>(read)

  useEffect(() => {
    const update = () => setState(read())
    const media = window.matchMedia('(display-mode: standalone)')
    media.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      media.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return state
}
