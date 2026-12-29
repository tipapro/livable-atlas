import { type CanvasSource, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import { flatIndex } from '../data/format'
import type { Scored } from '../worker/protocol'
import type { Bounds } from '../data/cities'
import { useT } from '../i18n'
import { MERCATOR_COORDS } from '../render/paint'
import { IconGlobe } from '../ui/icons'
import { MOBILE } from '../ui/useMedia'
import styles from '../App.module.css'

// Vite's dep pre-bundling breaks maplibre's default worker URL, so point it at the shipped worker file.
setWorkerUrl(workerUrl)

function worldView(container: HTMLElement) {
  const mobile = matchMedia(MOBILE).matches
  const side = mobile ? 0 : parseFloat(getComputedStyle(container).getPropertyValue('--side-width')) + 12
  const span = Math.max(container.clientHeight, (container.clientWidth - side) * 1.08)
  // Centre the world in the free space without persistent padding that would shift map clicks.
  const zoom = mobile ? 1.5 : Math.log2(span / 512)
  return { center: [-180 * side / span, 30] as [number, number], zoom, bearing: 0, pitch: 0 }
}

interface Props {
  result: Scored | null
  onClick(lat: number, lon: number): void
  marker: { lat: number; lon: number } | null
  focus: { lat: number; lon: number; key: number } | null // fly there whenever key changes
  onBounds(bounds: Bounds): void
  onBasemap(failed: boolean): void // true on a MapLibre error before load, false once it loads
}

export default function MapView({ result, onClick, marker, focus, onBasemap, onBounds }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibre | null>(null)
  const [canvas] = useState(() => document.createElement('canvas'))
  const [hover, setHover] = useState<{ x: number; y: number; flat: number } | null>(null)
  const score = hover && result?.grid?.[hover.flat]
  const onClickRef = useRef(onClick)
  onClickRef.current = onClick
  const onBasemapRef = useRef(onBasemap)
  onBasemapRef.current = onBasemap
  const t = useT()
  const [loaded, setLoaded] = useState(false)
  const [tiles, setTiles] = useState(false) // tiles or the style are being fetched
  const [failed, setFailed] = useState(false) // the basemap error is shown instead of the chip

  useEffect(() => {
    const m = new MapLibre({
      container: container.current!,
      style: 'https://tiles.openfreemap.org/styles/positron',
      ...worldView(container.current!),
      renderWorldCopies: true,
      attributionControl: { compact: true },
      canvasContextAttributes: { preserveDrawingBuffer: import.meta.env.DEV }, // lets the e2e read pixels back
    })
    map.current = m
    if (import.meta.env.DEV) Object.assign(window, { __map: m }) // e2e hook
    const reportBounds = () => {
      const b = m.getBounds()
      onBounds({ west: b.getWest(), east: b.getEast(), north: b.getNorth(), south: b.getSouth() })
    }
    reportBounds()
    m.on('moveend', reportBounds)
    let ready = false
    let fallback = false
    m.on('error', () => {
      if (ready || fallback) return
      // Only a missing style needs replacing. A failed tile can recover on its own.
      if (!m.getStyle()) {
        fallback = true
        m.setStyle({ version: 8, sources: {}, layers: [] }, { diff: false })
      }
      setFailed(true)
      onBasemapRef.current(true)
    })
    m.on('load', () => {
      ready = true
      setFailed(fallback)
      if (!fallback) onBasemapRef.current(false)
      // Mobile: start the attribution collapsed, as MapLibre does after the first drag; expanded it covers the dock.
      if (matchMedia(MOBILE).matches) m.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show')
      const water = m.getStyle().layers.find(l => l.type === 'fill' && l.id === 'water')
      if (water) m.setPaintProperty(water.id, 'fill-color', getComputedStyle(m.getContainer()).getPropertyValue('--c-water').trim())
      const firstSymbol = m.getStyle().layers.find(l => l.type === 'symbol')?.id
      m.addSource('score', { type: 'canvas', canvas, coordinates: MERCATOR_COORDS, animate: false })
      m.addLayer(
        { id: 'score', type: 'raster', source: 'score', paint: { 'raster-opacity': 0.75, 'raster-resampling': 'nearest' } },
        firstSymbol,
      )
      setLoaded(true)
    })
    m.on('dataloading', () => setTiles(true))
    m.on('idle', () => setTiles(false))
    m.on('click', e => {
      const { lat, lng } = e.lngLat.wrap() // a click on a world copy still means the same cell
      onClickRef.current(lat, lng)
      if (matchMedia(MOBILE).matches) {
        if (e.point.y >= innerHeight / 2) m.panBy([0, e.point.y - innerHeight / 4])
      } else {
        const card = parseFloat(getComputedStyle(m.getContainer()).getPropertyValue('--card-w'))
        const edge = m.getContainer().clientWidth - card
        if (e.point.x > edge - 56) m.panBy([e.point.x - edge + 120, 0])
      }
    })
    return () => {
      m.remove()
      map.current = null
      setLoaded(false)
    }
  }, [canvas, onBounds])

  useEffect(() => {
    const m = map.current
    if (!loaded || !m || !result) return
    if (canvas.width !== result.size || canvas.height !== result.size) canvas.width = canvas.height = result.size
    canvas.getContext('2d')!.putImageData(new ImageData(result.pixels as Uint8ClampedArray<ArrayBuffer>, result.size, result.size), 0, 0)
    // An animate:false canvas source only re-reads the canvas while playing; pause again after one frame.
    const source = m.getSource<CanvasSource>('score')!
    source.play()
    m.once('render', () => source.pause())
  }, [canvas, result, loaded])

  useEffect(() => {
    // Mobile: the city lands in the middle of the map left above the half-height sheet. offset does not persist, unlike padding.
    if (!focus || !map.current) return
    const style = getComputedStyle(map.current.getContainer())
    const width = (name: string) => parseFloat(style.getPropertyValue(name))
    const offset = (width('--side-width') - width('--card-w')) / 2
    map.current.flyTo({ center: [focus.lon, focus.lat], zoom: 7, offset: matchMedia(MOBILE).matches ? [0, -innerHeight * 0.25] : [offset, 0] })
  }, [focus])

  useEffect(() => {
    const m = map.current
    if (!m || !result?.grid || !matchMedia('(any-hover: hover)').matches) return
    const clear = () => setHover(null)
    const move = m.on('mousemove', e => {
      if (m.isMoving() || e.originalEvent.buttons) return
      const { lat, lng } = e.lngLat.wrap()
      setHover({ x: e.point.x, y: e.point.y, flat: flatIndex(lat, lng) })
    })
    m.on('movestart', clear)
    m.on('mouseout', clear)
    m.on('click', clear)
    return () => {
      move.unsubscribe()
      m.off('movestart', clear)
      m.off('mouseout', clear)
      m.off('click', clear)
      clear()
    }
  }, [!!result?.grid])

  const pin = useRef<Marker | null>(null)
  useEffect(() => {
    const m = map.current
    if (!m || !marker) return void pin.current?.remove()
    pin.current ??= new Marker({ color: getComputedStyle(m.getContainer()).getPropertyValue('--c-accent-hover').trim() })
    pin.current.setLngLat([marker.lon, marker.lat]).addTo(m)
  }, [marker, loaded])
  useEffect(() => () => void pin.current?.remove(), [])

  return (
    <>
      <div ref={container} className={styles.map} />
      {hover && score != null && score <= 100 && (
        <div className={styles.preview} data-testid="score-preview" aria-hidden="true"
          style={{ left: Math.min(innerWidth - 54, Math.max(54, hover.x)), top: hover.y < 110 ? hover.y + 22 : hover.y - 52 }}>
          {t('ui.score')} <strong>{score}</strong>
        </div>
      )}
      <div className={`${styles.navigation} ${marker ? styles.shifted : ''}`}>
        <button type="button" aria-label={t('ui.zoomIn')} title={t('ui.zoomIn')} onClick={() => map.current?.zoomIn()}>+</button>
        <button type="button" aria-label={t('ui.zoomOut')} title={t('ui.zoomOut')} onClick={() => map.current?.zoomOut()}>−</button>
        <button type="button" aria-label={t('ui.worldView')} title={t('ui.worldView')} onClick={() => map.current?.easeTo(worldView(container.current!))}><IconGlobe /></button>
      </div>
      {!loaded && !failed && <div className={styles.mapChip} data-testid="map-loading">{t('ui.loadingMap')}</div>}
      {loaded && tiles && <div className={styles.spinner} data-testid="tiles-spinner" aria-hidden="true" />}
    </>
  )
}
