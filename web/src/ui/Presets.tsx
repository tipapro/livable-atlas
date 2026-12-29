import { useEffect, useRef, useState } from 'react'
import { shallow } from 'zustand/shallow'
import { useT } from '../i18n'
import { FACTORS } from '../scoring/factors'
import { CALIFORNIA } from '../scoring/presets'
import { useAtlasStore, type AppState } from '../state/store'
import { IconReset, IconTrash } from './icons'
import styles from './SettingsPanel.module.css'

function isModified({ presetId, userPresets, factors, groups, comfort, strength }: AppState) {
  const base = userPresets[presetId] ?? CALIFORNIA
  return strength !== base.strength || !shallow(groups, base.groups) || !shallow(comfort, base.comfort)
    || FACTORS.some(f => !shallow(factors[f.id], base.factors[f.id]))
}

export default function Presets() {
  const t = useT()
  const presetId = useAtlasStore(s => s.presetId)
  const userPresets = useAtlasStore(s => s.userPresets)
  const modified = useAtlasStore(isModified)
  const { applyPreset, resetToPreset, savePreset, deletePreset } = useAtlasStore.getState()
  const dialog = useRef<HTMLDialogElement>(null)
  const select = useRef<HTMLSelectElement>(null)
  const [action, setAction] = useState<'save' | 'delete' | 'replace' | null>(null)
  const deleting = action === 'delete'
  const [text, setText] = useState('')
  const name = text.trim()
  const overwrite = Object.hasOwn(userPresets, name)
  const reserved = ['california', 'калифорния'].includes(name.toLowerCase()) && !overwrite
  useEffect(() => {
    if (action) dialog.current!.showModal()
  }, [action])

  return (
    <>
      <div className={styles.presetLabel}>
        {t('ui.preset')}
        {modified && <span>{t('ui.modified')}</span>}
        <button type="button" className="btn-ghost" disabled={!modified} aria-label={t('ui.reset')} onClick={resetToPreset}>
          <IconReset />{t('ui.resetShort')}
        </button>
      </div>
      <div className={styles.presets}>
        <select ref={select} aria-label={t('ui.preset')} value={presetId} onChange={e => applyPreset(e.target.value)}>
          <option value="california">{t('ui.californiaPreset')}</option>
          {Object.keys(userPresets).map(n => <option key={n} value={n} label={n}>{n}</option>)}
        </select>
        <button type="button" className="btn-primary" onClick={() => setAction('save')}>{t('ui.saveAs')}</button>
        {presetId !== 'california' && (
          <button type="button" className="icon-btn" title={t('ui.delete')} aria-label={t('ui.delete')} onClick={() => setAction('delete')}><IconTrash /></button>
        )}
      </div>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="preset-title"
        onClose={() => { setText(''); setAction(null) }}
        onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
        <form onSubmit={e => {
          e.preventDefault()
          if (action === 'save' && overwrite) {
            setAction('replace')
            dialog.current?.querySelector('button')?.focus()
            return
          }
          dialog.current!.close()
          if (deleting) {
            deletePreset(presetId)
            select.current?.focus()
          } else if (name && !reserved) savePreset(name)
        }}>
          <h2 id="preset-title" className={styles.title}>{t(deleting ? 'ui.deleteConfirm' : action === 'replace' ? 'ui.overwrite' : 'ui.saveAs')}</h2>
          {action !== 'save' ? <p>{deleting ? presetId : name}</p> : (
            <label>{t('ui.presetName')}
              <input type="text" required value={text} onChange={e => setText(e.target.value)}
                aria-invalid={reserved} aria-describedby="preset-help" />
            </label>
          )}
          <p id="preset-help" className={reserved ? styles.warning : styles.desc} aria-live="polite">
            {deleting ? t('ui.keepChanges') : reserved ? t('ui.reserved') : t('ui.localPreset')}
          </p>
          <div>
            <button type="button" onClick={() => dialog.current?.close()}>{t('ui.cancel')}</button>
            <button type="submit" className={deleting ? styles.remove : 'btn-primary'} disabled={!deleting && (!name || reserved)}>
              {t(deleting ? 'ui.delete' : action === 'replace' ? 'ui.replace' : 'ui.save')}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
