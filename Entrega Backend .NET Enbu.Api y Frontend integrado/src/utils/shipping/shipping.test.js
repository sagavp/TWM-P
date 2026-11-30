import { expect, test } from 'vitest';
import { shippingCost } from './shipping';

test('cobra la zona y suma por el peso', () => {
  expect(shippingCost('Metropolitana', 1.4)).toBe(3990 + 1000);
  expect(shippingCost('Ñuble', 0.2)).toBe(6990 + 500);
  expect(shippingCost('Otra', 0)).toBe(8990);
});
