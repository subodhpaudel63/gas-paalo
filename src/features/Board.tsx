import type { Dealer } from '../../shared/types'
import { useResource } from '../lib/api'
import { useLang } from '../lib/i18n'

export function Board() {
  const { t, problem } = useLang()
  const { data = [], error } = useResource<Dealer[]>('/dealers')
  return <>
    <h1>{t('Public board', 'सार्वजनिक विवरण')}</h1>
    {error && <p className="error-note">{problem(error)}</p>}
    <div className="table-shell"><table className="board-table">
      <thead><tr><th>{t('Dealer', 'विक्रेता')}</th><th>{t('Received', 'प्राप्त')}</th><th>{t('Collected', 'लिइएको')}</th><th>{t('Waiting', 'प्रतीक्षामा')}</th></tr></thead>
      <tbody>{data.map(d => <tr key={d.id}><th scope="row"><strong>{d.name}</strong><small>{d.area}</small></th><td>{d.received}</td><td>{d.collected}</td><td>{d.waiting}</td></tr>)}</tbody>
    </table></div>
  </>
}
