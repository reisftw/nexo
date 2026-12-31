import test from 'node:test';
import assert from 'node:assert/strict';
import { responsibleShape } from '../src/api/revoStructureSync.js';

test('classifies explicit Delivery role independently from operational function', () => {
  const result = responsibleShape({ tipo: 'delivery', nome: 'Ana', source_payload: { papelOperacional: 'supervisor', cidades: ['Betim'] } });
  assert.equal(result.teamType, 'delivery');
  assert.equal(result.role, 'supervisor');
  assert.deepEqual(result.cities, ['Betim']);
});

test('keeps explicit Field Service backoffice separate', () => {
  const result = responsibleShape({ tipo: 'field_service', nome: 'Bruno', source_payload: { papelOperacional: 'backoffice', equipeOperacional: 'field_service', cidades: [{ nome: 'Contagem' }] } });
  assert.equal(result.teamType, 'field_service');
  assert.equal(result.role, 'backoffice');
  assert.deepEqual(result.cities, ['Contagem']);
});

test('legacy role records fall back to Delivery', () => {
  const result = responsibleShape({ tipo: 'lider', nome: 'Carlos', source_payload: {} });
  assert.equal(result.teamType, 'delivery');
  assert.equal(result.role, 'lider');
});
