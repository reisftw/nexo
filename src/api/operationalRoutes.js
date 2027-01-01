import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function createOperationalRoutes({ query, requireAuth, requirePermission }) {
  const router = express.Router();
  const regionalAllowed = (user, regionalId) => user.is_super_admin || !regionalId || (user.regional_ids || []).includes(String(regionalId));
  const uploadRoot = process.env.NEXO_UPLOAD_DIR || path.resolve(process.cwd(), 'storage/attachments');
  const allowedMime = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword']);
  router.get('/options', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const [regionals, cities, users, protocols, orders, teams] = await Promise.all([
      query('SELECT id,name FROM regionals WHERE active=true ORDER BY name'),
      query('SELECT id,name,state_code,regional_id FROM cities WHERE active=true ORDER BY name'),
      query('SELECT id,display_name,email FROM users WHERE active=true ORDER BY display_name'),
      query("SELECT id,protocol_number,title FROM protocols WHERE status NOT IN ('done','cancelled') ORDER BY updated_at DESC LIMIT 200"),
      query("SELECT id,external_id,customer_name,operation FROM service_orders WHERE status <> 'done' ORDER BY COALESCE(scheduled_at,created_at) DESC LIMIT 200"),
      query("SELECT DISTINCT team_type value, initcap(replace(team_type,'_',' ')) label FROM regional_responsibles WHERE active=true AND team_type IS NOT NULL ORDER BY 1"),
    ]);
    res.json({ data: { regionals: regionals.rows, cities: cities.rows, users: users.rows, protocols: protocols.rows, service_orders: orders.rows, teams: teams.rows, request_types: ['Viabilidade técnica', 'Ampliação de capacidade', 'Documentação', 'Operacional'] } });
  });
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
    const q = String(req.query.q || '').trim().slice(0, 120); const values = q ? [`%${q}%`] : []; const conditions = [];
    if (q) conditions.push('(r.request_number ILIKE $1 OR r.title ILIKE $1 OR r.requester ILIKE $1 OR r.city ILIKE $1)');
    if (!req.user.is_super_admin) { values.push(req.user.regional_ids || []); conditions.push(`r.regional_id=ANY($${values.length}::uuid[])`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(`SELECT r.id,r.request_number,r.title,r.request_type,r.requester,r.city,r.priority,r.status,r.due_at,r.created_at,r.protocol_id,r.service_order_id,r.evidence,reg.name regional,u.display_name responsible FROM requests r LEFT JOIN regionals reg ON reg.id=r.regional_id LEFT JOIN users u ON u.id=r.responsible_id ${where} ORDER BY r.created_at DESC`, values);
    res.json({ data: rows });
  });
  router.get('/requests/:id', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const detailValues = [req.params.id]; const access = req.user.is_super_admin ? '' : ' AND r.regional_id=ANY($2::uuid[])'; if (!req.user.is_super_admin) detailValues.push(req.user.regional_ids || []);
    const { rows } = await query(`SELECT r.*,reg.name regional,u.display_name responsible FROM requests r LEFT JOIN regionals reg ON reg.id=r.regional_id LEFT JOIN users u ON u.id=r.responsible_id WHERE r.id=$1${access}`, detailValues);
    if (!rows[0]) return res.status(404).json({ error: 'REQUEST_NOT_FOUND' });
    const events = (await query('SELECT e.*,u.display_name actor FROM request_events e LEFT JOIN users u ON u.id=e.actor_id WHERE e.request_id=$1 ORDER BY e.created_at DESC', [req.params.id])).rows;
    res.json({ data: { ...rows[0], events } });
  });
  router.post('/requests', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    if (!regionalAllowed(req.user, req.body?.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
    const number = `SOL-${Date.now()}`;
    const { rows } = await query('INSERT INTO requests(request_number,title,request_type,requester,regional_id,city,priority,status,due_at,description,created_by,responsible_id,protocol_id,service_order_id,team_name,evidence) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb) RETURNING *', [number, String(req.body?.title || req.body?.request_type || 'Solicitação'), String(req.body?.request_type || 'Operacional'), String(req.body?.requester || req.user.display_name), req.body?.regional_id || null, String(req.body?.city || ''), String(req.body?.priority || 'normal'), 'open', req.body?.due_at || null, String(req.body?.description || ''), req.user.id, req.body?.responsible_id || req.user.id, req.body?.protocol_id || null, req.body?.service_order_id || null, String(req.body?.team_name || ''), JSON.stringify(Array.isArray(req.body?.evidence) ? req.body.evidence.slice(0, 20) : [])]);
    await query("INSERT INTO request_events(request_id,actor_id,event_type,payload) VALUES($1,$2,'created',$3)", [rows[0].id, req.user.id, JSON.stringify({ request_number: number })]);
    res.status(201).json({ data: rows[0] });
  });
  router.patch('/requests/:id', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    if (!regionalAllowed(req.user, req.body?.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
    const allowed = [['status', String(req.body?.status || '')], ['priority', String(req.body?.priority || '')], ['regional_id', req.body?.regional_id], ['city', req.body?.city], ['due_at', req.body?.due_at], ['description', req.body?.description], ['responsible_id', req.body?.responsible_id], ['protocol_id', req.body?.protocol_id], ['service_order_id', req.body?.service_order_id], ['team_name', req.body?.team_name], ['evidence', Array.isArray(req.body?.evidence) ? JSON.stringify(req.body.evidence.slice(0, 20)) : undefined]];
    const sets = []; const values = [];
    for (const [name, value] of allowed) if (Object.prototype.hasOwnProperty.call(req.body || {}, name)) { values.push(value === undefined ? null : value); sets.push(`${name}=$${values.length}${name === 'evidence' ? '::jsonb' : ''}`); }
    if (!sets.length) return res.status(400).json({ error: 'NO_FIELDS_TO_UPDATE' });
    values.push(req.params.id);
    const { rows } = await query(`UPDATE requests SET ${sets.join(',')},updated_at=now(),updated_by=NULL WHERE id=$${values.length} RETURNING *`, values);
    if (!rows[0]) return res.status(404).json({ error: 'REQUEST_NOT_FOUND' });
    await query("INSERT INTO request_events(request_id,actor_id,event_type,payload) VALUES($1,$2,'updated',$3)", [req.params.id, req.user.id, JSON.stringify({ fields: sets.map((item) => item.split('=')[0]) })]);
    res.json({ data: rows[0] });
  });
  router.get('/communications', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120); const values = q ? [`%${q}%`] : []; const conditions = [];
    if (q) conditions.push(`(c.subject ILIKE $1 OR c.body ILIKE $1 OR u.display_name ILIKE $1)`);
    if (!req.user.is_super_admin) { values.push(req.user.id, req.user.regional_ids || []); conditions.push(`(c.created_by=$${values.length - 1} OR c.recipient_id=$${values.length - 1} OR c.regional_id=ANY($${values.length}::uuid[]))`); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(`SELECT c.id,c.subject,c.body,c.direction,c.status,c.due_at,c.priority,c.evidence,c.created_at,p.protocol_number,u.display_name responsible,reg.name regional,rec.display_name recipient FROM communications c LEFT JOIN protocols p ON p.id=c.protocol_id LEFT JOIN users u ON u.id=c.responsible_id LEFT JOIN users rec ON rec.id=c.recipient_id LEFT JOIN regionals reg ON reg.id=c.regional_id ${where} ORDER BY c.created_at DESC`, values);
    res.json({ data: rows });
  });
  router.post('/communications', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const subject = String(req.body?.subject || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!subject || !body) return res.status(400).json({ error: 'INVALID_COMMUNICATION' });
    const { rows } = await query('INSERT INTO communications(subject,body,direction,status,due_at,protocol_id,responsible_id,recipient_id,regional_id,team_name,priority,evidence,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13) RETURNING *', [subject, body, 'sent', String(req.body?.status || 'waiting'), req.body?.due_at || null, req.body?.protocol_id || null, req.body?.responsible_id || req.user.id, req.body?.recipient_id || null, req.body?.regional_id || null, String(req.body?.team_name || ''), String(req.body?.priority || 'normal'), JSON.stringify(Array.isArray(req.body?.evidence) ? req.body.evidence.slice(0, 20) : []), req.user.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.get('/communications/:id', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const detailValues = [req.params.id]; const access = req.user.is_super_admin ? '' : ' AND (c.created_by=$2 OR c.recipient_id=$2 OR c.regional_id=ANY($3::uuid[]))'; if (!req.user.is_super_admin) detailValues.push(req.user.id, req.user.regional_ids || []);
    const communication = (await query(`SELECT c.*,p.protocol_number,u.display_name responsible,rec.display_name recipient,reg.name regional FROM communications c LEFT JOIN protocols p ON p.id=c.protocol_id LEFT JOIN users u ON u.id=c.responsible_id LEFT JOIN users rec ON rec.id=c.recipient_id LEFT JOIN regionals reg ON reg.id=c.regional_id WHERE c.id=$1${access}`, detailValues)).rows[0];
    if (!communication) return res.status(404).json({ error: 'COMMUNICATION_NOT_FOUND' });
    const replies = (await query(`SELECT r.id,r.body,r.created_at,u.display_name author FROM communication_replies r LEFT JOIN users u ON u.id=r.author_id WHERE r.communication_id=$1 ORDER BY r.created_at DESC`, [req.params.id])).rows;
    res.json({ data: { ...communication, replies } });
  });
  router.post('/communications/:id/replies', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'REPLY_REQUIRED' });
    const replyValues = [req.params.id]; const replyAccess = req.user.is_super_admin ? '' : ' AND (created_by=$2 OR recipient_id=$2 OR regional_id=ANY($3::uuid[]))'; if (!req.user.is_super_admin) replyValues.push(req.user.id, req.user.regional_ids || []);
    const found = (await query(`SELECT id FROM communications WHERE id=$1${replyAccess}`, replyValues)).rows[0];
    if (!found) return res.status(404).json({ error: 'COMMUNICATION_NOT_FOUND' });
    const { rows } = await query('INSERT INTO communication_replies(communication_id,author_id,body) VALUES($1,$2,$3) RETURNING *', [req.params.id, req.user.id, body]);
    await query("UPDATE communications SET status='answered',updated_at=now(),updated_by=$1 WHERE id=$2", [req.user.id, req.params.id]);
    res.status(201).json({ data: rows[0] });
  });
  router.post('/attachments', requireAuth, requirePermission('projects.manage'), async (req, res) => {
    const entityType = String(req.body?.entity_type || '');
    const entityId = String(req.body?.entity_id || '');
    const name = String(req.body?.name || '').trim().replace(/[^\w. ()-]/g, '_').slice(0, 180);
    const mime = String(req.body?.mime_type || 'application/octet-stream');
    const encoded = String(req.body?.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!['protocol', 'request', 'communication'].includes(entityType) || !entityId || !name || !allowedMime.has(mime) || !encoded) return res.status(400).json({ error: 'INVALID_ATTACHMENT' });
    const buffer = Buffer.from(encoded, 'base64');
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) return res.status(413).json({ error: 'ATTACHMENT_TOO_LARGE' });
    const table = { protocol: 'protocols', request: 'requests', communication: 'communications' }[entityType];
    const found = (await query(`SELECT id,regional_id,created_by,${entityType === 'communication' ? 'recipient_id' : 'NULL::uuid recipient_id'} FROM ${table} WHERE id=$1`, [entityId])).rows[0];
    if (!found) return res.status(404).json({ error: 'ENTITY_NOT_FOUND' });
    if (!req.user.is_super_admin && found.regional_id && !regionalAllowed(req.user, found.regional_id) && found.created_by !== req.user.id && found.recipient_id !== req.user.id) return res.status(403).json({ error: 'FORBIDDEN' });
    const storageKey = `${crypto.randomUUID()}-${name}`;
    await fs.mkdir(uploadRoot, { recursive: true });
    await fs.writeFile(path.join(uploadRoot, storageKey), buffer, { flag: 'wx' });
    const row = (await query('INSERT INTO operational_attachments(entity_type,entity_id,original_name,mime_type,size_bytes,storage_key,uploaded_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,original_name,mime_type,size_bytes,created_at', [entityType, entityId, name, mime, buffer.length, storageKey, req.user.id])).rows[0];
    res.status(201).json({ data: row });
  });
  router.get('/attachments/:id', requireAuth, requirePermission('dashboard.view'), async (req, res) => {
    const row = (await query('SELECT * FROM operational_attachments WHERE id=$1', [req.params.id])).rows[0];
    if (!row) return res.status(404).json({ error: 'ATTACHMENT_NOT_FOUND' });
    const table = { protocol: 'protocols', request: 'requests', communication: 'communications' }[row.entity_type];
    const found = (await query(`SELECT regional_id,created_by,${row.entity_type === 'communication' ? 'recipient_id' : 'NULL::uuid recipient_id'} FROM ${table} WHERE id=$1`, [row.entity_id])).rows[0];
    if (!found || (!req.user.is_super_admin && found.regional_id && !regionalAllowed(req.user, found.regional_id) && found.created_by !== req.user.id && found.recipient_id !== req.user.id)) return res.status(403).json({ error: 'FORBIDDEN' });
    try { const content = await fs.readFile(path.join(uploadRoot, row.storage_key)); res.setHeader('Content-Type', row.mime_type); res.setHeader('Content-Disposition', `attachment; filename="${row.original_name.replace(/"/g, '')}"`); res.send(content); } catch { res.status(404).json({ error: 'ATTACHMENT_FILE_NOT_FOUND' }); }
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
