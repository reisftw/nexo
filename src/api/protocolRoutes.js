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
      const all = req.query.all === '1';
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
      const pagination = all ? '' : (() => { values.push(limit); const lp = values.length; values.push(offset); const op = values.length; return ` LIMIT $${lp} OFFSET $${op}`; })();
      const { rows } = await query(`
        SELECT p.id,p.protocol_number,p.title,p.description,p.status,p.priority,p.source,
          p.client_code,p.customer_name,p.source_close_reason,p.validated_reason,p.root_cause,
          p.responsible_area,p.corrective_action,p.assigned_to,p.sla_due_at,p.operation_type,p.demand_type,p.team_name,p.evidence,p.created_at,p.updated_at,
          r.name regional,c.name city,u.display_name assigned_name,so.external_id service_order_number,
          so.operation service_order_operation,so.status service_order_status
        FROM protocols p
        LEFT JOIN regionals r ON r.id=p.regional_id
        LEFT JOIN cities c ON c.id=p.city_id
        LEFT JOIN users u ON u.id=p.assigned_to
        LEFT JOIN service_orders so ON so.id=p.service_order_id
        ${clause} ORDER BY CASE p.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'normal' THEN 3 ELSE 4 END,
          p.updated_at DESC${pagination}`, values);
      res.json({ data: rows, page, limit, total: count, pages: Math.max(1, Math.ceil(count / limit)) });
    } catch (error) { next(error); }
  });

  router.get('/:id', requireAuth, requirePermission('protocols.view'), async (req, res, next) => {
    try {
      if (req.params.id === 'options') return next();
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
      const cityId = req.body?.city_id || null;
      const serviceOrderId = req.body?.service_order_id || null;
      const { rows } = await query(`INSERT INTO protocols(protocol_number,title,description,status,priority,regional_id,city_id,service_order_id,source,created_by,client_code,customer_name,operation_type,demand_type,responsible_area,team_name,sla_due_at,evidence)
        VALUES('NEX-'||to_char(now(),'YYYY')||'-'||lpad(nextval('nexo_protocol_seq')::text,6,'0'),$1,$2,'new',$3,$4,$5,$6,'manual',$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)
        RETURNING *`, [title, clean(req.body?.description, 4000), priority, regionalId, cityId, serviceOrderId, req.user.id, clean(req.body?.client_code, 80), clean(req.body?.customer_name, 180), clean(req.body?.operation_type, 80), clean(req.body?.demand_type, 120), clean(req.body?.responsible_area, 120), clean(req.body?.team_name, 120), req.body?.sla_due_at || null, JSON.stringify(Array.isArray(req.body?.evidence) ? req.body.evidence.slice(0, 20) : [])]);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'created',$2,$3)`, [rows[0].id, req.user.id, JSON.stringify({ source: 'manual' })]);
      res.status(201).json({ data: rows[0] });
    } catch (error) { next(error); }
  });

  router.get('/options', requireAuth, requirePermission('protocols.view'), async (req, res, next) => {
    try {
      const scope = req.user.is_super_admin ? '' : ' WHERE r.id=ANY($1::uuid[])';
      const params = req.user.is_super_admin ? [] : [req.user.regional_ids || []];
      const [regionals, cities, users] = await Promise.all([
        query(`SELECT r.id,r.name FROM regionals r${scope} ORDER BY r.name`, params),
        query(`SELECT c.id,c.name,c.state_code,c.regional_id,r.name regional FROM cities c JOIN regionals r ON r.id=c.regional_id${req.user.is_super_admin ? '' : ' WHERE r.id=ANY($1::uuid[])'} ORDER BY c.name`, params),
        query(`SELECT id,display_name,email FROM users WHERE active=true ORDER BY display_name`),
      ]);
      res.json({ data: { regionals: regionals.rows, cities: cities.rows, users: users.rows } });
    } catch (error) { next(error); }
  });

  router.patch('/:id', requireAuth, requirePermission('protocols.manage'), async (req, res, next) => {
    try {
      const found = (await query('SELECT id,regional_id FROM protocols WHERE id=$1', [req.params.id])).rows[0];
      if (!found) return res.status(404).json({ error: 'PROTOCOL_NOT_FOUND' });
      if (!regionalAllowed(req.user, found.regional_id)) return res.status(403).json({ error: 'FORBIDDEN' });
      const fields = [['title', clean(req.body?.title, 180)], ['description', clean(req.body?.description, 4000)], ['priority', priorities.has(req.body?.priority) ? req.body.priority : undefined], ['operation_type', clean(req.body?.operation_type, 80)], ['demand_type', clean(req.body?.demand_type, 120)], ['responsible_area', clean(req.body?.responsible_area, 120)], ['corrective_action', clean(req.body?.corrective_action, 4000)], ['root_cause', clean(req.body?.root_cause, 4000)], ['validated_reason', clean(req.body?.validated_reason, 1000)], ['team_name', clean(req.body?.team_name, 120)], ['sla_due_at', req.body?.sla_due_at || null]];
      const sets = []; const values = [];
      for (const [name, value] of fields) if (value !== undefined && Object.prototype.hasOwnProperty.call(req.body || {}, name)) { values.push(value); sets.push(`${name}=$${values.length}`); }
      if (Object.prototype.hasOwnProperty.call(req.body || {}, 'evidence')) { values.push(JSON.stringify(Array.isArray(req.body.evidence) ? req.body.evidence.slice(0, 20) : [])); sets.push(`evidence=$${values.length}::jsonb`); }
      if (!sets.length) return res.status(400).json({ error: 'NO_FIELDS_TO_UPDATE' });
      const fieldCount = values.length;
      values.push(req.user.id, req.params.id);
      const { rows } = await query(`UPDATE protocols SET ${sets.join(',')},updated_by=$${fieldCount + 1},updated_at=now() WHERE id=$${fieldCount + 2} RETURNING *`, values);
      await query(`INSERT INTO protocol_events(protocol_id,event_type,actor_id,payload) VALUES($1,'updated',$2,$3)`, [req.params.id, req.user.id, JSON.stringify({ fields: sets.map((s) => s.split('=')[0]) })]);
      res.json({ data: rows[0] });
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
