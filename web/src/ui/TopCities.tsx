import { useMemo } from 'react'
import { DEFAULT_FILTER, topCities, type Bounds, type CityFilter } from '../data/cities'
import { flatIndex, type City } from '../data/format'
import { useT } from '../i18n'
import { IconCompare } from './icons'
import { MAX_PINNED, useAtlasStore } from '../state/store'
import styles from './SidePanel.module.css'

interface Props {
  cities: City[]
  scores: Uint8Array | null
  bounds?: Bounds
  localOnly: boolean
  onLocal(on: boolean): void
  filter: CityFilter
  onFilter(filter: CityFilter): void
  onSelect(city: number): void
}

export default function TopCities({ cities, scores, bounds, localOnly, onLocal, filter, onFilter, onSelect }: Props) {
  const t = useT()
  const locale = useAtlasStore(s => s.locale)
  const countries = useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: 'region' })
    return [...new Set(cities.map(c => c[2]))].map(code => ({ code, name: names.of(code) ?? code }))
      .sort((a, b) => a.name.localeCompare(b.name, locale))
  }, [cities, locale])
  const pinned = useAtlasStore(s => s.pinned)
  const { pin, unpin } = useAtlasStore.getState()
  const top = scores ? topCities(cities, scores, filter, localOnly ? bounds : undefined) : []
  return (
    <>
      <h2 className={styles.heading}>{t('ui.topCities')}</h2>
      <p className={styles.help}>{t('ui.rankHelp')}</p>
      <div className={styles.filters}>
        <label>{t('ui.country')}
          <select value={filter.country} onChange={e => onFilter({ ...filter, country: e.target.value })}>
            <option value="">{t('ui.world')}</option>
            {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label>{t('ui.population')}
          <select value={filter.population} onChange={e => onFilter({ ...filter, population: Number(e.target.value) })}>
            {[0, 100000, 500000, 1000000].map(n => <option key={n} value={n}>{n ? `${n.toLocaleString(locale)}+` : t('ui.anySize')}</option>)}
          </select>
        </label>
      </div>
      <div className={styles.area}>
        <label><input type="checkbox" checked={localOnly} disabled={!bounds} onChange={e => onLocal(e.target.checked)} />{t('ui.area')}</label>
        {!filter.country && <label>
          <input type="checkbox" checked={!!filter.onePerCountry} onChange={e => onFilter({ ...filter, onePerCountry: e.target.checked })} />
          {t('ui.onePerCountry')}
        </label>}
        {(localOnly || filter.country || filter.onePerCountry || filter.population !== DEFAULT_FILTER.population) && (
          <button type="button" className="btn-ghost" onClick={() => { onLocal(false); onFilter(DEFAULT_FILTER) }}>{t('ui.resetFilters')}</button>
        )}
      </div>
      {!top.length && <p role="status">{scores ? t('ui.noCities') : t('ui.loading')}</p>}
      <ol className={styles.top} aria-label={t('ui.topCities')} data-testid="top-list">
        {top.map(i => {
          const [name, ru, code, lat, lon, population] = cities[i]
          const label = (locale === 'ru' && ru) || name
          const index = pinned.findIndex(p => flatIndex(p.lat, p.lon) === flatIndex(lat, lon))
          const full = index < 0 && pinned.length >= MAX_PINNED
          const action = t(index >= 0 ? 'ui.remove' : full ? 'ui.compareFull' : 'ui.compareAdd')
          return (
            <li key={i}>
              <button type="button" className="btn-ghost" onClick={() => onSelect(i)}>
                <span>{label}
                  <small>{code} · {population.toLocaleString(locale)}</small>
                </span>
                <strong>{scores![i]}</strong>
              </button>
              <button type="button" className="icon-btn" title={action} aria-label={`${action}: ${label}`}
                aria-pressed={index >= 0} disabled={full} onClick={() => index >= 0 ? unpin(index) : pin({ lat, lon })}>
                <IconCompare />
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}
