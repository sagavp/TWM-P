import { expect, test } from 'vitest';
import { formatCartPrice } from './formatCartPrice';

test('formatea el precio como en el frame del carro', () => {
  expect(formatCartPrice(13990)).toBe('$13.990');
  expect(formatCartPrice(0)).toBe('$0');
});
