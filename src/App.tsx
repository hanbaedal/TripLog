import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthModal } from './components/AuthModal'
import { BoardPage } from './components/BoardPage'
import { GalleryPage } from './components/GalleryPage'
import { GalleryWritePage } from './components/GalleryWritePage'
import { Guidebook } from './components/Guidebook'
import { InfoPage } from './components/InfoPage'
import { InfoPlacePage } from './components/InfoPlacePage'
import { ProfilePage } from './components/ProfilePage'
import { InquiryPage } from './components/InquiryPage'
import { UserManualPage } from './components/UserManualPage'
import { Landing } from './components/Landing'
import { Planner } from './components/Planner'
import { TripSetupWizard } from './components/TripSetupWizard'
import { SampleGallery } from './components/SampleGallery'
import { SitemapPage } from './components/SitemapPage'
import { TaxonomyAdminPage } from './components/TaxonomyAdminPage'
import { UsersAdminPage } from './components/UsersAdminPage'
import { VisitStatsPage } from './components/VisitStatsPage'
import { TripList } from './components/TripList'
import { emptyTrip } from './data/demo'
import { addDays, dayCount, todayIso } from './lib/dates'
import {
  cloneSampleTrip,
  isBlankDraft,
  listSamples,
  removeSample,
  sampleFromTrip,
  saveSample,
  tripNightsFromDates,
} from './data/samples'
import {
  type AppRoute,
  appRouteUrl,
  readAppRoute,
  stripOauthParams,
  type AppRouteInput,
} from './lib/appRoute'
import { isSupervisor, oauthErrorMessage, remoteMe, signOut } from './lib/auth'
import { probeRemote, setToken } from './lib/remote'
import { leaveVisitSession, pingVisitSession, startVisitSession, trackVisit } from './lib/visits'
import { copyTrip, createTripShare, deleteTrip, filterTripsByMarket, listBackups, listTrips, loadSharedTrip, onlyPersonalTrips, purgeSampleCopies, restoreBackup, saveBackups, upsertTrip } from './lib/trips'
import { readMarket, writeMarket } from './lib/market'
import type { AppView, SiteNav } from './lib/siteNav'
import { isTaxonomyAdminView, taxonomyViewToKind } from './lib/siteNav'
import type { Market, SampleRecord, Trip, User } from './types'
import { useSystemBack } from './hooks/useSystemBack'

const bootRoute = typeof window !== 'undefined' ? readAppRoute() : null

