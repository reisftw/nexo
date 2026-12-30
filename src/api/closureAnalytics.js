import express from 'express';

export function createClosureAnalyticsRoutes({query,requireAuth,requirePermission}){
  const router=express.Router();
  router.get('/',requireAuth,requirePermission('dashboard.view'),async(req,res)=>{
    const from=String(req.query.from||'2024-01-01');
    const to=String(req.query.to||new Date().toISOString());
    const values=[from,to];
    const regional=String(req.query.regional_id||'').trim();
    const scope=regional?' AND c.regional_id=$3::uuid':'';
    if(regional)values.push(regional);
    const [regionalRows,weeklyRows,dailyRows]=await Promise.all([
      query(`SELECT coalesce(nullif(trim(so.close_reason),''),'Sem tipo informado') motivo,coalesce(r.name,so.source_regional,'Sem regional') regional,count(*)::int total,count(*)::numeric*100/nullif(sum(count(*)) over(partition by c.regional_id),0)::numeric percentual FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id LEFT JOIN regionals r ON r.id=c.regional_id WHERE so.status='done' AND coalesce(so.completed_at,so.source_closed_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope} GROUP BY 1,2,c.regional_id ORDER BY regional,total DESC`,values),
      query(`SELECT date_trunc('week',coalesce(so.completed_at,so.source_closed_at))::date semana,coalesce(nullif(trim(so.close_reason),''),'Sem tipo informado') motivo,count(*)::int total,count(*)::numeric*100/nullif(sum(count(*)) over(partition by date_trunc('week',coalesce(so.completed_at,so.source_closed_at))),0)::numeric percentual FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id WHERE so.status='done' AND coalesce(so.completed_at,so.source_closed_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope} GROUP BY 1,2 ORDER BY semana,motivo`,values),
      query(`SELECT coalesce(so.completed_at,so.source_closed_at)::date dia,coalesce(nullif(trim(so.close_reason),''),'Sem tipo informado') motivo,count(*)::int total,count(*)::numeric*100/nullif(sum(count(*)) over(partition by coalesce(so.completed_at,so.source_closed_at)::date),0)::numeric percentual FROM service_orders so LEFT JOIN cities c ON c.id=so.city_id WHERE so.status='done' AND coalesce(so.completed_at,so.source_closed_at) BETWEEN $1::timestamptz AND $2::timestamptz${scope} GROUP BY 1,2 ORDER BY dia,motivo`,values)
    ]);
    res.json({data:{from,to,regional_id:regional||null,byRegional:regionalRows.rows,byWeek:weeklyRows.rows,byDay:dailyRows.rows}});
  });
  return router;
}
