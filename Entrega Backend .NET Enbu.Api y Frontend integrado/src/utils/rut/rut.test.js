import { expect, test } from 'vitest';
import { clampRut, formatRut, isValidRut, rutLimitMessage, rutMessage, sameRut } from './rut';

test('acepta un RUT de hasta 10 dígitos y valida módulo 11', () => {
  expect(rutLimitMessage('12.345.678-5')).toBe('');
  expect(rutLimitMessage('21-K')).toBe('Ingresa un RUT con formato 12.345.678-5');
  expect(rutLimitMessage('12.345.678-9')).toBe('El dígito verificador del RUT no es válido');
  expect(rutLimitMessage('12345678901')).toBe('El RUT admite como máximo 10 dígitos');
  expect(clampRut('12345678901')).toBe('1234567890');
  expect(clampRut('12.345.678-k')).toBe('12.345.678-K');
});

test('completa el RUT con puntos y guion mientras se escribe', () => {
  expect(formatRut('1')).toBe('1');
  expect(formatRut('12')).toBe('1-2');
  expect(formatRut('123456785')).toBe('12.345.678-5');
  expect(formatRut('12.345.678-5')).toBe('12.345.678-5');
  expect(formatRut('7654321k')).toBe('7.654.321-K');
  expect(formatRut('12k34')).toBe('123-4');
  expect(formatRut('abc12345678599')).toBe('12.345.678-5');
});

test('valida el dígito verificador', () => {
  expect(isValidRut('12.345.678-5')).toBe(true);
  expect(isValidRut('11.111.111-1')).toBe(true);
  expect(isValidRut('12.345.678-9')).toBe(false);
  expect(rutMessage('12.345.678-9')).toBe('El dígito verificador del RUT no es válido');
  expect(rutMessage('12-3')).toBe('Ingresa un RUT con formato 12.345.678-5');
  expect(rutMessage('')).toBe('');
  expect(sameRut('12345678-5', '12.345.678-5')).toBe(true);
});