export default function App() {
  const [market, setMarketState] = useState<Market>(() => bootRoute?.market ?? readMarket())
  const [view, setView] = useState<AppView>(() => bootRoute?.view ?? 'home')
  const [galleryFocus, setGalleryFocus] = useState<string | null>(
    () => (bootRoute?.view === 'gallery' ? bootRoute.photoId ?? null : null),
  )
  const [galleryReturnTo, setGalleryReturnTo] = useState<'home' | null>(null)
  const [galleryEditId, setGalleryEditId] = useState<string | null>(
    () =>
      bootRoute?.view === 'galleryWrite' || bootRoute?.view === 'catalog'
        ? bootRoute.galleryEditId ?? null
        : null,
  )
  const [infoPlaceId, setInfoPlaceId] = useState<string | null>(
    () => (bootRoute?.view === 'infoPlace' ? bootRoute.placeId ?? null : null),
  )
  const [user, setUser] = useState<User | null>(null)
  const [trips, setTrips] = useState<Trip[]>([])
  const [trip, setTrip] = useState<Trip>(() => emptyTrip())
  const [authOpen, setAuthOpen] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [setupTrip, setSetupTrip] = useState<Trip | null>(null)
  const [sampleEditId, setSampleEditId] = useState<string | null>(
    () => (bootRoute?.view === 'planner' ? bootRoute.sampleEditId ?? null : null),
  )
  const [editingSample, setEditingSample] = useState<SampleRecord | null>(null)
  const [samplePreview, setSamplePreview] = useState(() =>
    Boolean(bootRoute?.previewSampleId || bootRoute?.shareId),
  )
  const [previewShareId, setPreviewShareId] = useState<string | null>(() => bootRoute?.shareId ?? null)
  const [routeReady, setRouteReady] = useState(false)
  const [previewSampleId, setPreviewSampleId] = useState<string | null>(
    () => bootRoute?.previewSampleId ?? null,
  )
  const routePushedView = useRef<AppView | null>(null)
  const skipRouteSync = useRef(false)
  const authIntent = useRef<null | 'newTrip' | 'claimSample' | 'trips' | 'galleryWrite'>(null)
  const saveSeq = useRef(0)
  const publishingRef = useRef<Set<string>>(new Set())
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [tripDirty, setTripDirty] = useState(false)
  const [guideTrip, setGuideTrip] = useState<Trip | null>(null)
  const [guideHint, setGuideHint] = useState('')
  const [oauthError, setOauthError] = useState('')
  const [backExitHint, setBackExitHint] = useState('')

  const closeAuth = useCallback(() => {
    setAuthOpen(false)
    setOauthError('')
  }, [])

  const applyAppRoute = useCallback(
    (route: AppRoute, tripsList: Trip[]) => {
      if (route.market) {
        setMarketState(route.market)
        writeMarket(route.market)
      }
      if (route.placeId) setInfoPlaceId(route.placeId)
      if (route.photoId) setGalleryFocus(route.photoId)
      if (route.galleryEditId) setGalleryEditId(route.galleryEditId)
      if (route.sampleEditId) setSampleEditId(route.sampleEditId)
      if (route.tripId) {
        const found = tripsList.find((row) => row.id === route.tripId)
        if (found) setTrip(found)
      }
      if (route.guideTripId) {
        const found = tripsList.find((row) => row.id === route.guideTripId)
        if (found) setGuideTrip(found)
      }
    },
    [],
  )

  const buildRouteInput = useCallback((): AppRouteInput => {
    return {
      view,
      market,
      tripId:
        view === 'planner' || view === 'guide' ? trip.id : undefined,
      guideTripId: view === 'guide' && guideTrip ? guideTrip.id : undefined,
      placeId: view === 'infoPlace' ? infoPlaceId : undefined,
      photoId: view === 'gallery' ? galleryFocus : undefined,
      galleryEditId:
        view === 'galleryWrite' || view === 'catalog' ? galleryEditId : undefined,
      sampleEditId: view === 'planner' && sampleEditId ? sampleEditId : undefined,
      previewSampleId:
        view === 'planner' && samplePreview && previewSampleId ? previewSampleId : undefined,
      shareId: view === 'planner' && samplePreview && previewShareId ? previewShareId : undefined,
    }
  }, [
    view,
    market,
    trip.id,
    guideTrip,
    infoPlaceId,
    galleryFocus,
    galleryEditId,
    sampleEditId,
    samplePreview,
    previewSampleId,
    previewShareId,
  ])

  useEffect(() => {
    if (!routeReady) return
    if (skipRouteSync.current) {
      skipRouteSync.current = false
      return
    }
    const url = appRouteUrl(buildRouteInput())
    const payload = { __triplogView: view }
    const viewChanged = routePushedView.current !== null && routePushedView.current !== view
    if (routePushedView.current === null) {
      window.history.replaceState(payload, '', url)
    } else if (viewChanged) {
      window.history.pushState(payload, '', url)
    } else {
      window.history.replaceState(payload, '', url)
    }
    routePushedView.current = view
  }, [buildRouteInput, routeReady, view])

  const handlePopRoute = useCallback(
    (route: AppRoute) => {
      skipRouteSync.current = true
      applyAppRoute(route, trips)
    },
    [applyAppRoute, trips],
  )

  useSystemBack({
    view,
    setView,
    authOpen,
    closeAuth,
    onPopRoute: handlePopRoute,
    onExitPrompt: () => {
      setBackExitHint('한 번 더 누르면 앱이 종료됩니다.')
      window.setTimeout(() => setBackExitHint(''), 2000)
    },
  })

  useEffect(() => {
    void (async () => {
      try {
      const params = new URLSearchParams(window.location.search)
      const oauthToken = params.get('token')
      const oauthErr = params.get('oauth_error')
      if (oauthToken || oauthErr) {
        window.history.replaceState({}, '', stripOauthParams(window.location.search))
      }
      if (oauthErr) {
        const detail = params.get('oauth_detail')
        let msg = oauthErrorMessage(oauthErr)
        if (detail) msg += ` (${detail})`
        setOauthError(msg)
        setAuthOpen(true)
      }
      if (oauthToken) {
        setToken(oauthToken)
      }

      await probeRemote()
      // 주소는 첫 화면이 그려지기 전에 저장해 둔 값을 쓴다. 새로고침 직후 주소가 바뀌어도 원래 페이지를 복원한다.
      const route = bootRoute
      let previewRestored = false

      if (route?.previewSampleId) {
        const samples = await listSamples()
        const sample = samples.find((row) => row.id === route.previewSampleId)
        if (sample) {
          setPreviewSampleId(route.previewSampleId)
          setSamplePreview(true)
          setTrip(cloneSampleTrip(sample))
          setView('planner')
          if (route.market) {
            setMarketState(route.market)
            writeMarket(route.market)
          }
          previewRestored = true
        }
      } else if (route?.shareId) {
        try {
          const shared = await loadSharedTrip(route.shareId)
          setPreviewShareId(route.shareId)
          setPreviewSampleId(null)
          setSamplePreview(true)
          setTrip({ ...shared, savedByUser: false })
          setView('planner')
          if (route.market) {
            setMarketState(route.market)
            writeMarket(route.market)
          }
          previewRestored = true
        } catch {
          previewRestored = false
        }
      }

      const me = await remoteMe()
      if (!me) {
        setRouteReady(true)
        return
      }
      if (oauthToken) {
        const storedIntent = sessionStorage.getItem('triplog.authIntent') as
          | 'newTrip'
          | 'claimSample'
          | 'trips'
          | 'galleryWrite'
          | null
        if (storedIntent) {
          authIntent.current = storedIntent
          sessionStorage.removeItem('triplog.authIntent')
        }
        await handleAuthed(me)
        setRouteReady(true)
        return
      }
      setUser(me)
      const list = await purgeSampleCopies(await listTrips())
      setTrips(list)

      if (route) {
        if (previewRestored) {
          setRouteReady(true)
          return
        }
        if (route.sampleEditId && route.view === 'planner') {
          if (route.sampleEditId === '__new__') {
            setSampleEditId('__new__')
            setEditingSample(null)
            setTrip({ ...emptyTrip(), market: route.market ?? market })
            setView('planner')
            setRouteReady(true)
            return
          }
          const samples = await listSamples()
          const sample = samples.find((row) => row.id === route.sampleEditId)
          if (sample) {
            setEditingSample(sample)
            setSampleEditId(sample.id)
            setTrip(sample.trip)
            setView('planner')
            setRouteReady(true)
            return
          }
        }
        if (route.guideTripId) {
          const guide = list.find((row) => row.id === route.guideTripId)
          if (guide) {
            setGuideTrip(guide)
            setView('guide')
            if (route.tripId) {
              const plannerTrip = list.find((row) => row.id === route.tripId)
              if (plannerTrip) setTrip(plannerTrip)
            } else if (list[0]) setTrip(list[0])
            applyAppRoute(route, list)
            setRouteReady(true)
            return
          }
        }
        applyAppRoute(route, list)
        if (route.view) setView(route.view)
        if (!route.tripId && list[0]) setTrip(list[0])
      } else if (list[0]) {
        setTrip(list[0])
      }
      setRouteReady(true)
      } catch {
        setRouteReady(true)
      }
    })()
  }, [])

  useEffect(() => {
    if (!routeReady) return
    if ((view === 'trips' || view === 'profile') && !user) setView('home')
    if ((view === 'gallery' || view === 'galleryWrite' || view === 'catalog') && !isSupervisor(user)) setView('home')
    if (view === 'usersAdmin' && !isSupervisor(user)) setView('home')
    if (view === 'visitStats' && !isSupervisor(user)) setView('home')
    if (isTaxonomyAdminView(view) && !isSupervisor(user)) setView('home')
  }, [routeReady, user, view])

  useEffect(() => {
    if (view === 'visitStats') return
    void trackVisit(view, market)
  }, [view, market])

  const sessionAlive = useRef(false)

  useEffect(() => {
    if (!user) {
      sessionAlive.current = false
      return
    }
    sessionAlive.current = true
    void startVisitSession()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pingVisitSession()
    }, 30000)
    const onShow = () => {
      if (document.visibilityState === 'visible') void pingVisitSession()
    }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('pagehide', leaveVisitSession)
    return () => {
      sessionAlive.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onShow)
      window.removeEventListener('pagehide', leaveVisitSession)
      window.setTimeout(() => {
        if (!sessionAlive.current) leaveVisitSession()
      }, 400)
    }
  }, [user?.id])

  async function persistTrip(next: Trip, forceMine = false, actor: User | null = user): Promise<boolean> {
    const seq = ++saveSeq.current
    try {
      if (sampleEditId && isSupervisor(actor) && !forceMine) {
        const record = sampleFromTrip(next, editingSample ?? undefined)
        record.id = sampleEditId === '__new__' ? '' : sampleEditId
        const saved = await saveSample(record)
        if (seq !== saveSeq.current) return false
        setEditingSample(saved)
        if (sampleEditId === '__new__') setSampleEditId(saved.id)
        setTrip((cur) => ({ ...cur, ...saved.trip, id: cur.id }))
        return true
      }
      if (!actor) return false
      if (!forceMine && (samplePreview || next.savedByUser === false)) return false
      if (isBlankDraft(next)) return false
      const owned = { ...next, savedByUser: true }
      const saved = await upsertTrip(owned)
      if (seq !== saveSeq.current) return false
      setTrip((cur) => (cur.id === saved.id || cur.id === owned.id ? saved : cur))
      setTrips(onlyPersonalTrips(await listTrips()))
      if (saved.publishedSampleId) {
        await saveSample(
          sampleFromTrip(saved, {
            id: saved.publishedSampleId,
            sort: 80,
            nights: tripNightsFromDates(saved.startDate, saved.endDate),
            place: saved.destination || saved.title || '여행',
            title: saved.title,
            destination: saved.destination,
            trip: saved,
            ownerId: actor.id,
            ownerName: actor.name,
            sourceTripId: saved.id,
            market: saved.market,
          }),
        )
      }
      return true
    } catch {
      return false
    }
  }

  async function saveTripNow() {
    if (!user) {
      askAuth('newTrip')
      return
    }
    setGuideHint('')
    setSaveStatus('saving')
    const ok = await persistTrip(trip, false, user)
    if (ok) {
      setTripDirty(false)
      setSaveStatus('saved')
    } else {
      setSaveStatus('error')
    }
  }

  async function persistTripAfterItem(next: Trip) {
    if (!user) return
    if (samplePreview && !sampleEditId) return
    if (sampleEditId) return
    setGuideHint('')
    setSaveStatus('saving')
    const owned = { ...next, savedByUser: true, market: next.market || market }
    setTrip(owned)
    setTripDirty(true)
    const ok = await persistTrip(owned, true, user)
    if (ok) {
      setTripDirty(false)
      setSaveStatus('saved')
    } else {
      setSaveStatus('error')
    }
  }

  async function viewGuidebook() {
    setGuideHint('')
    if (!user) {
      askAuth('newTrip')
      return
    }
    if (samplePreview && !sampleEditId) {
      setGuideHint('내 여행에 저장한 뒤 안내서를 볼 수 있습니다.')
      return
    }
    if (sampleEditId) {
      setGuideHint('추천 일정 편집 중에는 안내서 보기를 사용할 수 없습니다.')
      return
    }
    if (tripDirty) {
      setGuideHint('변경 내용을 저장한 뒤 안내서를 볼 수 있습니다.')
      return
    }
    if (isBlankDraft(trip)) {
      setGuideHint('여행 이름·일정을 입력하고 저장해 주세요.')
      return
    }
    try {
      const list = onlyPersonalTrips(await listTrips())
      const saved = list.find((row) => row.id === trip.id)
      if (!saved) {
        setGuideHint('저장 버튼으로 일정을 저장한 뒤 안내서를 볼 수 있습니다.')
        return
      }
      setTrips(list)
      setGuideTrip(saved)
      setView('guide')
    } catch {
      setGuideHint('안내서를 불러오지 못했습니다.')
    }
  }

  useEffect(() => {
    if (saveStatus !== 'saved') return
    const timer = window.setTimeout(() => setSaveStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [saveStatus])

  useEffect(() => {
    if (view === 'planner' && samplePreview && trip.title) {
      document.title = `${trip.title} — 해수의 여행일지`
      return
    }
    document.title = '해수의 여행일지 — triplog.my'
  }, [view, samplePreview, trip.title])

  async function publishTrip(target: Trip) {
    if (!user || isBlankDraft(target)) return
    if (publishingRef.current.has(target.id)) return
    publishingRef.current.add(target.id)
    try {
      const owned = { ...target, savedByUser: true, market: target.market || market }
      if (!(await persistTrip(owned, true))) return
      const saved = await saveSample(
        sampleFromTrip(owned, {
          id: owned.publishedSampleId || '',
          sort: 80,
          ownerId: user.id,
          ownerName: user.name,
          sourceTripId: owned.id,
          market: owned.market,
        }),
      )
      const linked = { ...owned, publishedSampleId: saved.id }
      setTrip((cur) => (cur.id === linked.id ? linked : cur))
      setTrips((list) => list.map((row) => (row.id === linked.id ? linked : row)))
      setTripDirty(false)
    } finally {
      publishingRef.current.delete(target.id)
    }
  }

  async function unpublishTrip(target: Trip) {
    if (!target.publishedSampleId) return
    await removeSample(target.publishedSampleId)
    const owned = { ...target, savedByUser: true, publishedSampleId: undefined }
    setTrip((cur) => (cur.id === owned.id ? owned : cur))
    setTrips((list) => list.map((row) => (row.id === owned.id ? owned : row)))
    if (await persistTrip(owned, true)) setTripDirty(false)
  }

  function openPlanner(next: Trip, mode: 'mine' | 'preview' = 'mine', fromSampleId?: string) {
    setSampleEditId(null)
    setEditingSample(null)
    setSamplePreview(mode === 'preview')
    setPreviewSampleId(mode === 'preview' ? fromSampleId ?? null : null)
    setPreviewShareId(null)
    setTripDirty(false)
    setGuideHint('')
    setSaveStatus('idle')
    const withMarket = { ...next, market: next.market || market }
    setTrip(mode === 'preview' ? { ...withMarket, savedByUser: false } : { ...withMarket, savedByUser: true })
    setView('planner')
  }

  function handleTripChange(next: Trip) {
    if (!user) return
    setSaveStatus((cur) => (cur === 'error' ? 'idle' : cur))
    setGuideHint('')
    const withMarket = { ...next, market: next.market || market }
    if (samplePreview) {
      setSamplePreview(false)
      setTripDirty(true)
      setTrip({ ...withMarket, savedByUser: true })
      return
    }
    setTripDirty(true)
    setTrip(withMarket)
  }

  function askAuth(intent: null | 'newTrip' | 'claimSample' | 'trips' | 'galleryWrite' = null) {
    authIntent.current = intent
    if (intent) sessionStorage.setItem('triplog.authIntent', intent)
    else sessionStorage.removeItem('triplog.authIntent')
    setOauthError('')
    setAuthOpen(true)
  }

  function setMarket(next: Market) {
    setMarketState(next)
    writeMarket(next)
    setSamplePreview(false)
    setSampleEditId(null)
    setEditingSample(null)
    setView('home')
  }

  function emptyForMarket(): Trip {
    return { ...emptyTrip(), market }
  }

  function startNewTrip() {
    if (!user) {
      askAuth('newTrip')
      return
    }
    setSetupTrip(null)
    setSetupOpen(true)
  }

  async function saveSampleCopy(actor: User | null = user) {
    if (!actor) return
    // 추천 일정의 날짜는 보기용으로 유지하고, 내 여행으로 저장할 때만 오늘부터 시작하게 맞춘다.
    const nights = Math.max(0, dayCount(trip.startDate, trip.endDate) - 1)
    const start = todayIso()
    const owned = {
      ...trip,
      startDate: start,
      endDate: addDays(start, nights),
      savedByUser: true,
    }
    setSamplePreview(false)
    setTrip(owned)
    const ok = await persistTrip(owned, true, actor)
    if (ok) setTripDirty(false)
    setView('trips')
  }

  async function handleAuthed(next: User) {
    const intent = authIntent.current
    authIntent.current = null
    setUser(next)
    setAuthOpen(false)
    setTrips(onlyPersonalTrips(await purgeSampleCopies(await listTrips())))
    if (intent === 'newTrip') {
      setSetupTrip(null)
      setSetupOpen(true)
      return
    }
    if (intent === 'trips') {
      setView('trips')
      return
    }
    if (intent === 'galleryWrite') {
      setView('galleryWrite')
      return
    }
    if (samplePreview && !sampleEditId) {
      if (intent === 'claimSample') {
        await saveSampleCopy(next)
      }
      return
    }
    setView('trips')
  }

  function handleLogout() {
    leaveVisitSession()
    signOut()
    setUser(null)
    setTrips([])
    setTrip(emptyTrip())
    setView('home')
  }

  function goHome() {
    setGalleryFocus(null)
    setGalleryReturnTo(null)
    setView('home')
  }

  function goSamples() {
    setView('samples')
  }

  function goTrips() {
    if (!user) {
      askAuth('trips')
      return
    }
    setView('trips')
  }

  function clearGalleryEdit() {
    setGalleryEditId(null)
  }

  function goGallery(photoId?: string, returnTo?: 'home') {
    clearGalleryEdit()
    setGalleryFocus(photoId ?? null)
    setGalleryReturnTo(photoId && returnTo === 'home' ? 'home' : null)
    setView('gallery')
  }

  const marketTrips = filterTripsByMarket(trips, market)

  const nav: SiteNav = {
    view,
    user,
    market,
    setMarket,
    go: {
      home: goHome,
      samples: goSamples,
      trips: goTrips,
      info: () => {
        setInfoPlaceId(null)
        setView('info')
      },
      infoPlace: (cityId: string) => {
        setInfoPlaceId(cityId)
        setView('infoPlace')
      },
      subway: () => {
        setInfoPlaceId('info-kr-subway')
        setView('subway')
      },
      gallery: goGallery,
      catalog: (photoId?: string) => {
        if (!user || !isSupervisor(user)) return
        setGalleryEditId(photoId ?? null)
        setView('catalog')
      },
      galleryWrite: (photoId?: string) => {
        if (!user) {
          setGalleryEditId(photoId ?? null)
          askAuth('galleryWrite')
          return
        }
        setGalleryEditId(photoId ?? null)
        setView('galleryWrite')
      },
      board: () => setView('board'),
      inquiry: () => setView('inquiry'),
      manual: () => setView('manual'),
      sitemap: () => setView('sitemap'),
      profile: () => {
        if (!user) {
          askAuth('trips')
          return
        }
        setView('profile')
      },
      taxonomyCity: () => {
        if (!user || !isSupervisor(user)) return
        setView('taxonomyCity')
      },
      taxonomyCategory: () => {
        if (!user || !isSupervisor(user)) return
        setView('taxonomyCategory')
      },
      taxonomySightType: () => {
        if (!user || !isSupervisor(user)) return
        setView('taxonomySightType')
      },
      taxonomyFoodType: () => {
        if (!user || !isSupervisor(user)) return
        setView('taxonomyFoodType')
      },
      usersAdmin: () => {
        if (!user || !isSupervisor(user)) return
        setView('usersAdmin')
      },
      visitStats: () => {
        if (!user || !isSupervisor(user)) return
        setView('visitStats')
      },
      auth: () => askAuth(samplePreview && !sampleEditId ? 'claimSample' : null),
      logout: handleLogout,
    },
  }

  const savedTravelers = trips.flatMap((row) => {
    if (setupTrip && row.id === setupTrip.id) return []
    const info = row.privateInfo
    if (!info) return []
    const listed = info.travelers?.filter((person) => person.passportName || person.passportNo) || []
    if (listed.length) return listed
    if (info.passportName || info.passportNo) {
      return [{
        kind: 'adult' as const,
        passportName: info.passportName,
        passportNo: info.passportNo,
        passportExpiry: info.passportExpiry,
        birthDate: info.birthDate,
        nationality: info.nationality,
      }]
    }
    return []
  })

  if (setupOpen && user) {
    return (
      <TripSetupWizard
        market={setupTrip?.market || market}
        user={user}
        trip={setupTrip}
        savedTravelers={savedTravelers}
        nav={nav}
        onClose={() => {
          setSetupOpen(false)
          setSetupTrip(null)
          setView(setupTrip ? 'planner' : 'trips')
        }}
        onNotesSave={(nextNotes) => {
          if (!setupTrip) return
          const next = { ...setupTrip, notes: nextNotes }
          setSetupTrip(next)
          setTrip((cur) => (cur.id === next.id ? { ...cur, notes: nextNotes } : cur))
          void persistTrip(next)
        }}
        onDone={(next) => {
          const editing = setupTrip
          setSetupOpen(false)
          setSetupTrip(null)
          if (editing) {
            setTrip(next)
            setView('planner')
            void persistTrip(next)
          } else {
            openPlanner(next)
            void persistTrip(next, true)
          }
        }}
      />
    )
  }

  return (
    <>
      {view === 'home' ? (
        <Landing
          {...nav}
          onPickSample={(sample) => openPlanner(cloneSampleTrip(sample), 'preview', sample.id)}
        />
      ) : null}
      {view === 'trips' && user ? (
        <TripList
          {...nav}
          trips={marketTrips}
          onOpen={(next) => {
            openPlanner(next)
          }}
          onNew={startNewTrip}
          onCopy={(next) => {
            void (async () => {
              const saved = await upsertTrip(copyTrip(next))
              setTrips(onlyPersonalTrips(await listTrips()))
              openPlanner(saved)
            })()
          }}
          onLoadBackups={listBackups}
          onSaveBackups={saveBackups}
          onRestore={(backupId) => {
            void (async () => {
              const saved = await restoreBackup(backupId)
              setTrips(onlyPersonalTrips(await listTrips()))
              openPlanner(saved)
            })()
          }}
          onPublish={(next) => void publishTrip(next)}
          onUnpublish={(next) => void unpublishTrip(next)}
          onDelete={(id) => {
            void (async () => {
              const target = trips.find((row) => row.id === id)
              if (target?.publishedSampleId) await removeSample(target.publishedSampleId)
              const next = await deleteTrip(id)
              setTrips(onlyPersonalTrips(next))
              if (trip.id === id) setTrip(next[0] ?? emptyForMarket())
            })()
          }}
        />
      ) : null}
      {view === 'samples' ? (
        <SampleGallery
          {...nav}
          onPick={(sample) => openPlanner(cloneSampleTrip(sample), 'preview', sample.id)}
          onEdit={(sample) => {
            setSamplePreview(false)
            setEditingSample(sample)
            setSampleEditId(sample.id)
            setTripDirty(true)
            setGuideHint('')
            setSaveStatus('idle')
            setTrip(sample.trip)
            setView('planner')
          }}
          onCreate={() => {
            setSamplePreview(false)
            setEditingSample(null)
            setSampleEditId('__new__')
            setTripDirty(true)
            setGuideHint('')
            setSaveStatus('idle')
            setTrip(emptyForMarket())
            setView('planner')
          }}
          onUnpublish={(sample) => {
            const found = trips.find((row) => row.publishedSampleId === sample.id || row.id === sample.sourceTripId)
            if (found) {
              void unpublishTrip(found)
              return
            }
            void removeSample(sample.id)
          }}
        />
      ) : null}
      {view === 'info' ? <InfoPage {...nav} /> : null}
      {view === 'subway' ? <InfoPlacePage {...nav} cityId="info-kr-subway" /> : null}
      {view === 'infoPlace' && infoPlaceId ? <InfoPlacePage {...nav} cityId={infoPlaceId} /> : null}
      {view === 'profile' && user ? (
        <ProfilePage {...nav} onSaved={setUser} />
      ) : null}
      {view === 'gallery' && isSupervisor(user) ? (
        <GalleryPage {...nav} focusId={galleryFocus} returnToHome={galleryReturnTo === 'home'} />
      ) : null}
      {view === 'catalog' && user && isSupervisor(user) ? (
        <GalleryWritePage
          pageMode="catalog"
          {...nav}
          editPhotoId={galleryEditId}
          onEditClose={clearGalleryEdit}
        />
      ) : null}
      {view === 'galleryWrite' && isSupervisor(user) ? (
        <GalleryWritePage
          pageMode="upload"
          {...nav}
          editPhotoId={galleryEditId}
          onEditClose={clearGalleryEdit}
        />
      ) : null}
      {view === 'board' ? <BoardPage {...nav} /> : null}
      {view === 'inquiry' ? <InquiryPage {...nav} /> : null}
      {view === 'manual' ? <UserManualPage {...nav} /> : null}
      {view === 'sitemap' ? <SitemapPage {...nav} /> : null}
      {isTaxonomyAdminView(view) && user && isSupervisor(user) ? (
        <TaxonomyAdminPage kind={taxonomyViewToKind(view)} {...nav} />
      ) : null}
      {view === 'usersAdmin' && user && isSupervisor(user) ? <UsersAdminPage {...nav} /> : null}
      {view === 'visitStats' && user && isSupervisor(user) ? <VisitStatsPage {...nav} /> : null}
      {view === 'planner' ? (
        <Planner
          trip={trip}
          user={user}
          ownTrips={trips}
          copyingSample={samplePreview && !sampleEditId}
          previewSampleId={samplePreview && !sampleEditId ? previewSampleId : null}
          onPrepareTripShare={
            user && !samplePreview && !sampleEditId
              ? async () => {
                  const saved = trip.savedByUser ? trip : await upsertTrip({ ...trip, savedByUser: true, market: trip.market || market })
                  const shared = saved.shareId ? saved : await createTripShare(saved.id)
                  setTrip((cur) => (cur.id === shared.id ? { ...cur, shareId: shared.shareId } : cur))
                  return shared.shareId || ''
                }
              : undefined
          }
          saveStatus={saveStatus}
          onChange={handleTripChange}
          onPersistTrip={
            user && !(samplePreview && !sampleEditId) && !sampleEditId
              ? (next) => void persistTripAfterItem(next)
              : undefined
          }
          onSave={user && !(samplePreview && !sampleEditId) ? () => void saveTripNow() : undefined}
          onSaveCopy={() => void saveSampleCopy()}
          nav={nav}
          guideHint={guideHint}
          onViewGuide={
            user && !(samplePreview && !sampleEditId) && !sampleEditId
              ? () => void viewGuidebook()
              : undefined
          }
          onPublish={user && !samplePreview && !sampleEditId ? () => void publishTrip(trip) : undefined}
          onUnpublish={user && !samplePreview && !sampleEditId ? () => void unpublishTrip(trip) : undefined}
          onEditFlights={
            user && !(samplePreview && !sampleEditId)
              ? () => {
                  setSetupTrip(trip)
                  setSetupOpen(true)
                }
              : undefined
          }
        />
      ) : null}
      {view === 'guide' && user && guideTrip ? (
        <Guidebook {...nav} trip={guideTrip} onBack={() => setView('planner')} />
      ) : null}
      {authOpen ? (
        <AuthModal
          initialError={oauthError}
          onClose={closeAuth}
          onAuthed={(next) => void handleAuthed(next)}
        />
      ) : null}
      {backExitHint ? (
        <p className="back-exit-hint" role="status">
          {backExitHint}
        </p>
      ) : null}
    </>
  )
}
