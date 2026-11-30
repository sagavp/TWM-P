import { expect, test } from 'vitest';
import {
  birthDateMessage,
  cleanTextMessage,
  collectErrors,
  companyNameMessage,
  emailMessage,
  formatChileanPhone,
  lettersOnlyMessage,
  nameMessage,
  passwordMessage,
  phoneMessage,
  sanitizeCleanText,
  sanitizeCompanyName,
  sanitizeDigits,
  sanitizeLettersOnly,
  sanitizeName,
  sanitizeStreet,
  streetMessage,
  streetNumberMessage,
  urlMessage,
} from './validators';

const today = new Date('2026-11-19T12:00:00');

test('el nombre y el apellido solo aceptan letras sin apóstrofes ni guiones', () => {
  expect(nameMessage('Ana María')).toBe('');
  expect(nameMessage("O'Higgins", 'apellido')).toBe('El apellido solo puede contener letras');
  expect(nameMessage('Juan-Pablo')).toBe('El nombre solo puede contener letras');
  expect(nameMessage('Ana123')).toBe('El nombre solo puede contener letras');
  expect(nameMessage('$$$', 'apellido')).toBe('El apellido solo puede contener letras');
  expect(nameMessage('')).toBe('Ingresa tu nombre');
  expect(sanitizeName("An4a'-!")).toBe('Ana');
});

test('nombre de empresa y textos limpios bloquean símbolos especiales', () => {
  expect(companyNameMessage('Enbu SpA')).toBe('');
  expect(companyNameMessage('Enbu@#$')).toBe(
    'El nombre de la empresa solo admite letras, números, puntos y espacios',
  );
  expect(sanitizeCompanyName("Enbu's-Shop @#$!")).toBe('EnbusShop ');
  expect(sanitizeLettersOnly('Descuento 50% @#$')).toBe('Descuento ');
  expect(lettersOnlyMessage('Solicitud por volumen')).toBe('');
  expect(lettersOnlyMessage('Solicitud 123')).toBe('Solo se admiten letras y espacios');
  expect(sanitizeCleanText('¿Tiene stock? Sí, 10! @#$%')).toBe('¿Tiene stock? Sí, 10! ');
  expect(cleanTextMessage('Todo bien, gracias.')).toBe('');
  expect(cleanTextMessage('Mal @#$')).toBe('No se admiten símbolos especiales');
});

test('la fecha de nacimiento no puede ser futura', () => {
  expect(birthDateMessage('2030-01-01', { today })).toBe('La fecha de nacimiento no puede ser futura');
  expect(birthDateMessage('1930-01-01', { today })).toBe('La fecha debe ser posterior al 01/01/1940');
  expect(birthDateMessage('1990-05-01', { today })).toBe('');
  expect(birthDateMessage('2015-05-01', { today, adult: true })).toBe('Debes ser mayor de edad');
});

test('teléfono chileno con autocompletado +569 y número de calle', () => {
  expect(formatChileanPhone('')).toBe('+569');
  expect(formatChileanPhone('+56')).toBe('+569');
  expect(formatChileanPhone('+56912345678')).toBe('+56912345678');
  expect(formatChileanPhone('912345678')).toBe('+56912345678');
  expect(phoneMessage('+569')).toBe('Ingresa tu teléfono');
  expect(phoneMessage('+5691234')).toBe('El teléfono debe tener 8 dígitos después de +569');
  expect(phoneMessage('+56912345678')).toBe('');
  expect(phoneMessage('91234abc')).toBe('El teléfono solo puede contener números');
  expect(phoneMessage('91234')).toBe('El teléfono debe tener 9 dígitos');
  expect(phoneMessage('912345678')).toBe('');
  expect(streetNumberMessage('12a')).toBe('El número solo puede contener dígitos');
  expect(streetNumberMessage('0')).toBe('El número debe ser mayor que 0');
  expect(streetNumberMessage('45')).toBe('');
  expect(sanitizeDigits('9a1-2', 9)).toBe('912');
});

test('la calle no admite símbolos', () => {
  expect(streetMessage('Los Aromos 2')).toBe('');
  expect(streetMessage('Calle #$%')).toBe('La calle solo puede tener letras, números y espacios');
  expect(streetMessage('1234')).toBe('La calle debe contener letras');
  expect(sanitizeStreet('Av. Grecia #2')).toBe('Av Grecia 2');
});

test('correo, contraseña y sitio web', () => {
  expect(emailMessage('ana@correo')).toBe('Ingresa un correo válido (ej: nombre@correo.cl)');
  expect(emailMessage('ana@correo.cl')).toBe('');
  expect(passwordMessage('corta1')).toBe('La contraseña debe tener al menos 8 caracteres');
  expect(passwordMessage('solotexto')).toBe('La contraseña debe combinar letras y números');
  expect(passwordMessage('Secreta123')).toBe('');
  expect(urlMessage('mitienda.cl')).toBe('');
  expect(urlMessage('https://enbu.cl/tienda')).toBe('');
  expect(urlMessage('no es web')).toBe('Ingresa un sitio web válido (ej: https://mitienda.cl)');
  expect(urlMessage('cualquiercosa')).toBe('Ingresa un sitio web válido (ej: https://mitienda.cl)');
  expect(collectErrors({ a: '', b: 'mal' })).toEqual({ b: 'mal' });
});
