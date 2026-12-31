import pg from 'pg';
import { withClient, query } from './db.js';
import { loadRegionalResolver, normalizeRegionalKey, resolveRegionalCity } from './regionalResolver.js';

const clean = (value) => String(value ?? '').trim();
const first = (row, names, fallback = '') => {
  for (const name of names) if (row?.[name] !== undefined && clean(row[name])) return row[name];
  return fallback;
};
const json = (value) => (value && typeof value === 'object' ? value : {});
const sourceTime = (row) => first(row, ['updated_at', 'atualizado_em', 'updatedAt', 'created_at']);
const sourceId = (row) => clean(first(row, ['id', 'source_id', 'codigo', 'codigo_regional', 'codigo_cidade', 'uid']));
const sourceName = (row) => clean(first(row, ['nome', 'name', 'descricao', 'cidade', 'regional']));
const state = (row) => clean(first(row, ['uf', 'state_code', 'estado', 'sigla_uf'])).toUpperCase();

function readOnlyPool() {
  const url = clean(process.env.RETIRADAS_DATABASE_URL);
  if (!url) throw new Error('RETIRADAS_DATABASE_URL_NOT_CONFIGURED');
  return new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 5000, options: '-c default_transaction_read_only=on' });
}

async function readSourceTables(source) {
  const client = await source.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const read = async (table) => (await client.query(`SELECT * FROM ${table}`)).rows;
    const data = { regionals: await read('regionais'), cities: await read('regional_cidades'), responsibles: await read('regional_responsaveis') };
    await client.query('ROLLBACK');
    return data;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally { client.release(); }
}

export function responsibleShape(row) {
  const payload = json(row.source_payload);
  const papel = clean(payload.papelOperacional || payload.papel_operacional || row.papel_operacional || row.role).toLowerCase();
  const rawType = clean(first(row, ['tipo', 'team_type', 'area', 'grupo', 'equipe'])).toLowerCase();
  const teamCandidate = clean(payload.equipeOperacional || payload.equipe_operacional || payload.area || payload.grupo || rawType).toLowerCase();
  const teamType = ['field_service', 'field', 'fieldservice'].includes(teamCandidate) ? 'field_service' : 'delivery';
  const role = ['lider', 'supervisor', 'backoffice'].includes(papel)
    ? papel
    : (['lider', 'supervisor', 'backoffice'].includes(rawType) ? rawType : 'backoffice');
  const rawCities = payload.cidades || payload.cities || row.cidades || row.cities || [];
  const cities = Array.isArray(rawCities) ? rawCities.map((city) => clean(typeof city === 'object' ? city.nome || city.name : city)).filter(Boolean) : [];
  return { teamType, role, payload, cities, teamName: clean(payload.equipeNome || payload.nomeEquipe || payload.equipe || row.equipe_nome || row.equipe) };
}

function regionalGroupRows(regional) {
  const payload = json(regional.source_payload);
  const groups = payload.gruposOperacionais || payload.grupos_operacionais || {};
  const result = [];
  for (const [teamType, group] of Object.entries(groups)) {
    if (!['delivery', 'field_service'].includes(teamType) || !group) continue;
    for (const role of ['lider', 'supervisor']) if (group[role]) result.push({ ...group[role], tipo: teamType, regional_id: sourceId(regional), regional: sourceName(regional), source_id: `${sourceId(regional)}:${teamType}:${role}`, source_payload: { ...group[role], papelOperacional: role, equipeOperacional: teamType } });
    for (const [index, person] of (Array.isArray(group.backoffices) ? group.backoffices : []).entries()) result.push({ ...person, tipo: teamType, regional_id: sourceId(regional), regional: sourceName(regional), source_id: `${sourceId(regional)}:${teamType}:backoffice:${index}`, source_payload: { ...person, papelOperacional: 'backoffice', equipeOperacional: teamType } });
  }
  return result;
}

