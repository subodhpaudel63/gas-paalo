import type { Env } from './env'
import { fail } from './http'

export async function overview(env: Env) {
  const [dealers, totals, complaints, audit] = await env.DB.batch([
    env.DB.prepare(`SELECT d.id, d.name, d.area, d.phone, d.created_at AS createdAt,
      CASE WHEN d.approved=1 THEN 'APPROVED' ELSE COALESCE(d.blocked,'PENDING') END AS status,
      (SELECT COALESCE(SUM(quantity),0) FROM stock_entries WHERE dealer_id=d.id) AS received,
      (SELECT COUNT(*) FROM requests WHERE dealer_id=d.id AND status='WAITING') AS waiting,
      (SELECT COUNT(*) FROM requests WHERE dealer_id=d.id AND status='COLLECTED') AS collected
      FROM dealers d ORDER BY d.id DESC`),
    env.DB.prepare('SELECT (SELECT COUNT(*) FROM households) AS households, (SELECT COUNT(*) FROM requests) AS requests'),
    env.DB.prepare(`SELECT c.id, c.body, c.status, c.created_at AS createdAt, c.request_id AS requestId, d.name AS dealerName
      FROM complaints c JOIN requests r ON r.id=c.request_id JOIN dealers d ON d.id=r.dealer_id ORDER BY c.status='RESOLVED', c.id DESC LIMIT 100`),
    env.DB.prepare(`SELECT a.id, a.action, a.created_at AS createdAt, d.name AS dealerName FROM audit a JOIN dealers d ON d.id=a.dealer_id ORDER BY a.id DESC LIMIT 100`),
  ])
  return { dealers: dealers.results, totals: totals.results[0], complaints: complaints.results, audit: audit.results }
}

// Each action only applies from the states listed in its WHERE clause.
const actions: Record<string, string> = {
  approve: 'UPDATE dealers SET approved=1, blocked=NULL WHERE id=? AND approved=0',
  reject: `UPDATE dealers SET blocked='REJECTED' WHERE id=? AND approved=0 AND blocked IS NULL`,
  suspend: `UPDATE dealers SET approved=0, blocked='SUSPENDED' WHERE id=? AND approved=1`,
}

export async function adminAction(env: Env, input: Record<string, unknown>) {
  const id = Number(input.id), action = String(input.action)
  let res
  if (Object.hasOwn(actions, action)) {
    res = await env.DB.prepare(actions[action]).bind(id).run()
    if (action === 'suspend') await env.DB.prepare('DELETE FROM sessions WHERE dealer_id=?').bind(id).run()
  } else if (['OPEN', 'REVIEWING', 'RESOLVED'].includes(action)) {
    // Reopening fails quietly if the request already has another open complaint.
    res = await env.DB.prepare('UPDATE OR IGNORE complaints SET status=? WHERE id=?').bind(action, id).run()
  } else return fail(400, 'invalid')
  return res.meta.changes ? { ok: true } : fail(409, 'invalid')
}
