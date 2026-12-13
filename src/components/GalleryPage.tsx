import { useEffect, useMemo, useState } from 'react'
import { registerBackHandler } from '../lib/appBack'
import { PageShell } from './PageShell'
import { GalleryEditModal } from './GalleryEditModal'
import { GalleryManageCardList } from './GalleryManageCardList'
import { GallerySlidePanel } from './GallerySlidePanel'
import { listGallery, canEditGallery, removeGalleryPhoto } from '../lib/community'
import { isSupervisor } from '../lib/auth'
import { galleryCityLabel } from '../lib/galleryFilter'
import { galleryPhotoMatchesCity } from '../lib/galleryCityMatch'
import { KR_ADMIN_GROUPS, KR_ADMIN_REGIONS, KR_PROVINCE_INFO, krAdminRegionOfSlug } from '../data/krAttractionCities.js'
import { galleryPhotoMarket } from '../lib/market'
import { loadTaxonomy, type TaxonomyRow } from '../lib/taxonomy'
import type { GalleryCategory, GalleryPhoto } from '../types'
import type { SiteNav } from '../lib/siteNav'

type Props = SiteNav & {
  focusId?: string | null
  returnToHome?: boolean
}

type ViewMode = 'list' | 'slide'

type CityGroup = {
  slug: string
  label: string
  photos: GalleryPhoto[]
}

