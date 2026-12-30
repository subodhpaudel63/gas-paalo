import { createContext, useContext } from 'react'
import type { Lang, Status } from '../../shared/types'

export const LangContext = createContext<{ lang: Lang; toggle: () => void }>({ lang: 'ne', toggle: () => {} })

const errors: Record<string, [string, string]> = {
  name: ['Enter a full name.', 'पूरा नाम लेख्नुहोस्।'],
  area: ['Enter the area.', 'क्षेत्र लेख्नुहोस्।'],
  phone: ['Enter a 10-digit mobile number starting 96, 97 or 98.', '९६, ९७ वा ९८ बाट सुरु हुने १० अङ्कको नम्बर लेख्नुहोस्।'],
  password: ['Use at least 8 characters.', 'कम्तीमा ८ अक्षर राख्नुहोस्।'],
  duplicate: ['This number is already in a queue.', 'यो नम्बर पहिले नै पालोमा छ।'],
  quantity: ['Enter 1 to 500 cylinders.', '१ देखि ५०० सिलिन्डर लेख्नुहोस्।'],
  wrongCode: ['Code is wrong, used or expired.', 'कोड गलत, प्रयोग भइसकेको वा म्याद सकिएको छ।'],
  credentials: ['Wrong phone or password.', 'फोन वा पासवर्ड मिलेन।'],
  pending: ['This dealer is waiting for approval.', 'यो विक्रेता स्वीकृतिको पर्खाइमा छ।'],
  exists: ['This phone is already registered.', 'यो फोन पहिले नै दर्ता छ।'],
  otp: ['Wrong or expired verification code.', 'प्रमाणीकरण कोड गलत वा म्याद सकिएको छ।'],
  sms: ['SMS is unavailable. Ask your dealer to add you.', 'SMS उपलब्ध छैन। विक्रेतालाई थप्न भन्नुहोस्।'],
  noRequest: ['No queue request found.', 'कुनै पालो भेटिएन।'],
  locked: ['Too many password tries. Wait 15 minutes.', 'धेरै पटक गलत पासवर्ड। १५ मिनेट पर्खनुहोस्।'],
  rejected: ['This registration was rejected.', 'यो दर्ता अस्वीकृत भयो।'],
  suspended: ['This dealer is suspended.', 'यो विक्रेता निलम्बित छ।'],
  admin: ['Wrong admin token.', 'एडमिन टोकन मिलेन।'],
  complaint: ['Write 10 to 500 characters.', '१० देखि ५०० अक्षर लेख्नुहोस्।'],
  complained: ['A complaint is already open.', 'एउटा गुनासो पहिले नै खुला छ।'],
  slow: ['Too many tries. Wait a minute.', 'धेरै प्रयास भयो। एक मिनेट पर्खनुहोस्।'],
}
const statuses: Record<Status, [string, string]> = {
  WAITING: ['Waiting', 'प्रतीक्षामा'], OFFERED: ['Ready for pickup', 'लिन तयार'], COLLECTED: ['Collected', 'लिइसकेको'],
  EXPIRED: ['Expired', 'म्याद सकिएको'], CANCELLED: ['Cancelled', 'रद्द भएको'],
}

export function useLang() {
  const { lang, toggle } = useContext(LangContext)
  const t = (en: string, ne: string) => (lang === 'en' ? en : ne)
  return {
    lang, toggle, t,
    status: (s: Status) => t(...statuses[s]),
    problem: (code: string) => t(...(errors[code] ?? ['Something went wrong. Try again.', 'केही गडबड भयो। फेरि प्रयास गर्नुहोस्।'])),
    date: (at: number) => new Date(at).toLocaleString(lang === 'ne' ? 'ne-NP' : 'en-GB', { timeZone: 'Asia/Kathmandu', dateStyle: 'medium', timeStyle: 'short' }),
  }
}
