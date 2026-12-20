import { expect, test } from 'bun:test';
import { classifyTerrain } from '../../Shared/terrain';
import { regionForRoom } from '../../Frontend/src/regions';

test('terrain uses state and district before ambiguous town names', () => {
  expect(classifyTerrain('Pali', 'Himachal Pradesh')).toBe('snow');
  expect(classifyTerrain('Mandvi', 'Gujarat', 'Kachchh')).toBe('dune');
  expect(classifyTerrain('Panaji', 'Goa')).toBe('backwater');
  expect(classifyTerrain('Tura', 'Meghalaya')).toBe('cloud');
  expect(classifyTerrain('Goalpara', 'Assam')).toBe('cloud');
  expect(classifyTerrain('Palitana', 'Gujarat')).toBe('open');
  expect(classifyTerrain('Udaipur', 'Tripura')).toBe('cloud');
  expect(classifyTerrain('Manali', 'Tamil Nadu')).toBe('open');
  expect(classifyTerrain('Pali', 'Maharashtra')).toBe('open');
  expect(classifyTerrain('Jammu', 'Jammu and Kashmir')).toBe('snow');
});

test('stored trip terrain overrides name matching, with a fallback for old trips', () => {
  expect(regionForRoom(undefined, 'Manali', 'cloud').id).toBe('cloud');
  expect(regionForRoom(undefined, 'Manali', 'open').id).toBe('open');
  expect(regionForRoom(undefined, 'Manali, Himachal Pradesh').id).toBe('snow');
});