async function upsertStructure(client, sourceData) {
  const regionalMap = new Map();
  let regionalsImported = 0;
  for (const row of sourceData.regionals) {
    const id = sourceId(row), name = sourceName(row);
    if (!name) continue;
    const existing = (await client.query('SELECT id FROM regionals WHERE (source_system=$1 AND source_id=$2) OR lower(name)=lower($3) ORDER BY (source_id=$2) DESC LIMIT 1', ['revo', id || null, name])).rows[0];
    const result = existing
      ? await client.query(`UPDATE regionals SET name=$1,state_code=$2,active=$3,source_id=COALESCE(source_id,$4),source_system='revo',source_updated_at=$5,updated_at=now() WHERE id=$6 AND manual_override=false RETURNING id`, [name, state(row), row.ativo !== false && row.active !== false, id || null, sourceTime(row) || null, existing.id])
      : await client.query(`INSERT INTO regionals(name,state_code,active,source_id,source_system,source_updated_at) VALUES($1,$2,$3,$4,'revo',$5) RETURNING id`, [name, state(row), row.ativo !== false && row.active !== false, id || null, sourceTime(row) || null]);
    if (result.rows[0]) regionalMap.set(id || name, result.rows[0].id);
    regionalsImported += result.rows[0] ? 1 : 0;
  }
  let citiesImported = 0;
  for (const row of sourceData.cities) {
    const id = sourceId(row), name = sourceName(row), regionalSource = clean(first(row, ['regional_id', 'regionalId', 'region_id']));
    const regionalId = regionalMap.get(regionalSource) || regionalMap.get(clean(first(row, ['regional', 'regional_nome']))) || null;
    if (!name || !regionalId) continue;
    const payload = json(row.source_payload);
    const result = await client.query(`INSERT INTO cities(name,state_code,regional_id,active,city_type,source_id,source_system,normalized_name,source_updated_at) VALUES($1,$2,$3,$4,$5,$6,'revo',$7,$8) ON CONFLICT(name,state_code) DO UPDATE SET regional_id=CASE WHEN cities.manual_override THEN cities.regional_id ELSE EXCLUDED.regional_id END,active=EXCLUDED.active,city_type=EXCLUDED.city_type,source_id=COALESCE(cities.source_id,EXCLUDED.source_id),source_system='revo',normalized_name=EXCLUDED.normalized_name,source_updated_at=EXCLUDED.source_updated_at RETURNING id`, [name,state(row),regionalId,row.ativo !== false && row.active !== false,clean(row.tipo || payload.tipo) || 'Comum',id || null,normalizeRegionalKey(name),sourceTime(row) || null]);
    if (result.rows[0]) citiesImported++;
  }
  let responsiblesImported = 0;
  const teamConfigs = new Map();
  const regionalRows = sourceData.regionals.flatMap(regionalGroupRows);
  const sourceResponsibles = [...sourceData.responsibles, ...regionalRows];
  const uniqueResponsibles = new Map();
  for (const row of sourceResponsibles) {
    const id = sourceId(row), name = sourceName(row), regionalSource = clean(first(row, ['regional_id', 'regionalId', 'region_id']));
    const regionalKey = regionalSource || clean(first(row, ['regional', 'regional_nome'])) || clean(first(row, ['regional_id', 'regionalId']));
    const regionalId = regionalMap.get(regionalKey) || regionalMap.get(clean(first(row, ['regional', 'regional_nome']))) || (sourceData.regionals.length === 1 ? regionalMap.values().next().value : null);
    if (!regionalId || !name && !row.email && !row.telefone) continue;
    const shape = responsibleShape(row);
    const identity = `${regionalId}|${shape.teamType}|${shape.role}|${clean(row.email || row.telefone || name).toLowerCase()}`;
    if (uniqueResponsibles.has(identity)) {
      const previous = uniqueResponsibles.get(identity);
      shape.cities = [...new Set([...(previous.shape.cities || []), ...shape.cities])];
      await client.query(`UPDATE regional_responsibles SET source_payload=source_payload || jsonb_build_object('cidades',$1::jsonb),source_updated_at=COALESCE($2,source_updated_at),updated_at=now() WHERE regional_id=$3 AND lower(name)=lower($4) AND role=$5 AND team_type=$6 AND manual_override=false`, [JSON.stringify(shape.cities), sourceTime(row) || null, regionalId, name, shape.role, shape.teamType]);
      previous.shape.cities = shape.cities;
      continue;
    }
    uniqueResponsibles.set(identity, { shape });
    const payload = { ...shape.payload, cidades: shape.cities };
    const result = await client.query(`INSERT INTO regional_responsibles(regional_id,name,email,phone,role,team_type,active,source_payload,source_id,source_system,source_updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'revo',$10) ON CONFLICT DO NOTHING RETURNING id`, [regionalId,name,clean(row.email),clean(row.telefone || row.phone),shape.role,shape.teamType,row.ativo !== false && row.active !== false,JSON.stringify(payload),id || null,sourceTime(row) || null]);
    if (!result.rows[0] && id) await client.query(`UPDATE regional_responsibles SET regional_id=$1,name=$2,email=$3,phone=$4,role=$5,team_type=$6,active=$7,source_payload=$8,source_updated_at=$9,updated_at=now() WHERE source_system='revo' AND source_id=$10 AND manual_override=false`, [regionalId,name,clean(row.email),clean(row.telefone || row.phone),shape.role,shape.teamType,row.ativo !== false && row.active !== false,JSON.stringify(payload),sourceTime(row) || null,id]);
    const config = teamConfigs.get(regionalId) || { delivery: { lider: {}, supervisor: {}, backoffices: [] }, field_service: { lider: {}, supervisor: {}, backoffices: [] } };
    const person = { nome: name, email: clean(row.email), telefone: clean(row.telefone || row.phone), cidades: shape.cities, equipe: shape.teamName };
    if (shape.role === 'lider' || shape.role === 'supervisor') config[shape.teamType][shape.role] = person;
    else config[shape.teamType].backoffices.push(person);
    teamConfigs.set(regionalId, config);
    responsiblesImported++;
  }
  for (const [regionalId, config] of teamConfigs) await client.query('UPDATE regionals SET team_config=$1,updated_at=now() WHERE id=$2 AND manual_override=false', [JSON.stringify(config), regionalId]);
  const currentSourceIds = [...new Set(sourceResponsibles.map(sourceId).filter(Boolean))];
  if (currentSourceIds.length) await client.query(`UPDATE regional_responsibles SET active=false,updated_at=now() WHERE source_system='revo' AND manual_override=false AND source_id IS NOT NULL AND source_id <> ALL($1::text[])`, [currentSourceIds]);
  else await client.query(`UPDATE regional_responsibles SET active=false,updated_at=now() WHERE source_system='revo' AND manual_override=false AND source_id IS NOT NULL`);
  return { regionalMap, regionalsImported, citiesImported, responsiblesImported };
}

