import { expect, test } from 'vitest';
import { api, apiEnabled, unwrapApiPayload } from './api';

test('los tests no llaman al API', async () => {
  expect(apiEnabled()).toBe(false);
  expect(await api('/api/salud')).toBeNull();
});

test('desempaqueta respuestas con el formato estandarizado { success, message, data, errors }', () => {
  expect(
    unwrapApiPayload({
      success: true,
      message: 'Usuarios obtenidos.',
      data: [{ id: 1, nombre: 'Ana Soto', correo: 'ana@mail.com' }],
      errors: null,
    }),
  ).toEqual([{ id: 1, nombre: 'Ana Soto', correo: 'ana@mail.com' }]);
});
