import { expect, test } from 'vitest';
import { offerForName, offerPrice } from './offers';

const listing = {
  nombre: 'Notebook 14 Pulgadas',
  estado: 'Publicado',
  precioBase: 549990,
  precioOferta: 499990,
  ofertaInicio: '2026-10-01',
  ofertaFin: '2026-10-31',
};

test('usa el precio de oferta solo dentro de las fechas', () => {
  expect(offerPrice(listing, '2026-10-18')).toBe(499990);
  expect(offerPrice(listing, '2026-11-01')).toBeNull();
  expect(offerForName('Notebook 14 Pulgadas', [listing], '2026-10-18')).toEqual({
    price: 499990,
    base: 549990,
  });
});
