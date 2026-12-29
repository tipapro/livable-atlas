import { useT } from '../i18n'
import { comfortable } from '../scoring/score'
import { useAtlasStore } from '../state/store'
import type { PointDetail } from '../worker/protocol'
import { fmt, monthNames } from './format'
import styles from './PointCard.module.css'

export default function ComfortCalendar({ monthly }: { monthly: PointDetail['monthly'] }) {
  const t = useT()
  const locale = useAtlasStore(s => s.locale)
  const comfort = useAtlasStore(s => s.comfort)
  const selected = useAtlasStore(s => s.month) - 1
  const setMonth = useAtlasStore(s => s.setMonth)
  const { tmax, tmin, tdew } = monthly
  // The model skips the whole factor if any input month is missing.
  if (![tmax, tmin, tdew].every(series => series.every(Number.isFinite))) return null
  const fits = tmax.map((hi, i) => comfortable(hi, tmin[i], tdew[i], comfort))
  const names = monthNames(locale)
  return (
    <section className={styles.calendar} role="group" aria-label={t('factor.comfort_months')}>
      <h3>{t('factor.comfort_months')} <span>{fits.filter(Boolean).length} / 12</span></h3>
      <div>
        {names.map((name, i) => (
          <button type="button" key={i} aria-pressed={i === selected} onClick={() => setMonth(i + 1)}
            className={fits[i] ? styles.comfortable : undefined}
            aria-label={name + ', ' + t(fits[i] ? 'ui.within' : 'ui.outside')}>
            {name.replace('.', '').slice(0, 3)}
            {fits[i] && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        <b>{names[selected]}</b> · {t('ui.day')} {fmt(tmax[selected])}° · {t('ui.night')} {fmt(tmin[selected])}° · {t('ui.monthly.tdew')} {fmt(tdew[selected])}°
      </p>
    </section>
  )
}
