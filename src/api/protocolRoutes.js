import express from 'express';
import { safePagination, hasRegionalAccess } from './security.js';

const statuses = new Set([
  'new', 'triage', 'analysis', 'awaiting_regional', 'awaiting_evidence',
  'awaiting_documentation', 'awaiting_project', 'in_progress', 'homologation',
  'ready_for_reschedule', 'installed_confirmed', 'unfeasible', 'redirected',
  'open', 'blocked', 'done', 'cancelled'
]);
const priorities = new Set(['low', 'normal', 'high', 'urgent']);

function clean(value, max = 500) {
  return String(value ?? '').trim().slice(0, max);
}

function scopeFor(user, alias = 'p') {
  return user.is_super_admin ? { sql: '', values: [] } : {
    sql: ` AND ${alias}.regional_id = ANY($SCOPE::uuid[])`,
    values: [user.regional_ids || []]
  };
}

function regionalAllowed(user, regionalId) {
  return user.is_super_admin || hasRegionalAccess(user, regionalId);
}

export function createProtocolRoutes({ query, requireAuth, requirePermission }) {
  const router = express.Router();

  router.get('/', requireAuth, requirePermission('protocols.view'), async (req, res, next) => {
    try {
      const { page, limit, offset } = safePagination(req.query);
      const values = [];
      const where = [];
      const search = clean(req.query.q, 120);
      if (search) {
        values.push(`%${search}%`);
        where.push(`(p.protocol_number ILIKE $${values.length} OR p.title ILIKE $${values.length} OR p.client_code ILIKE $${values.length} OR p.customer_name ILIKE $${values.length} OR so.external_id ILIKE $${values.length})`);
      }
      if (statuses.has(req.query.status)) { values.push(req.query.status); where.push(`p.status=$${values.length}`); }
      if (priorities.has(req.query.priority)) { values.push(req.query.priority); where.push(`p.priority=$${values.length}`); }
      const scope = scopeFor(req.user);
      if (scope.values.length) { values.push(...scope.values); where.push(`p.regional_id=ANY($${values.length}::uuid[])`); }
      const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const count = (await query(`SELECT count(*)::int total FROM protocols p LEFT JOIN service_orders so ON so.id=p.service_order_id ${clause}`, values)).rows[0].total;
      values.push(limit); const limitParam = values.length;
      values.push(offset); const offsetParam = values.length;
      const { rows } = await query(`
        SELECT p.id,p.protocol_number,p.title,p.description,p.status,p.priority,p.source,
          p.client_code,p.customer_name,p.source_close_reason,p.validated_reason,p.root_cause,
          p.responsible_area,p.corrective_action,p.assigned_to,p.sla_due_at,p.created_at,p.updated_at,
          r.name regional,c.name city,u.display_name assigned_name,so.external_id service_order_number,
          so.operation service_order_operation,so.status service_order_status
        FROM protocols p
        LEFT JOIN regionals r ON r.id=p.regional_id
        LEFT JOIN cities c ON c.id=p.city_id
        LEFT JOIN users u ON u.id=p.assigned_to
        LEFT JOIN service_orders so ON so.id=p.service_order_id
        ${clause} ORDER BY CASE p.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END,
          p.updated_at DESC LIMIT $${limitParam} OFFSET $${offsetParam}`, values);
      res.json({ data: rows, page, limit, total: count, pages: Math.max(1, Math.ceil(count / limit)) });
    } catch (error) { next(error); }
  });

  router.get('/:id', requireAuth, requirePermission('protocols.view'), async (req, res, next) => {
    try {
      const { rows } = await query(`
        SELECT p.*,r.name regional,c.name city,u.display_name assigned_name,cb.display_name created_by_name,
          so.external_id service_order_number,so.operation service_order_operation,so.status service_order_status,
          so.close_reason service_order_close_reason,so.completed_at service_order_completed_at,
          so.responsible_name service_order_responsible
        FROM protocols p LEFT JOIN regionals r ON r.id=p.regional_id LEFT JOIN cities c ON c.id=p.city_id
        LEFT JOIN users u ON u.id=p.assigned_to LEFT JOIN users cb ON cb.id=p.created_by
        LEFT JOIN service_orders so ON so.id=p.service_order_id WHERE p.id=$1`, [req.params.id]);
      const protocol = rows[0];
      if (!protocol) return res.status(404).json({ error: 'PROTOCOL_NOT_FOUND' });
      if (!regionalAllowed(req.user, protocol.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
      const events = (await query(`SELECT e.id,e.event_type,e.payload,e.created_at,u.display_name actor_name FROM protocol_events e LEFT JOIN users u ON u.id=e.actor_id WHERE e.protocol_id=$1 ORDER BY e.created_at DESC`, [protocol.id])).rows;
      const comments = (await query(`SELECT c.id,c.body,c.created_at,u.display_name author_name FROM protocol_comments c LEFT JOIN users u ON u.id=c.author_id WHERE c.protocol_id=$1 ORDER BY c.created_at DESC`, [protocol.id])).rows;
      res.json({ data: { ...protocol, events, comments } });
    } catch (error) { next(error); }
  });

  router.post('/', requireAuth, requirePermission('protocols.manage'), async (req, res, next) => {
    try {
      const title = clean(req.body?.title, 180);
      if (title.length < 3) return res.status(400).json({ error: 'TITLE_REQUIRED' });
      const regionalId = req.body?.regional_id || null;
      if (!regionalAllowed(req.user, regionalId)) return res.status(403).json({ error: 'FORBIDDEN' });
      const priority = priorities.has(req.body?.priority) ? req.body.priority : 'normal';
      const { rows } = await query(`INSERT INTO protocols(protocol_number,title,description,status,priority,regional_id,source,created_by,client_code,customer_name)
        VALUES('NEX-'||to_char(now(),'YYYY')||'-'||lpad(nextval('nexo_protocol_seq')::text,6,'0'),$1,$2,'new',$3,$4,'manual',$5,$6,$7)
        RETURNING *`, [title, clean(req.body?.description, 4000), priority, regionalId, req.user.id, clean(req.body?.client_code, 80), clean(req.body?.customer_name, 180)]);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'created',$2,$3)`, [rows[0].id, req.user.id, JSON.stringify({ source: 'manual' })]);
      res.status(201).json({ data: rows[0] });
    } catch (error) { next(error); }
  });

  router.patch('/:id/status', requireAuth, requirePermission('protocols.manage'), async (req, res, next) => {
    try {
      const status = clean(req.body?.status, 40);
      if (!statuses.has(status)) return res.status(400).json({ error: 'INVALID_STATUS' });
      const reason = clean(req.body?.reason, 1000);
      const found = (await query('SELECT id,regional_id,status FROM protocols WHERE id=$1', [req.params.id])).rows[0];
      if (!found) return res.status(404).json({ error: 'PROTOCOL_NOT_FOUND' });
      if (!regionalAllowed(req.user, found.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
      if (found.status === status) return res.status(400).json({ error: 'STATUS_UNCHANGED' });
      const { rows } = await query('UPDATE protocols SET status=$1,updated_at=now() WHERE id=$2 RETURNING *', [status, found.id]);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'status_changed',$2,$3)`, [found.id, req.user.id, JSON.stringify({ from: found.status, to: status, reason })]);
      res.json({ data: rows[0] });
    } catch (error) { next(error); }
  });

  router.post('/:id/comments', requireAuth, requirePermission('protocols.manage'), async (req, res, next) => {
    try {
      const body = clean(req.body?.body, 4000);
      if (!body) return res.status(400).json({ error: 'COMMENT_REQUIRED' });
      const found = (await query('SELECT id,regional_id FROM protocols WHERE id=$1', [req.params.id])).rows[0];
      if (!found) return res.status(404).json({ error: 'PROTOCOL_NOT_FOUND' });
      if (!regionalAllowed(req.user, found.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
      const { rows } = await query('INSERT INTO protocol_comments(protocol_id,author_id,body) VALUES($1,$2,$3) RETURNING *', [found.id, req.user.id, body]);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'comment_added',$2,$3)`, [found.id, req.user.id, JSON.stringify({ comment_id: rows[0].id })]);
      res.status(201).json({ data: rows[0] });
    } catch (error) { next(error); }
  });

  router.post('/:id/assign', requireAuth, requirePermission('protocols.manage'), async (req, res, next) => {
    try {
      const assignedTo = req.body?.assigned_to || null;
      const found = (await query('SELECT id,regional_id FROM protocols WHERE id=$1', [req.params.id])).rows[0];
      if (!found) return res.status(404).json({ error: 'PROTOCOL_NOT_FOUND' });
      if (!regionalAllowed(req.user, found.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
      if (assignedTo) {
        const target = (await query('SELECT id FROM users WHERE id=$1 AND active=true', [assignedTo])).rows[0];
        if (!target) return res.status(400).json({ error: 'ASSIGNEE_NOT_FOUND' });
      }
      const { rows } = await query('UPDATE protocols SET assigned_to=$1,updated_at=now() WHERE id=$2 RETURNING *', [assignedTo, found.id]);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'assignment_changed',$2,$3)`, [found.id, req.user.id, JSON.stringify({ assigned_to: assignedTo })]);
      res.json({ data: rows[0] });
    } catch (error) { next(error); }
  });

  return router;
}