export function GalleryPage({ focusId, returnToHome = false, ...nav }: Props) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [mode, setMode] = useState<ViewMode>(() => (focusId ? 'slide' : 'list'))
  const [activeId, setActiveId] = useState<string | null>(() => focusId ?? null)
  const [slideCity, setSlideCity] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<GalleryCategory | ''>('')
  const [cityFilter, setCityFilter] = useState('')
  const [cities, setCities] = useState<TaxonomyRow[]>([])
  const [categories, setCategories] = useState<TaxonomyRow[]>([])
  const [editing, setEditing] = useState<GalleryPhoto | null>(null)

  const supervisor = isSupervisor(nav.user)

  useEffect(() => {
    void refreshPhotos()
    void loadTaxonomy(nav.market).then((bundle) => {
      if (bundle.cities.length) setCities(bundle.cities)
      if (bundle.categories.length) setCategories(bundle.categories)
    })
  }, [nav.market])

  async function refreshPhotos() {
    setPhotos(await listGallery(nav.market))
  }

  useEffect(() => {
    if (!focusId) return
    const photo = photos.find((row) => row.id === focusId)
    setSlideCity(photo?.city || '')
    setMode('slide')
    setActiveId(focusId)
  }, [focusId, photos])

  useEffect(() => {
    if (mode !== 'slide' && !editing) return
    const url = `${window.location.pathname}${window.location.search}`
    window.history.pushState({ __triplogOverlay: mode === 'slide' ? 'slide' : 'edit' }, '', url)
  }, [mode, editing])

  const cityOptions = useMemo(() => {
    const base = photos.filter((photo) => galleryPhotoMarket(photo) === nav.market)
    const slugs = new Set(base.map((photo) => photo.city || 'dalian'))
    const options: { slug: string; label: string }[] = []
    for (const city of cities) {
      const matched = base.some((photo) => galleryPhotoMatchesCity(photo, city.slug))
      if (!matched && !slugs.has(city.slug)) continue
      options.push({ slug: city.slug, label: city.label })
      slugs.delete(city.slug)
    }
    if (nav.market === 'kr') {
      for (const region of KR_ADMIN_REGIONS) {
        if (options.some((row) => row.slug === region.slug)) continue
        if (!base.some((photo) => galleryPhotoMatchesCity(photo, region.slug))) continue
        options.push({ slug: region.slug, label: region.label })
      }
      for (const province of KR_PROVINCE_INFO) {
        if (options.some((row) => row.slug === province.slug)) continue
        if (!base.some((photo) => galleryPhotoMatchesCity(photo, province.slug))) continue
        options.push({ slug: province.slug, label: province.label })
      }
    }
    for (const slug of slugs) {
      options.push({ slug, label: galleryCityLabel(slug) || slug })
    }
    return options.sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [photos, nav.market, cities])

  /** 전체 지역에서도 관광·음식·호텔·교통·항공을 고를 수 있게 전체 분류 유지 (가나다순) */
  const categoryOptions = useMemo(
    () => [...categories].sort((a, b) => a.label.localeCompare(b.label, 'ko')),
    [categories],
  )

  const filtered = useMemo(() => {
    return photos
      .filter((photo) => {
        if (galleryPhotoMarket(photo) !== nav.market) return false
        if (categoryFilter && photo.category !== categoryFilter) return false
        if (cityFilter && !galleryPhotoMatchesCity(photo, cityFilter)) return false
        return true
      })
      .sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ko'))
  }, [photos, categoryFilter, cityFilter, nav.market])

  const cityGroups = useMemo((): CityGroup[] => {
    const buckets = new Map<string, GalleryPhoto[]>()
    for (const photo of filtered) {
      const slugs = photo.cities?.length ? photo.cities : [photo.city || 'dalian']
      for (const slug of slugs) {
        const list = buckets.get(slug) || []
        list.push(photo)
        buckets.set(slug, list)
      }
    }

    const groups: CityGroup[] = []
    for (const city of cities) {
      const rows = buckets.get(city.slug)
      if (!rows?.length) continue
      groups.push({ slug: city.slug, label: city.label, photos: rows })
      buckets.delete(city.slug)
    }

    for (const [slug, rows] of buckets) {
      if (!rows.length) continue
      groups.push({
        slug,
        label: galleryCityLabel(slug) || slug,
        photos: rows,
      })
    }

    return groups.sort((a, b) => a.label.localeCompare(b.label, 'ko'))
  }, [filtered, cities])

  const slideItems = useMemo(() => {
    if (!slideCity) return filtered
    return filtered.filter((photo) => galleryPhotoMatchesCity(photo, slideCity))
  }, [filtered, slideCity])

  function openSlide(id: string, city?: string) {
    setSlideCity(city || photos.find((row) => row.id === id)?.city || '')
    setActiveId(id)
    setMode('slide')
  }

  function backFromSlide() {
    if (returnToHome) {
      nav.go.home()
      return
    }
    setSlideCity('')
    setMode('list')
    setActiveId(null)
  }

  useEffect(() => {
    return registerBackHandler(() => {
      if (editing) {
        setEditing(null)
        return true
      }
      if (mode === 'slide') {
        backFromSlide()
        return true
      }
      return false
    })
  }, [mode, editing, returnToHome, nav])

  function startEdit(photo: GalleryPhoto) {
    if (!nav.user || !canEditGallery(photo, nav.user)) return
    setEditing(photo)
  }

  async function removePhoto(id: string) {
    if (!window.confirm('이 사진을 삭제할까요?')) return
    try {
      await removeGalleryPhoto(id)
      setPhotos((cur) => cur.filter((row) => row.id !== id))
      await refreshPhotos()
      if (activeId === id) backFromSlide()
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '삭제하지 못했습니다.')
    }
  }

  const slideCityLabel =
    cities.find((row) => row.slug === slideCity)?.label || galleryCityLabel(slideCity) || ''

  return (
    <PageShell {...nav} wide={mode === 'slide'}>
      {mode === 'slide' ? (
        <GallerySlidePanel
          photos={slideItems}
          activeId={activeId}
          cityLabel={slideCityLabel}
          onBack={backFromSlide}
        />
      ) : (
        <section className="wrap section gallery-list-page">
          <div className="section-head">
            <h2>갤러리</h2>
            <div className="nav-actions">
              {supervisor ? (
                <button className="btn ghost" type="button" onClick={() => nav.go.catalog()}>
                  카탈로그
                </button>
              ) : null}
              {supervisor ? (
                <button className="btn ghost" type="button" onClick={() => nav.go.galleryWrite()}>
                  사진 올리기
                </button>
              ) : null}
            </div>
          </div>
          <div className="gallery-list-filters">
            <label>
              지역
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                disabled={!cityOptions.length}
              >
                <option value="">전체</option>
                {nav.market === 'kr'
                  ? KR_ADMIN_GROUPS.map((group) => (
                      <optgroup key={group.id} label={group.label}>
                        {group.regions.flatMap((region) => {
                          const regionOption = cityOptions.find((row) => row.slug === region.slug)
                          const cityRows = cityOptions.filter((row) => krAdminRegionOfSlug(row.slug)?.slug === region.slug && row.slug !== region.slug)
                          return [
                            regionOption ? (
                              <option key={regionOption.slug} value={regionOption.slug}>
                                {region.label}
                              </option>
                            ) : null,
                            ...cityRows.map((row) => (
                              <option key={row.slug} value={row.slug}>
                                {row.label}
                              </option>
                            )),
                          ]
                        })}
                      </optgroup>
                    ))
                  : cityOptions.map((row) => (
                      <option key={row.slug} value={row.slug}>
                        {row.label}
                      </option>
                    ))}
              </select>
            </label>
            <label>
              분류
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as GalleryCategory | '')}
              >
                <option value="">전체</option>
                {categoryOptions.map((row) => (
                  <option key={row.slug} value={row.slug}>
                    {row.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted gallery-filter-hint">지역·분류를 각각 고르거나 전체로 둘 수 있습니다.</p>

          {!cityGroups.length ? (
            <p className="muted">선택한 조건에 맞는 사진이 없습니다.</p>
          ) : null}

          {nav.market === 'kr'
            ? KR_ADMIN_GROUPS.map((admin) => {
                const sections = admin.regions
                  .map((region) => ({
                    region,
                    groups: cityGroups.filter((group) => {
                      const hit = krAdminRegionOfSlug(group.slug)
                      return hit?.slug === region.slug || group.slug === region.slug
                    }),
                  }))
                  .filter((section) => section.groups.length)
                if (!sections.length) return null
                return (
                  <section className="gallery-admin" key={admin.id}>
                    <h2>{admin.label}</h2>
                    {sections.map((section) => (
                      <div key={section.region.slug}>
                        <h3>{section.region.label}</h3>
                        {section.groups.map((group) => (
                          <div className="gallery-city-group" key={group.slug}>
                            <div className="section-head gallery-city-head">
                              <h3>{group.label}</h3>
                              <span className="muted">{group.photos.length}장</span>
                            </div>
                            <GalleryManageCardList
                              photos={group.photos}
                              allowCatalogDelete={supervisor}
                              canManage={(photo) => canEditGallery(photo, nav.user)}
                              onOpen={(photo) => openSlide(photo.id, group.slug)}
                              onEdit={startEdit}
                              onRemove={removePhoto}
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </section>
                )
              })
            : null}
          {nav.market === 'kr'
            ? cityGroups
                .filter((group) => !krAdminRegionOfSlug(group.slug))
                .map((group) => (
                  <div className="gallery-city-group" key={`rest-${group.slug}`}>
                    <div className="section-head gallery-city-head">
                      <h3>{group.label}</h3>
                      <span className="muted">{group.photos.length}장</span>
                    </div>
                    <GalleryManageCardList
                      photos={group.photos}
                      allowCatalogDelete={supervisor}
                      canManage={(photo) => canEditGallery(photo, nav.user)}
                      onOpen={(photo) => openSlide(photo.id, group.slug)}
                      onEdit={startEdit}
                      onRemove={removePhoto}
                    />
                  </div>
                ))
            : cityGroups.map((group) => (
                <div className="gallery-city-group" key={group.slug}>
                  <div className="section-head gallery-city-head">
                    <h3>{group.label}</h3>
                    <span className="muted">{group.photos.length}장</span>
                  </div>
                  <GalleryManageCardList
                    photos={group.photos}
                    allowCatalogDelete={supervisor}
                    canManage={(photo) => canEditGallery(photo, nav.user)}
                    onOpen={(photo) => openSlide(photo.id, group.slug)}
                    onEdit={startEdit}
                    onRemove={removePhoto}
                  />
                </div>
              ))}
        </section>
      )}

      {editing && nav.user ? (
        <GalleryEditModal
          photo={editing}
          photos={photos}
          user={nav.user}
          market={nav.market}
          catalogMode={Boolean(editing.catalog && supervisor)}
          onClose={() => setEditing(null)}
          onSaved={() => void refreshPhotos()}
        />
      ) : null}
    </PageShell>
  )
}
