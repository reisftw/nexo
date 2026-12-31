import express from 'express';

export function createOperationalRoutes({ query, requireAuth, requirePermission }) {
  const router = express.Router();
  router.get('/projects', requireAuth, requirePermission('projects.view'), async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const values = q ? [`%${q}%`] : [];
    const where = q ? 'WHERE p.name ILIKE $1 OR p.description ILIKE $1' : '';
    const { rows } = await query(`SELECT p.id,p.name,p.description,p.status,p.regional_id,r.name regional,p.owner_id,u.display_name owner, p.created_at,
      count(DISTINCT a.id)::int activity_count,count(DISTINCT pr.id)::int protocol_count,
      coalesce(round(avg(CASE WHEN a.status='done' THEN 100 WHEN a.status='in_progress' THEN 50 ELSE 0 END)),0)::int progress
      FROM projects p LEFT JOIN regionals r ON r.id=p.regional_id LEFT JOIN users u ON u.id=p.owner_id
      LEFT JOIN activities a ON a.project_id=p.id LEFT JOIN protocols pr ON pr.service_order_id IS NULL AND pr.regional_id=p.regional_id
      ${where} GROUP BY p.id,r.name,u.display_name ORDER BY p.created_at DESC`, values);
    res.json({ data: rows });
  });
  router.get('/projects/:id', requireAuth, requirePermission('projects.view'), async (req, res) => {
    const { rows } = await query(`SELECT p.id,p.name,p.description,p.status,p.regional_id,r.name regional,p.owner_id,u.display_name owner,p.created_at,
      coalesce((SELECT json_agg(a ORDER BY coalesce(a.due_at,a.created_at)) FROM activities a WHERE a.project_id=p.id),'[]') activities,
      coalesce((SELECT json_agg(pr ORDER BY pr.created_at DESC) FROM protocols pr WHERE pr.regional_id=p.regional_id),'[]') protocols
      FROM projects p LEFT JOIN regionals r ON r.id=p.regional_id LEFT JOIN users u ON u.id=p.owner_id WHERE p.id=$1 GROUP BY p.id,r.name,u.display_name`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
    res.json({ data: rows[0] });
  });
  router.post('/projects', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'INVALID_PROJECT' });
    const { rows } = await query('INSERT INTO projects(name,description,status,regional_id,owner_id) VALUES($1,$2,$3,$4,$5) RETURNING *', [name, String(req.body?.description || ''), String(req.body?.status || 'planning'), req.body?.regional_id || null, req.body?.owner_id || req.user.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.get('/activities', requireAuth, requirePermission('projects.view'), async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const values = q ? [`%${q}%`] : [];
    const where = q ? 'WHERE a.title ILIKE $1 OR p.name ILIKE $1' : '';
    const { rows } = await query(`SELECT a.id,a.title,a.status,a.due_at,a.created_at,p.name project,u.display_name responsible FROM activities a LEFT JOIN projects p ON p.id=a.project_id LEFT JOIN users u ON u.id=a.owner_id ${where} ORDER BY coalesce(a.due_at,a.created_at) ASC`, values);
    res.json({ data: rows });
  });
  router.post('/activities', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (title.length < 2) return res.status(400).json({ error: 'INVALID_ACTIVITY' });
    const { rows } = await query('INSERT INTO activities(project_id,protocol_id,title,status,due_at,owner_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING *', [req.body?.project_id || null, req.body?.protocol_id || null, title, String(req.body?.status || 'todo'), req.body?.due_at || null, req.body?.owner_id || req.user.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.patch('/activities/:id', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const { rows } = await query('UPDATE activities SET title=coalesce($1,title),status=coalesce($2,status),due_at=$3,owner_id=coalesce($4,owner_id) WHERE id=$5 RETURNING *', [req.body?.title ? String(req.body.title).trim() : null, req.body?.status ? String(req.body.status) : null, req.body?.due_at || null, req.body?.owner_id || null, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'ACTIVITY_NOT_FOUND' });
    res.json({ data: rows[0] });
  });
  router.get('/requests', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const values = q ? [`%${q}%`] : [];
    const where = q ? 'WHERE r.request_number ILIKE $1 OR r.requester ILIKE $1 OR r.city ILIKE $1' : '';
    const { rows } = await query(`SELECT r.id,r.request_number,r.request_type,r.requester,r.city,r.priority,r.status,r.due_at,r.created_at,reg.name regional,u.display_name responsible FROM requests r LEFT JOIN regionals reg ON reg.id=r.regional_id LEFT JOIN users u ON u.id=r.responsible_id ${where} ORDER BY r.created_at DESC`, values);
    res.json({ data: rows });
  });
  router.get('/requests/:id', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const { rows } = await query('SELECT r.*,reg.name regional,u.display_name responsible FROM requests r LEFT JOIN regionals reg ON reg.id=r.regional_id LEFT JOIN users u ON u.id=r.responsible_id WHERE r.id=$1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'REQUEST_NOT_FOUND' });
    res.json({ data: rows[0] });
  });
  router.post('/requests', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const number = `SOL-${Date.now()}`;
    const { rows } = await query('INSERT INTO requests(request_number,request_type,requester,regional_id,city,priority,status,due_at,description,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *', [number, String(req.body?.request_type || 'Operacional'), String(req.body?.requester || req.user.display_name), req.body?.regional_id || null, String(req.body?.city || ''), String(req.body?.priority || 'normal'), 'open', req.body?.due_at || null, String(req.body?.description || ''), req.user.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.patch('/requests/:id', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const { rows } = await query('UPDATE requests SET status=coalesce($1,status),priority=coalesce($2,priority),regional_id=$3,city=coalesce($4,city),due_at=$5,description=coalesce($6,description),responsible_id=$7 WHERE id=$8 RETURNING *', [req.body?.status || null, req.body?.priority || null, req.body?.regional_id || null, req.body?.city || null, req.body?.due_at || null, req.body?.description || null, req.body?.responsible_id || null, req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'REQUEST_NOT_FOUND' });
    res.json({ data: rows[0] });
  });
  router.get('/communications', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const { rows } = await query(`SELECT c.id,c.subject,c.body,c.direction,c.status,c.due_at,c.created_at,p.protocol_number,u.display_name responsible FROM communications c LEFT JOIN protocols p ON p.id=c.protocol_id LEFT JOIN users u ON u.id=c.responsible_id ORDER BY c.created_at DESC`);
    res.json({ data: rows });
  });
  router.post('/communications', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const subject = String(req.body?.subject || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!subject || !body) return res.status(400).json({ error: 'INVALID_COMMUNICATION' });
    const { rows } = await query('INSERT INTO communications(subject,body,direction,status,due_at,protocol_id,responsible_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *', [subject, body, 'sent', String(req.body?.status || 'waiting'), req.body?.due_at || null, req.body?.protocol_id || null, req.body?.responsible_id || req.user.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.get('/notifications', requireAuth, async (req, res) => {
    const { rows } = await query('SELECT id,title,body,related_type,related_id,read_at,created_at FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
    res.json({ data: rows, unread: rows.filter((item) => !item.read_at).length });
  });
  router.patch('/notifications/:id/read', requireAuth, async (req, res) => {
    const { rows } = await query('UPDATE notifications SET read_at=coalesce(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING id,read_at', [req.params.id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'NOTIFICATION_NOT_FOUND' });
    res.json({ data: rows[0] });
  });
  router.post('/notifications/read-all', requireAuth, async (req, res) => {
    await query('UPDATE notifications SET read_at=coalesce(read_at,now()) WHERE user_id=$1', [req.user.id]);
    res.status(204).end();
  });
  return router;
}
