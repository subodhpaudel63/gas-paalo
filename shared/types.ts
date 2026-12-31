export type Lang = 'en' | 'ne'
export type Status = 'WAITING' | 'OFFERED' | 'COLLECTED' | 'EXPIRED' | 'CANCELLED'
export interface Totals { received: number; offered: number; collected: number; waiting: number }
export interface Dealer extends Totals { id: number; name: string; area: string; lat: number | null; lng: number | null }
/** What the public board may show. Counts and place only: never a household, phone or code. */
export interface BoardDealer { id: number; name: string; area: string; lat: number | null; lng: number | null; received: number; collected: number; offered: number; available: number; waiting: number }
export interface Board { dealers: BoardDealer[]; updatedAt: number }
export interface RequestView { status: Status; position: number | null; code: string | null; expiresAt: number | null; dealerName: string; joinAfter: number | null }
export interface QueueRow { id: number; name: string; phone: string; status: Status; createdAt: number; expiresAt: number | null }
export interface DealerQueue { dealer: Dealer; rows: QueueRow[]; smsEnabled: boolean
  phone: string; expired: number; demo: boolean
  stock: { id: number; quantity: number; createdAt: number }[]
  messages: { id: number; requestId: number; body: string; createdAt: number; sentAt: number | null; attempts: number; error: string | null
    kind: 'joined' | 'near' | 'offered' | 'reminder' | 'expired' | 'collected'; name: string; stale: number
  }[]
}

export function normalizePhone(input: string) {
  const digits = input.replace(/[०-९]/g, n => String(n.charCodeAt(0) - 0x966)).replace(/[\s()-]/g, '')
  return digits.replace(/^(\+977|00977|977)(?=\d{10}$)/, '')
}
export const isPhone = (phone: string) => /^9[678]\d{8}$/.test(phone)

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ')
const twoLetters = /\p{L}.*\p{L}/u
/** A person: letters (any script, with vowel signs), spaces, dot, apostrophe, hyphen. */
export const isPersonName = (s: string) => { const v = tidy(s); return v.length <= 80 && twoLetters.test(v) && /^[\p{L}\p{M}\p{Join_Control} .'-]+$/u.test(v) }
/** A shop may also use digits and & , ( ) / but still needs letters. */
export const isShopName = (s: string) => { const v = tidy(s); return v.length <= 100 && twoLetters.test(v) && /^[\p{L}\p{M}\p{N}\p{Join_Control} .,'&()/-]+$/u.test(v) }
