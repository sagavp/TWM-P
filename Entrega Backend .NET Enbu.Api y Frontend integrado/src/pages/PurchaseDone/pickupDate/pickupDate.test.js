import { expect, test } from 'vitest';
import { formatPickupLine, pickupDate } from './pickupDate';

test('escribe la fecha de retiro como en el frame', () => {
  expect(formatPickupLine(new Date(2026, 8, 7), false)).toBe('Retira Lunes 7 De Septiembre');
  expect(formatPickupLine(new Date(2026, 8, 7), true)).toBe('Llega Lunes 7 De Septiembre');
});

test('calcula el retiro tres días después', () => {
  const date = pickupDate(new Date(2026, 9, 18));
  expect(date.getDate()).toBe(21);
  expect(date.getMonth()).toBe(9);
});
