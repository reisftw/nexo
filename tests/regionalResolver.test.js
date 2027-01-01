import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRegionalKey, resolveRegionalCity } from '../src/api/regionalResolver.js';

const cities = [
  { id: 'betim', name: 'Betim', state_code: 'MG', regional_id: 'r1', regional: 'Metropolitana' },
  { id: 'sao-paulo', name: 'São Paulo', state_code: 'SP', regional_id: 'r2', regional: 'Sudeste' },
  { id: 'sao-paulo-mg', name: 'São Paulo', state_code: 'MG', regional_id: 'r3', regional: 'Centro' },
];
const resolver = { cities, aliasMap: new Map([['brumadim', 'betim']]), byKey: new Map([
  ['betim|MG', [cities[0]]], ['betim', [cities[0]]], ['sao paulo|SP', [cities[1]]], ['sao paulo|MG', [cities[2]]], ['sao paulo', [cities[1], cities[2]]],
]) };

test('normalizes accents and punctuation for official matching', () => {
  assert.equal(normalizeRegionalKey(' São-Paulo / MG '), 'sao paulo mg');
});

test('resolves by city and UF, preferring the official record', () => {
  assert.equal(resolveRegionalCity(resolver, { city: 'SÃO PAULO', state: 'sp' }).city.id, 'sao-paulo');
});

test('uses a manually registered alias without inventing a city', () => {
  const result = resolveRegionalCity(resolver, { city: 'Brumadim', state: 'MG' });
  assert.equal(result.source, 'alias');
  assert.equal(result.city.id, 'betim');
});

test('keeps ambiguous names pending when UF is unavailable', () => {
  assert.equal(resolveRegionalCity(resolver, { city: 'São Paulo' }).status, 'ambiguous');
});
