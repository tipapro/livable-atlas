import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flatIndex, type City, type CountryName } from '../data/format'
import { nearestCity } from '../data/cities'
import { useT } from '../i18n'
import { scoreColor } from '../render/paint'
import { breakdown } from '../scoring/breakdown'
import type { MonthlyVar } from '../scoring/modes'
import { FACTORS, type FactorId } from '../scoring/factors'
import { MAX_PINNED, useAtlasStore } from '../state/store'
import type { PointDetail } from '../worker/protocol'
import ComfortCalendar from './ComfortCalendar'
import ClimateChart, { PREC, TMAX, TMIN } from './ClimateChart'
import { coordsLabel, fmt, monthNames, unitLabel } from './format'
import { IconClose, IconCompare } from './icons'
import { MOBILE, NARROW } from './useMedia'
import styles from './PointCard.module.css'

interface Props {
  point: { lat: number; lon: number }
  detail: PointDetail | null | undefined // undefined = loading, null = no land cell
  cities: City[]
  countries: [string, CountryName][]
  tone: number[] | null // equalised palette of the score map; the badge follows the map colour
  onClose(): void
}

const SHORT = 5 // breakdown rows shown before "Show all"
// Escape in a text field belongs to the field.
const editable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || (el instanceof HTMLInputElement && !/^(button|checkbox|radio|range|submit|reset)$/.test(el.type)) || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)
const UNIT = Object.fromEntries(FACTORS.map(d => [d.id, d.unit]))

function LayerValue({ detail }: { detail: PointDetail }) {
  const t = useT()
  const locale = useAtlasStore(s => s.locale)
  const mode = useAtlasStore(s => s.mapMode)
  const month = useAtlasStore(s => s.month)
  if (mode === 'score') return null
  const [kind, id] = mode.split(':')
  const monthly = kind === 'monthly'
  const value = monthly ? detail.monthly[id as MonthlyVar]?.[month - 1] : detail.sample.factors[id as FactorId]?.value
  const name = monthly ? `${t(`ui.monthly.${id as MonthlyVar}`)} · ${monthNames(locale)[month - 1]}` : t(`factor.${id as FactorId}`)
  const unit = monthly ? (id === 'prec' ? 'mm' : '°C') : UNIT[id]
  return (
    <div className={styles.layer} data-testid="layer-value">
      {name}
      <strong>{value != null && Number.isFinite(value) ? `${fmt(value)} ${unitLabel(locale, unit)}` : t('ui.noData')}</strong>
    </div>
  )
}

