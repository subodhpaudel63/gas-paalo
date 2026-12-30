import { createContext, useContext } from 'react'
import type { Cue } from './sound'

export type ToastTone = 'success' | 'error' | 'info'

/** Shows a message and plays the sound for its tone, or the given cue. */
export const ToastContext = createContext<(message: string, tone?: ToastTone, cue?: Cue) => void>(() => {})
export const useToast = () => useContext(ToastContext)
