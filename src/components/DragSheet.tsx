import { useState, type ReactNode } from 'react'
import { useLang } from '../lib/i18n'

/** A long form. On phones it is a bottom sheet: drag or tap the handle to lower and raise it. Wider screens show a normal card. */
export function DragSheet({ children }: { children: ReactNode }) {
  const { t } = useLang()
  const [open, setOpen] = useState(true)
  const [drag, setDrag] = useState<{ from: number; base: number; by: number }>()
  const [moved, setMoved] = useState(false)
  const release = () => {
    if (drag && Math.abs(drag.by) > 60) setOpen(drag.by < 0)
    setDrag(undefined)
  }
  return <div className={`center-page sheet ${open ? '' : 'lowered'}`} style={drag && { transform: `translateY(${Math.max(0, drag.base + drag.by)}px)`, transition: 'none' }}>
    <button type="button" className="sheet-handle" aria-expanded={open} aria-label={t('Raise or lower the form', 'फारम माथि वा तल गर्नुहोस्')}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setMoved(false); setDrag({ from: e.clientY, base: open ? 0 : e.currentTarget.parentElement!.offsetHeight - 72, by: 0 }) }}
      onPointerMove={e => { if (!drag) return; const by = e.clientY - drag.from; if (Math.abs(by) > 6) setMoved(true); setDrag({ ...drag, by }) }}
      onPointerUp={release} onPointerCancel={release}
      onClick={() => { if (!moved) setOpen(o => !o); setMoved(false) }} />
    <div className="sheet-body" inert={!open}>{children}</div>
  </div>
}
