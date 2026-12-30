import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useLang } from '../lib/i18n'

/** A button that opens a form in a popup. The form is rebuilt each time, so old errors do not linger. */
export function FormDialog({ label, className, children }: { label: string; className: string; children: (close: () => void) => ReactNode }) {
  const { t } = useLang()
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  useEffect(() => { if (open) box.current?.showModal(); else box.current?.close() }, [open])
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
    <dialog ref={box} className="form-dialog" aria-labelledby={id} onClose={close}>
      <header><h2 id={id}>{label}</h2><button type="button" className="icon-button" aria-label={t('Close', 'बन्द गर्नुहोस्')} onClick={close}><X size={18} aria-hidden="true" /></button></header>
      {open && children(close)}
    </dialog>
  </>
}
