import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { useLang } from '../lib/i18n'
import { play, type Cue } from '../lib/sound'
import { ToastContext, type ToastTone } from '../lib/toast'

interface Item { id: number; message: string; tone: ToastTone }
const icons = { success: CircleCheck, error: CircleAlert, info: Info }

/** Closes by itself. Errors stay longer, and the timer waits while the toast is hovered or focused. */
function Toast({ item, onClose }: { item: Item; onClose: (id: number) => void }) {
  const { t } = useLang()
  const [held, setHeld] = useState(false)
  const Icon = icons[item.tone]
  useEffect(() => {
    if (held) return
    const timer = setTimeout(() => onClose(item.id), item.tone === 'error' ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [held, item, onClose])
  return <div className={`toast ${item.tone}`} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
    <Icon size={19} aria-hidden="true" />
    <p>{item.message}</p>
    <button type="button" aria-label={t('Close', 'बन्द गर्नुहोस्')} onClick={() => onClose(item.id)}><X size={20} aria-hidden="true" /></button>
  </div>
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const lastId = useRef(0)
  const close = useCallback((id: number) => setItems(list => list.filter(i => i.id !== id)), [])
  const show = useCallback((message: string, tone: ToastTone = 'success', cue: Cue = tone) => {
    play(cue)
    const id = ++lastId.current
    // The same message is not stacked twice, and at most three are on screen.
    setItems(list => [...list.filter(i => i.message !== message), { id, message, tone }].slice(-3))
  }, [])
  return <ToastContext.Provider value={show}>
    {children}
    <div className="toasts" aria-live="polite">{items.map(i => <Toast key={i.id} item={i} onClose={close} />)}</div>
  </ToastContext.Provider>
}
