import type { Field } from '../components/ApiForm'

/** Common settings for a mobile number input: numeric keypad and autofill. */
export const phoneField = (label: string): Field => ({ name: 'phone', label, type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', maxLength: 14 })
