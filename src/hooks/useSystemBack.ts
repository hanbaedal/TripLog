import { useCallback, useEffect, useRef } from 'react'
import { Capacitor } from '@capacitor/core'
import type { AppRoute } from '../lib/appRoute'
import { readAppRoute } from '../lib/appRoute'
import type { AppView } from '../lib/siteNav'
import { consumeBackHandlers } from '../lib/appBack'

type Options = {
  view: AppView
  setView: (view: AppView) => void
  authOpen: boolean
  closeAuth: () => void
  onExitPrompt?: () => void
  onPopRoute?: (route: AppRoute) => void
}

type HistPayload = { __triplogView?: AppView }

function historyUrl() {
  return `${window.location.pathname}${window.location.search}`
}

export function useSystemBack({ view, setView, authOpen, closeAuth, onExitPrompt, onPopRoute }: Options) {
  const viewRef = useRef(view)
  const authOpenRef = useRef(authOpen)
  const exitAtRef = useRef(0)

  viewRef.current = view
  authOpenRef.current = authOpen

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const route = readAppRoute()
      if (route) {
        consumeBackHandlers()
        onPopRoute?.(route)
        setView(route.view)
        return
      }
      const state = event.state as HistPayload | null
      if (state?.__triplogView) {
        consumeBackHandlers()
        setView(state.__triplogView)
        return
      }
      if (consumeBackHandlers()) {
        window.history.pushState(
          { __triplogView: viewRef.current } satisfies HistPayload,
          '',
          historyUrl(),
        )
        return
      }
      const next = state?.__triplogView ?? 'home'
      setView(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onPopRoute, setView])

  const performBack = useCallback((): boolean => {
    if (authOpenRef.current) {
      closeAuth()
      return true
    }
    if (consumeBackHandlers()) return true

    const current = viewRef.current
    if (current === 'guide') {
      setView('planner')
      return true
    }
    if (current === 'infoPlace' || current === 'subway') {
      setView('info')
      return true
    }
    if (current === 'planner') {
      setView('trips')
      return true
    }

    if (current !== 'home') {
      window.history.back()
      return true
    }

    const now = Date.now()
    if (now - exitAtRef.current < 2000) return false
    exitAtRef.current = now
    onExitPrompt?.()
    return true
  }, [closeAuth, onExitPrompt, setView])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let remove: (() => void) | undefined
    void import('@capacitor/app').then(({ App }) => {
      void App.addListener('backButton', () => {
        const handled = performBack()
        if (!handled) void App.exitApp()
      }).then((handle) => {
        remove = () => void handle.remove()
      })
    })
    return () => remove?.()
  }, [performBack])

  return { performBack }
}
