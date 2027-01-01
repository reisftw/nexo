const clean = (value) => String(value ?? '').trim();

export function normalizeRegionalKey(value) {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .toLowerCase()
    .trim();
}

export async function loadRegionalResolver(query) {
  const [{ rows: cities }, { rows: aliases }] = await Promise.all([
    query(`SELECT c.id,c.name,c.state_code,c.regional_id,r.name regional
             FROM cities c LEFT JOIN regionals r ON r.id=c.regional_id
            WHERE c.active IS DISTINCT FROM false`),
    query('SELECT normalized_alias,city_id FROM regional_city_aliases'),
  ]);
  const byKey = new Map();
  for (const city of cities) {
    const key = `${normalizeRegionalKey(city.name)}|${clean(city.state_code).toUpperCase()}`;
    const list = byKey.get(key) || [];
    list.push(city);
    byKey.set(key, list);
    const withoutUf = normalizeRegionalKey(city.name);
    const broad = byKey.get(withoutUf) || [];
    broad.push(city);
    byKey.set(withoutUf, broad);
  }
  const aliasMap = new Map(aliases.map((row) => [row.normalized_alias, row.city_id]));
  return { cities, byKey, aliasMap };
}

export function resolveRegionalCity(resolver, { city, state = '', regional = '' } = {}) {
  const name = normalizeRegionalKey(city);
  if (!name) return { status: 'missing', city: null };
  const uf = clean(state).toUpperCase();
  const aliasId = resolver.aliasMap.get(name);
  if (aliasId) {
    const match = resolver.cities.find((item) => item.id === aliasId);
    if (match) return { status: 'resolved', city: match, source: 'alias' };
  }
  const exact = resolver.byKey.get(`${name}|${uf}`) || (uf ? [] : resolver.byKey.get(name) || []);
  const candidates = exact.length ? exact : resolver.byKey.get(name) || [];
  if (!candidates.length) return { status: 'unknown', city: null };
  if (candidates.length === 1) return { status: 'resolved', city: candidates[0], source: 'revo' };
  const regionalKey = normalizeRegionalKey(regional);
  const narrowed = regionalKey
    ? candidates.filter((item) => normalizeRegionalKey(item.regional) === regionalKey)
    : [];
  if (narrowed.length === 1) return { status: 'resolved', city: narrowed[0], source: 'revo' };
  return { status: 'ambiguous', city: null, candidates };
}
