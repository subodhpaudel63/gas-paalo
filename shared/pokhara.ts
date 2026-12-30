// Approximate neighbourhood centres. Suppliers can set an exact pin.
export const AREAS = ([
  ['Lakeside','लेकसाइड',28.2096,83.9595],['Mahendrapul','महेन्द्रपुल',28.2226,83.9869],['Chipledhunga','चिप्लेढुङ्गा',28.2186,83.986],
  ['New Road','न्यूरोड',28.215,83.9855],['Prithvi Chowk','पृथ्वी चोक',28.209,83.991],['Bagar','बगर',28.239,83.99],
  ['Bindhyabasini','विन्ध्यवासिनी',28.2375,83.9842],['Lamachaur','लामाचौर',28.263,83.972],['Hemja','हेम्जा',28.275,83.938],
  ['Rambazar','रामबजार',28.208,84.006],['Birauta','बिरौटा',28.192,83.972],['Chhorepatan','छोरेपाटन',28.186,83.959],['Lekhnath','लेखनाथ',28.17,84.05],
] as const).map(([en, ne, lat, lng]) => ({ en, ne, lat, lng }))
export const areaOf = (text: string) => AREAS.find(a => text.toLowerCase().includes(a.en.toLowerCase()) || text.includes(a.ne))
export const inPokhara = (lat: number, lng: number) => lat > 28.05 && lat < 28.4 && lng > 83.8 && lng < 84.2
export type Point = { lat: number; lng: number }
export function km(a: Point, b: Point) {
  const r = Math.PI / 180
  const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export const ZONES = [
  { en: 'City centre', ne: 'बजार क्षेत्र', areas: ['Mahendrapul', 'Chipledhunga', 'New Road', 'Prithvi Chowk'] },
  { en: 'Lakeside and south', ne: 'लेकसाइड र दक्षिण', areas: ['Lakeside', 'Birauta', 'Chhorepatan'] },
  { en: 'North', ne: 'उत्तर', areas: ['Bagar', 'Bindhyabasini', 'Lamachaur', 'Hemja'] },
  { en: 'East', ne: 'पूर्व', areas: ['Rambazar', 'Lekhnath'] },
]
