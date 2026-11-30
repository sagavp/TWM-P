import { expect, test } from 'vitest';
import { checkPassword, hashPassword, isHash } from './password';

test('genera un hash bcrypt y lo verifica sin guardar el texto plano', async () => {
  const hash = await hashPassword('Secreta123');
  expect(isHash(hash)).toBe(true);
  expect(hash).not.toContain('Secreta123');
  expect(await checkPassword('Secreta123', hash)).toBe(true);
  expect(await checkPassword('otraClave1', hash)).toBe(false);
  expect(await checkPassword('Secreta123', 'Secreta123')).toBe(false);
});
