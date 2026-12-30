import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'

const clean = (raw: string) => raw.replace(/[०-९]/g, n => String(n.charCodeAt(0) - 0x966)).replace(/\D/g, '').slice(0, 6)

/** Six boxes drawn over one real input, so paste, autofill and screen readers work as usual. */
export function CodeInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')
  useEffect(() => {
    const form = input.current?.form
    const clear = () => setValue('')
    form?.addEventListener('reset', clear)
    return () => form?.removeEventListener('reset', clear)
  }, [])
  return <span className="code-input">
    <input {...props} ref={input} inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" onInput={e => { e.currentTarget.value = clean(e.currentTarget.value); setValue(e.currentTarget.value) }} />
    {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden="true" className={`code-box ${value[i] ? 'filled' : ''} ${i === Math.min(value.length, 5) ? 'next' : ''}`}>{value[i]}</span>)}
  </span>
}
