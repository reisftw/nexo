import express from 'express';

export function createOperationsSummaryRoutes({ query, requireAuth, requirePermission }) {
  const router = express.Router();
  router.get('/summary', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const from = String(req.query.from || '2024-01-01');
    const to = String(req.query.to || new Date().toISOString());
    const scope = req.user.is_super_admin ? ' AND $3::text IS NULL' : ' AND c.regional_id=ANY($3::uuid[])';
    const params = [from, to, req.user.is_super_admin ? null : req.user.regional_ids];
    const success = "lower(coalesce(so.close_reason,'')) LIKE '%conclu%' AND lower(coalesce(so.close_reason,'')) NOT LIKE '%não conclu%' AND lower(coalesce(so.close_reason,'')) NOT LIKE '%nao conclu%'";
    const totals = (await query(`SELECT count(*) FILTER(WHERE so.status='open')::int open_count,
      count(*) FILTER(WHERE so.status='done')::int completed_count,
      count(*) FILTER(WHERE so.status='done' AND ${success})::int successful_count,
      count(*) FILTER(WHERE so.status='done' AND NOT(${success}))::int alerts_count,
      count(*)::int total_count FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id
      WHERE COALESCE(so.completed_at,so.source_created_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope}`, params)).rows[0];
    const byCity = (await query(`SELECT initcap(lower(trim(coalesce(c.name,so.source_city,'Não identificada')))) city,
      initcap(lower(trim(coalesce(r.name,so.source_regional,'Sem regional')))) regional,count(*)::int total,
      count(*) FILTER(WHERE so.status='done')::int completed,count(*) FILTER(WHERE so.status='done' AND NOT(${success}))::int alerts
      FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id LEFT JOIN regionals r ON r.id=c.regional_id
      WHERE COALESCE(so.completed_at,so.source_created_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope}
      GROUP BY 1,2 ORDER BY total DESC LIMIT 100`, params)).rows;
    const byRegional = (await query(`SELECT initcap(lower(trim(coalesce(r.name,so.source_regional,'Sem regional')))) regional,count(*)::int total,
      count(*) FILTER(WHERE so.status='done')::int completed,count(*) FILTER(WHERE so.status='done' AND NOT(${success}))::int alerts
      FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id LEFT JOIN regionals r ON r.id=c.regional_id
      WHERE COALESCE(so.completed_at,so.source_created_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope}
      GROUP BY 1 ORDER BY total DESC`, params)).rows;
    const byCloseReason = (await query(`SELECT coalesce(nullif(trim(so.close_reason),''),'Sem tipo informado') close_reason,count(*)::int total,
      count(*) FILTER(WHERE so.operation='installation')::int installation,count(*) FILTER(WHERE so.operation='address_change')::int address_change
      FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id WHERE so.status='done' AND
      COALESCE(so.completed_at,so.source_closed_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope}
      GROUP BY 1 ORDER BY total DESC`, params)).rows;
    res.json({ data: { from, to, totals, byCity, byRegional, byCloseReason, rule: 'Somente motivos explicitamente concluídos entram como concluídos; Não concluída permanece como alerta.' } });
  });
  return router;
}
