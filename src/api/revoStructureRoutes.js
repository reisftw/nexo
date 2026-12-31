import express from 'express';
import { safePagination } from './security.js';
import { syncRevoStructure } from './revoStructureSync.js';
import { loadRegionalResolver, resolveRegionalCity } from './regionalResolver.js';

export function createRevoStructureRoutes({ query, requireAuth, requirePermission }) {
  const router = express.Router();
  const guard = [requireAuth, requirePermission('regionals.manage')];

  router.get('/status', ...guard, async (_req, res) => {
    const last = (await query('SELECT * FROM regional_sync_runs ORDER BY started_at DESC LIMIT 1')).rows[0] || null;
    const counts = (await query(`SELECT
      (SELECT count(*)::int FROM regionals WHERE source_system='revo') regionals,
      (SELECT count(*)::int FROM cities WHERE source_system='revo') cities,
      (SELECT count(*)::int FROM regional_responsibles WHERE source_system='revo') responsibles,
      (SELECT count(*)::int FROM regional_resolution_issues WHERE status='pending') pending_issues,
      (SELECT count(*)::int FROM service_orders WHERE city_id IS NULL) orders_without_city`)).rows[0];
    res.json({ data: { last, counts, source: 'REVO · somente leitura' } });
  });

  router.post('/sync', ...guard, async (req, res) => {
    try {
      const result = await syncRevoStructure({ actorId: req.user.id, dryRun: req.body?.dry_run === true });
      res.json({ data: result });
    } catch (error) {
      const status = error.message === 'RETIRADAS_DATABASE_URL_NOT_CONFIGURED' ? 503 : 502;
      res.status(status).json({ error: error.message });
    }
  });

  router.get('/issues', ...guard, async (req, res) => {
    const { page, limit, offset } = safePagination(req.query);
    const q = String(req.query.q || '').trim().slice(0, 120);
    const values = [];
    const conditions = ["i.status='pending'"];
    if (q) { values.push(`%${q}%`); conditions.push(`concat_ws(' ',i.raw_city,i.raw_state,i.raw_regional,i.kind) ILIKE $${values.length}`); }
    const where = ` WHERE ${conditions.join(' AND ')}`;
    const total = (await query(`SELECT count(*)::int total FROM regional_resolution_issues i${where}`, values)).rows[0].total;
    values.push(limit, offset);
    const rows = (await query(`SELECT i.*,c.name candidate_city,r.name candidate_regional
      FROM regional_resolution_issues i LEFT JOIN cities c ON c.id=i.candidate_city_id
      LEFT JOIN regionals r ON r.id=i.candidate_regional_id${where}
      ORDER BY i.occurrences DESC,i.last_seen DESC LIMIT $${values.length - 1} OFFSET $${values.length}`, values)).rows;
    res.json({ data: rows, page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) });
  });

  router.get('/assignment', ...guard, async (req, res) => {
    const city = String(req.query.city || '').trim();
    const regional = String(req.query.regional || '').trim();
    const area = ['delivery', 'field_service'].includes(req.query.area) ? req.query.area : null;
    const resolver = await loadRegionalResolver(query);
    const match = resolveRegionalCity(resolver, { city, regional });
    if (match.status !== 'resolved') return res.json({ data: { status: match.status, regional: null, responsibles: [] } });
    const params = [match.city.regional_id];
    const condition = area ? ` AND rr.team_type=$${params.push(area)}` : '';
    const candidates = (await query(`SELECT id,name,email,phone,role,team_type,source_payload->'cidades' cities FROM regional_responsibles rr WHERE rr.regional_id=$1 AND rr.active IS DISTINCT FROM false${condition} ORDER BY team_type,role,name`, params)).rows;
    const wantedCity = city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const responsibles = candidates.filter((person) => {
      const cities = Array.isArray(person.cities) ? person.cities.map((item) => String(item?.nome || item?.name || item).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) : [];
      return !wantedCity || !cities.length || cities.includes(wantedCity);
    });
    res.json({ data: { status: 'resolved', city: match.city, regional: { id: match.city.regional_id, name: match.city.regional }, responsibles } });
  });

  router.post('/issues/:id/resolve', ...guard, async (req, res) => {
    const issue = (await query('SELECT * FROM regional_resolution_issues WHERE id=$1 AND status=\'pending\'', [req.params.id])).rows[0];
    const cityId = String(req.body?.city_id || '');
    if (!issue || !cityId) return res.status(400).json({ error: 'ISSUE_AND_CITY_REQUIRED' });
    const city = (await query('SELECT id,name,regional_id FROM cities WHERE id=$1 AND active IS DISTINCT FROM false', [cityId])).rows[0];
    if (!city) return res.status(404).json({ error: 'CITY_NOT_FOUND' });
    await query(`INSERT INTO regional_city_aliases(alias,normalized_alias,city_id,source,created_by)
      VALUES($1,$2,$3,'manual',$4) ON CONFLICT(normalized_alias) DO UPDATE SET city_id=EXCLUDED.city_id,source='manual',created_by=EXCLUDED.created_by`, [issue.raw_city, issue.normalized_key.split('|')[1] || issue.raw_city.toLowerCase(), city.id, req.user.id]);
    const updated = (await query(`UPDATE service_orders SET city_id=$1,city_resolution_source='manual',regional_resolution_source='manual',updated_at=now()
      WHERE lower(trim(source_city))=lower(trim($2)) RETURNING id`, [city.id, issue.raw_city])).rowCount;
    await query(`UPDATE regional_resolution_issues SET status='resolved',candidate_city_id=$1,candidate_regional_id=$2,resolved_at=now(),resolved_by=$3 WHERE id=$4`, [city.id, city.regional_id, req.user.id, issue.id]);
    res.json({ data: { resolved_orders: updated, city_id: city.id } });
  });
  return router;
}
