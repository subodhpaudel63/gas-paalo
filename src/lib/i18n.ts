import { createContext, useContext } from 'react'
import type { Lang, Status } from '../../shared/types'

export const LangContext = createContext<{ lang: Lang; toggle: () => void }>({ lang: 'ne', toggle: () => {} })

const errors: Record<string, [string, string]> = {
  weak: ['Use at least 8 characters with a letter and a number.', 'अक्षर र अङ्क सहित कम्तीमा ८ राख्नुहोस्।'],
  setup: ['The database needs an update. Run the database migrations.', 'डाटाबेस अद्यावधिक गर्न आवश्यक छ।'],
  name: ['Enter a full name using letters only.', 'अक्षरमा मात्र पूरा नाम लेख्नुहोस्।'],
  area: ['Choose an area from the list.', 'सूचीबाट क्षेत्र छान्नुहोस्।'],
  shopName: ['Enter a shop name with letters.', 'अक्षर भएको पसलको नाम लेख्नुहोस्।'],
  device: ['This phone already has a request or collected recently. Ask your dealer for help.', 'यो फोनबाट पहिले नै पालो लिइएको छ। विक्रेतालाई सोध्नुहोस्।'],
  required: ['Fill in every field.', 'सबै विवरण भर्नुहोस्।'],
  phone: ['Enter a 10-digit mobile number starting 96, 97 or 98.', '९६, ९७ वा ९८ बाट सुरु हुने १० अङ्कको नम्बर लेख्नुहोस्।'],
  password: ['Use at least 8 characters.', 'कम्तीमा ८ अक्षर राख्नुहोस्।'],
  limit: ['This number has joined too many times today. Try again tomorrow.', 'यो नम्बरबाट आज धेरै पटक पालो लिइयो। भोलि प्रयास गर्नुहोस्।'],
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
  suspended: ['This supplier account was removed. Contact the administrator.', 'यो विक्रेता निलम्बित छ।'],
  admin: ['Wrong admin token.', 'एडमिन टोकन मिलेन।'],
  complaint: ['Write 10 to 500 characters.', '१० देखि ५०० अक्षर लेख्नुहोस्।'],
  complained: ['A complaint is already open.', 'एउटा गुनासो पहिले नै खुला छ।'],
  slow: ['Too many tries. Wait a minute.', 'धेरै प्रयास भयो। एक मिनेट पर्खनुहोस्।'],
  network: ['No connection. Check your internet and try again.', 'इन्टरनेट जडान छैन। जाँच गरेर फेरि प्रयास गर्नुहोस्।'],
  notWaiting: ['Only a waiting request can be cancelled.', 'प्रतीक्षामा रहेको अनुरोध मात्र रद्द गर्न सकिन्छ।'],
  missing: ['Not found.', 'भेटिएन।'],
  unavailable: ['This dealer is not available.', 'यो विक्रेता उपलब्ध छैन।'],
  login: ['Please log in.', 'कृपया लगइन गर्नुहोस्।'],
}
const statuses: Record<Status, [string, string]> = {
  WAITING: ['Waiting', 'प्रतीक्षामा'], OFFERED: ['Ready for pickup', 'लिन तयार'], COLLECTED: ['Collected', 'लिइसकेको'],
  EXPIRED: ['Expired', 'म्याद सकिएको'], CANCELLED: ['Cancelled', 'रद्द भएको'],
}

export function useLang() {
  const { lang, toggle } = useContext(LangContext)
  const t = (en: string, ne: string) => (lang === 'en' ? en : ne)
  const date = (at: number) => new Date(at).toLocaleString(lang === 'ne' ? 'ne-NP' : 'en-GB', { timeZone: 'Asia/Kathmandu', dateStyle: 'medium', timeStyle: 'short' })
  const locale = lang === 'ne' ? 'ne-NP' : 'en-GB'
  const day = (at: number) => new Date(at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' })
  /** "08:28" for today, "Yesterday", otherwise "27 Dec". */
  const when = (at: number) => day(at) === day(Date.now()) ? new Date(at).toLocaleTimeString(locale, { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit' })
    : day(at) === day(Date.now() - 86_400_000) ? t('Yesterday', 'हिजो') : new Date(at).toLocaleDateString(locale, { timeZone: 'Asia/Kathmandu', day: 'numeric', month: 'short' })
  return {
    lang, toggle, t, date, when,
    status: (s: Status) => t(...statuses[s]),
    problem: (code: string) => {
      const [key, until] = code.split(':')
      if (key === 'cooldown') return t(`This number collected a cylinder recently. It can join again after ${date(Number(until))}.`, `यो नम्बरले हालै सिलिन्डर लिएको छ। ${date(Number(until))} पछि फेरि पालो लिन सकिन्छ।`)
      if (key === 'noshow') return t(`Pickups were missed. This number can join again after ${date(Number(until))}.`, `सिलिन्डर लिन नआएकाले ${date(Number(until))} पछि मात्र पालो लिन सकिन्छ।`)
      return t(...(errors[key] ?? ['Something went wrong. Try again.', 'केही गडबड भयो। फेरि प्रयास गर्नुहोस्।']))
    },
    num: (n: number) => n.toLocaleString(lang === 'ne' ? 'ne-NP' : 'en-US'),
    time: (at: number) => new Date(at).toLocaleTimeString(lang === 'ne' ? 'ne-NP' : 'en-GB', { timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit' }),
  }
}