async function recordIssue(client, kind, rawCity, rawState, rawRegional, orderId) {
  const key = `${kind}|${normalizeRegionalKey(rawCity)}|${clean(rawState).toUpperCase()}|${normalizeRegionalKey(rawRegional)}`;
  await client.query(`INSERT INTO regional_resolution_issues(kind,raw_city,raw_state,raw_regional,normalized_key,sample_order_ids) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(kind,normalized_key,status) DO UPDATE SET occurrences=regional_resolution_issues.occurrences+1,last_seen=now(),sample_order_ids=CASE WHEN jsonb_array_length(regional_resolution_issues.sample_order_ids)<10 THEN regional_resolution_issues.sample_order_ids || $6::jsonb ELSE regional_resolution_issues.sample_order_ids END`, [kind,clean(rawCity),clean(rawState).toUpperCase(),clean(rawRegional),key,JSON.stringify(orderId ? [orderId] : [])]);
}

export async function relinkOfficialRegionalization(client = null) {
  const work = async (dbClient) => {
    const resolver = await loadRegionalResolver((sql, params) => dbClient.query(sql, params));
    const orders = (await dbClient.query(`SELECT id,source_city,source_regional,payload->>'state_code' source_state FROM service_orders WHERE NULLIF(trim(source_city),'') IS NOT NULL`)).rows;
    let relinked = 0, unresolved = 0;
    for (const order of orders) {
      const result = resolveRegionalCity(resolver, { city: order.source_city, state: order.source_state, regional: order.source_regional });
      if (result.status === 'resolved') {
        await dbClient.query(`UPDATE service_orders SET city_id=$1,city_resolution_source='revo',regional_resolution_source='revo',updated_at=now() WHERE id=$2`, [result.city.id, order.id]);
        relinked++;
      } else {
        unresolved++;
        await recordIssue(dbClient, result.status === 'ambiguous' ? 'ambiguous_city' : 'unknown_city', order.source_city, order.source_state, order.source_regional, order.id);
      }
    }
    const noCity = (await dbClient.query(`SELECT id,source_regional FROM service_orders WHERE NULLIF(trim(source_city),'') IS NULL`)).rows;
    for (const order of noCity) { unresolved++; await recordIssue(dbClient, 'order_without_city', '', '', order.source_regional, order.id); }
    return { relinked, unresolved };
  };
  return client ? work(client) : withClient(async (c) => work(c));
}

export async function syncRevoStructure({ actorId = null, dryRun = false } = {}) {
  const source = readOnlyPool();
  let sourceData;
  try { sourceData = await readSourceTables(source); } finally { await source.end(); }
  if (dryRun) return { source: { regionals: sourceData.regionals.length, cities: sourceData.cities.length, responsibles: sourceData.responsibles.length }, dryRun: true };
  const run = (await query(`INSERT INTO regional_sync_runs(status) VALUES('running') RETURNING id`)).rows[0];
  try {
    const result = await withClient(async (client) => {
      await client.query('BEGIN');
      try {
        const imported = await upsertStructure(client, sourceData);
        const relink = await relinkOfficialRegionalization(client);
        const unresolved = (await client.query("SELECT count(*)::int total FROM regional_resolution_issues WHERE status='pending'")).rows[0].total;
        await client.query('COMMIT');
        return { ...imported, ...relink, unresolved };
      } catch (error) { await client.query('ROLLBACK'); throw error; }
    });
    await query(`UPDATE regional_sync_runs SET status='completed',regionals_imported=$1,cities_imported=$2,responsibles_imported=$3,orders_relinked=$4,unresolved_count=$5,finished_at=now() WHERE id=$6`, [result.regionalsImported,result.citiesImported,result.responsiblesImported,result.relinked,result.unresolved,run.id]);
    return { runId: run.id, ...result };
  } catch (error) {
    await query(`UPDATE regional_sync_runs SET status='failed',error_message=$1,finished_at=now() WHERE id=$2`, [clean(error.message).slice(0,500),run.id]);
    throw error;
  }
}
