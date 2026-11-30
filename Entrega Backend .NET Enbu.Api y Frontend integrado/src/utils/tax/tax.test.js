import { expect, test } from 'vitest';
import { ivaLabel, taxParts } from './tax';

test('separa el neto y el IVA de un total con impuesto incluido', () => {
  expect(taxParts(119000)).toEqual({ neto: 100000, iva: 19000, total: 119000 });
  expect(taxParts(0)).toEqual({ neto: 0, iva: 0, total: 0 });
  const parts = taxParts(39990);
  expect(parts.neto + parts.iva).toBe(39990);
  expect(ivaLabel()).toBe('IVA (19%)');
});