export default function PointCard({ point, detail, cities, countries, tone, onClose }: Props) {
  const t = useT()
  const locale = useAtlasStore(s => s.locale)
  const factors = useAtlasStore(s => s.factors)
  const city = useMemo(() => nearestCity(cities, point.lat, point.lon), [cities, point.lat, point.lon])
  const card = useRef<HTMLElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // At tablet widths the rail replaces the focused city or comparison button.
    if (document.activeElement === document.body && matchMedia(NARROW).matches && !matchMedia(MOBILE).matches) closeButton.current?.focus()
  }, [])
  // SidePanel handles mobile focus, including when the sheet covers the map.
  const close = useCallback(() => {
    const at = document.activeElement
    onClose()
    if (!matchMedia(MOBILE).matches && (!at || at === document.body || card.current?.contains(at))) document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus()
  }, [onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !editable(e.target) && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])
  const local = (n: { name: string; nameRu: string | null }) => (locale === 'ru' && n.nameRu) || n.name

  const coords = coordsLabel(point.lat, point.lon, t('ui.compass'))
  const pinned = useAtlasStore(s => s.pinned)
  const { pin, unpin } = useAtlasStore.getState()
  const index = pinned.findIndex(q => flatIndex(q.lat, q.lon) === flatIndex(point.lat, point.lon))
  const inWorld = Math.abs(point.lat) <= 90 // clicks arrive wrapped, so only a click beyond the poles has no nearest city
  const c = inWorld ? cities[city.index] : undefined
  const country = detail?.country == null ? null : countries[detail.country]
  const cellCountry = country && local(country[1])
  const cityCountry = c && city.km <= 0.1 ? new Intl.DisplayNames(locale, { type: 'region' }).of(c[2]) : null
  const mode = useAtlasStore(s => s.mapMode)
  const setMapMode = useAtlasStore(s => s.setMapMode)
  const score = detail?.sample.score ?? 255

  const [showMonths, setShowMonths] = useState(false)
  const [all, setAll] = useState(false)
  const rows = detail ? breakdown(detail.sample, factors) : []
  const shown = all ? rows : rows.slice(0, SHORT)
  const hasScore = score <= 100
  const shade = hasScore && tone ? tone[score] : score
  const isPinned = index >= 0
  const full = !isPinned && pinned.length >= MAX_PINNED

  return (
    <aside ref={card} className={styles.card} data-testid="point-card" aria-label={t('ui.pointDetails')}>
      <div className={styles.head}>
        {detail === undefined ? (
          <span className={styles.badge} aria-hidden="true">…</span>
        ) : (
          <span
            className={`${styles.badge} ${hasScore ? (shade >= 50 ? styles.onLight : styles.onDark) : ''}`}
            style={hasScore ? { background: scoreColor(shade) } : undefined}
            data-testid="card-score"
            title={t('ui.score')}
          >
            {hasScore ? score : t('ui.noData')}
          </span>
        )}
        <div className={styles.place}>
          {c && (
            <strong>{local({ name: c[0], nameRu: c[1] })}{city.km > 0.1 && ` · ${fmt(city.km)} ${unitLabel(locale, 'km')}`}</strong>
          )}
          <span>{cityCountry ?? cellCountry}</span>
          <small>{coords}</small>
        </div>
        <button ref={closeButton} type="button" className="icon-btn" aria-label={t('ui.close')} onClick={close}><IconClose /></button>
      </div>
      <button
        type="button"
        className={isPinned ? styles.pinned : 'btn-primary'}
        disabled={!isPinned && (!hasScore || full)}
        aria-pressed={isPinned}
        onClick={() => isPinned ? unpin(index) : pin(point)}
      >
        {isPinned ? <IconClose /> : <IconCompare />}{isPinned ? t('ui.compareRemove') : full && hasScore ? t('ui.compareFull') : t('ui.compareAdd')}
      </button>
      {cityCountry && cellCountry && cityCountry !== cellCountry && <p>{t('ui.gridCountry')} {cellCountry}</p>}
      {detail === null && <p>{t('ui.ocean')}</p>}
      {detail === undefined && <p role="status">{t('ui.loading')}</p>}
      {detail && (
        <>
          <LayerValue detail={detail} />
          <ComfortCalendar monthly={detail.monthly} />
          <h3>{t('ui.breakdown')}</h3>
          <p>{t('ui.lossHelp')}</p>
          <table className={styles.table}>
            <thead>
              <tr><th>{t('ui.factor')}</th><th>{t('ui.value')}</th><th>{t('ui.score')}</th><th>{t('ui.lost')}</th></tr>
            </thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.id}>
                  <td>
                    <button type="button" className={styles.factor} title={t(`desc.${r.id}`)}
                      aria-label={`${t('ui.mapFactor')}: ${t(`factor.${r.id}`)}${r.key ? ', ' + t('ui.critical') : ''}`}
                      aria-pressed={mode === `factor:${r.id}`}
                      onClick={() => setMapMode(mode === `factor:${r.id}` ? 'score' : `factor:${r.id}`)}>
                      {t(`factor.${r.id}`)}
                      {r.key && <small className={styles.keyTag}> {t('ui.keyTag')}</small>}
                    </button>
                  </td>
                  <td>{fmt(r.value)} {unitLabel(locale, UNIT[r.id])}</td>
                  <td>
                    <span className={styles.bar} aria-hidden="true">
                      <span style={{ width: `${r.s * 100}%` }} />
                    </span>
                    {Math.round(r.s * 100)}
                  </td>
                  <td className={r.lost ? styles.loss : undefined}>{r.lost ? `−${r.lost}` : 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > SHORT && (
            <button type="button" className={`btn-ghost ${styles.toggle}`} aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? t('ui.showLess') : t('ui.showAll').replace('{n}', String(rows.length))}
            </button>
          )}
          <h3>{t('ui.monthlyClimate')}</h3>
          <ClimateChart monthly={detail.monthly} />
          <div className={styles.legend}>
            <span><i style={{ background: TMAX }} />{t('ui.monthly.tmax')}</span>
            <span><i style={{ background: TMIN }} />{t('ui.monthly.tmin')}</span>
            {detail.monthly.prec && <span><i style={{ background: PREC }} />{t('ui.monthly.prec')}</span>}
          </div>
          <button type="button" className={`btn-ghost ${styles.toggle}`} aria-expanded={showMonths} onClick={() => setShowMonths(!showMonths)}>
            {t('ui.monthValues')}
          </button>
          {showMonths && (
            <table className={styles.months} aria-label={t('ui.monthValues')}>
              <thead>
                <tr>
                  <th>{t('ui.month')}</th>
                  <th>{t('ui.monthly.tmax')}</th>
                  <th>{t('ui.monthly.tmin')}</th>
                  {detail.monthly.prec && <th>{t('ui.monthly.prec')}</th>}
                </tr>
              </thead>
              <tbody>
                {monthNames(locale).map((name, i) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {(['tmax', 'tmin', 'prec'] as const).map(id => {
                      const v = detail.monthly[id]?.[i]
                      if (v == null) return null
                      return <td key={id}>{Number.isFinite(v) ? `${fmt(v)} ${id === 'prec' ? unitLabel(locale, 'mm') : '°C'}` : '—'}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </aside>
  )
}
