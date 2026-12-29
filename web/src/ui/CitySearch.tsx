import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { exactName, searchCities } from '../data/cities'
import type { City } from '../data/format'
import { useT } from '../i18n'
import { useAtlasStore } from '../state/store'
import { IconClose, IconSearch } from './icons'
import styles from './TopBar.module.css'

export default function CitySearch({ cities, scores, onSelect }: { cities: City[]; scores: Uint8Array | null; onSelect(city: number): void }) {
  const t = useT()
  const locale = useAtlasStore(s => s.locale)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1) // index into results; -1 = none highlighted
  const [dismissed, setDismissed] = useState(false) // Escape hides the list until the next keystroke
  const results = useMemo(() => searchCities(cities, query), [cities, query])
  const open = results.length > 0 && !dismissed
  const regions = useMemo(() => new Intl.DisplayNames(locale, { type: 'region' }), [locale])
  const name = (i: number) => (locale === 'ru' && cities[i][1]) || cities[i][0]

  useEffect(() => {
    if (active >= 0) document.getElementById(`search-option-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, results])

  const clear = () => {
    setQuery('')
    setActive(-1)
    input.current?.focus()
  }
  const pick = (i: number) => {
    clear()
    onSelect(i)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') {
      e.stopPropagation() // the open point card must not close
      setDismissed(true)
      setActive(-1)
    } else if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const n = results.length
      setActive(a => (e.key === 'ArrowDown' ? (a + 1) % n : (a <= 0 ? n : a) - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && active >= 0) pick(results[active])
      else if (open && exactName(cities[results[0]], query)) pick(results[0])
    }
  }

  return (
    <div className={styles.search}>
      <IconSearch className={styles.searchIcon} />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={t('ui.search')}
        aria-expanded={open}
        aria-controls="search-results"
        aria-activedescendant={open && active >= 0 ? `search-option-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={t('ui.search')}
        value={query}
        onChange={e => {
          setQuery(e.target.value)
          setActive(-1)
          setDismissed(false)
        }}
        onFocus={() => setDismissed(false)}
        onKeyDown={onKey}
        onBlur={() => {
          setDismissed(true) // the list closes when focus leaves; option mousedown is prevented, so picking still works
          setActive(-1)
        }}
      />
      {query && <button type="button" className={`icon-btn ${styles.clear}`} aria-label={t('ui.clearSearch')} onClick={clear}><IconClose /></button>}
      {query.trim() && !dismissed && !results.length && <p className={styles.results}>{cities.length ? t('ui.noSearch') : t('ui.loading')}</p>}
      <ul role="listbox" id="search-results" aria-label={t('ui.searchResults')} data-testid="search-results" className={styles.results} hidden={!open}>
        {open &&
          results.map((i, k) => (
            // mousedown would blur the input before the click lands
            <li key={i} id={`search-option-${k}`} role="option" aria-selected={k === active} onMouseDown={e => e.preventDefault()} onClick={() => pick(i)}>
              <span>{name(i)}
                <small>{regions.of(cities[i][2])} · {cities[i][5].toLocaleString(locale)}</small>
              </span>
              {scores && <strong>{scores[i] <= 100 ? scores[i] : '—'}</strong>}
            </li>
          ))}
      </ul>
      <div className="sr" aria-live="polite">
        {query.trim() && !dismissed ? t('ui.resultsCount').replace('{n}', String(results.length)) : ''}
      </div>
    </div>
  )
}
