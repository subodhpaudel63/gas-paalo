import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { AREAS, inPokhara, type Point } from '../../shared/pokhara'
import { useLang } from '../lib/i18n'

export function LocationFields({ area }: { area?: string }) {
  const { t, lang } = useLang()
  const [pin, setPin] = useState<Point>()
  const [note, setNote] = useState('')
  return <>
    <label className="field"><span className="field-label">{t('Area in Pokhara', 'पोखराको क्षेत्र')}</span>
      <span className="input-box select-box"><select name="area" required defaultValue={area ?? ''}>
        <option value="" disabled>{t('Choose an area', 'क्षेत्र छान्नुहोस्')}</option>
        {AREAS.map(a => <option key={a.en} value={a.en}>{a[lang]}</option>)}
      </select></span></label>
    <input type="hidden" name="lat" value={pin?.lat ?? ''} /><input type="hidden" name="lng" value={pin?.lng ?? ''} />
    <button type="button" className="button secondary" onClick={() => navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        if (!inPokhara(c.latitude, c.longitude)) return setNote(t('You are outside Pokhara. Only the area will be saved.', 'तपाईं पोखरा बाहिर हुनुहुन्छ। क्षेत्र मात्र सुरक्षित हुनेछ।'))
        setPin({ lat: c.latitude, lng: c.longitude }); setNote(t('Shop pin added.', 'पसलको स्थान थपियो।'))
      }, () => setNote(t('Location not available.', 'स्थान उपलब्ध भएन।')))}><LocateFixed size={16} aria-hidden="true" />{t('I am at my shop: use this location', 'म पसलमै छु: यो स्थान प्रयोग गर्नुहोस्')}</button>
    <small className="form-hint" role="status">{note || t('Your shop location is shown on the public map.', 'पसलको स्थान सार्वजनिक नक्सामा देखिन्छ।')}</small>
  </>
}
