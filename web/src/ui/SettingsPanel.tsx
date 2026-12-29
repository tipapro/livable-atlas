import { useState, type CSSProperties } from 'react'
import type { Manifest } from '../data/format'
import { useT } from '../i18n'
import { FACTORS, GROUPS, isAvailable, type Group } from '../scoring/factors'
import type { PointSample } from '../scoring/score'
import { useAtlasStore } from '../state/store'
import Presets from './Presets'
import FactorRow from './FactorRow'
import { GroupIcon, IconChevron } from './icons'
import styles from './SettingsPanel.module.css'

export default function SettingsPanel({ manifest, reference }: { manifest: Manifest; reference: PointSample | null }) {
  const t = useT()
  const groups = useAtlasStore(s => s.groups)
  const factors = useAtlasStore(s => s.factors)
  const strength = useAtlasStore(s => s.strength)
  const { setGroup, setStrength } = useAtlasStore.getState()
  const [open, setOpen] = useState<Partial<Record<Group, boolean>>>({})
  const enabled = FACTORS.some(f => groups[f.group] && factors[f.id].weight && isAvailable(f.id, manifest))

  return (
    <>
      <Presets />
      <h2 className={styles.title}>{t('ui.priorities')}</h2>
      <p className={styles.desc}>{t('ui.weightHelp')}</p>
      {!enabled && <p role="status" className={styles.warning}>{t('ui.weightEmpty')}</p>}
      {GROUPS.map(g => (
        <section key={g} className={styles.section}>
          <div className={styles.group}>
            <h3>
              <button type="button" aria-expanded={!!open[g]} onClick={() => setOpen({ ...open, [g]: !open[g] })}>
                <span className={styles[g]}><GroupIcon group={g} /></span>
                {t(`group.${g}`)}
                <IconChevron style={{ transform: open[g] ? 'rotate(180deg)' : undefined }} />
              </button>
            </h3>
            <input
              type="range"
              aria-label={`${t(`group.${g}`)} — ${t('ui.aria.groupWeight')}`}
              min={0}
              max={5}
              step={0.5}
              value={groups[g]}
              style={{ '--fill': `${groups[g] * 20}%` } as CSSProperties}
              onChange={e => setGroup(g, e.target.valueAsNumber)}
            />
            <output>{groups[g]}</output>
          </div>
          {open[g] && FACTORS.filter(f => f.group === g).map(def => (
            <FactorRow key={def.id} def={def} available={isAvailable(def.id, manifest)} refValue={reference?.factors[def.id]?.value ?? null} />
          ))}
        </section>
      ))}
      <div className={styles.penalty}>
        <label className={styles.strength}>
          {t('ui.strength')}
          <input type="range" aria-label={t('ui.strength')} min={0} max={1} step={0.05} value={strength} style={{ '--fill': `${strength * 100}%` } as CSSProperties} onChange={e => setStrength(e.target.valueAsNumber)} />
          <output>{strength}</output>
        </label>
        <p className={styles.desc}>{t('ui.keyHelp')}</p>
      </div>
    </>
  )
}
