// Validaciones compartidas por todos los formularios.
// Cada función *Message devuelve '' cuando el valor es válido o el texto del error.

const LETTERS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const NAME_PATTERN = new RegExp(`^[${LETTERS}]+(?: [${LETTERS}]+)*$`);
const COMPANY_NAME_PATTERN = new RegExp(`^[${LETTERS}0-9. ]+$`);
const STREET_PATTERN = new RegExp(`^[${LETTERS}0-9 ]+$`);
const CLEAN_TEXT_PATTERN = new RegExp(`^[${LETTERS}0-9 .,¿?¡!\\n]+$`);
const LETTERS_ONLY_PATTERN = new RegExp(`^[${LETTERS} ]+$`);
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const URL_PATTERN = /^(https?:\/\/)?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=-]*)?$/;
export const MIN_BIRTH_DATE = '1940-01-01';
export const CHILE_PHONE_PREFIX = '+569';

export function todayIso(today = new Date()) {
  const date = new Date(today);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// ---- Limpieza mientras se escribe ----

export function sanitizeName(value) {
  return String(value ?? '')
    .replace(new RegExp(`[^${LETTERS} ]`, 'g'), '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 30);
}

export function sanitizeCompanyName(value) {
  return String(value ?? '')
    .replace(new RegExp(`[^${LETTERS}0-9. ]`, 'g'), '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 60);
}

export function sanitizeStreet(value) {
  return String(value ?? '')
    .replace(new RegExp(`[^${LETTERS}0-9 ]`, 'g'), '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, 30);
}

export function sanitizeLettersOnly(value, max = 200) {
  return String(value ?? '')
    .replace(new RegExp(`[^${LETTERS} ]`, 'g'), '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, max);
}

export function sanitizeCleanText(value, max = 200) {
  return String(value ?? '')
    .replace(new RegExp(`[^${LETTERS}0-9 .,¿?¡!\\n]`, 'g'), '')
    .replace(/ {2,}/g, ' ')
    .slice(0, max);
}

export function sanitizeDigits(value, max = 20) {
  return String(value ?? '').replace(/\D/g, '').slice(0, max);
}

export function formatChileanPhone(value) {
  const raw = String(value ?? '');
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits === '5' || digits === '56' || digits === '569') {
    return CHILE_PHONE_PREFIX;
  }
  if (digits.startsWith('569')) {
    return `${CHILE_PHONE_PREFIX}${digits.slice(3, 11)}`;
  }
  if (digits.startsWith('9') && digits.length === 9 && !raw.startsWith('+')) {
    return `${CHILE_PHONE_PREFIX}${digits.slice(1, 9)}`;
  }
  return `${CHILE_PHONE_PREFIX}${digits.slice(0, 8)}`;
}

// ---- Validaciones ----

export function nameMessage(value, field = 'nombre') {
  const text = String(value ?? '').trim();
  if (!text) return `Ingresa tu ${field}`;
  if (!NAME_PATTERN.test(text)) return `El ${field} solo puede contener letras`;
  if (text.length < 2) return `El ${field} debe tener al menos 2 letras`;
  if (text.length > 30) return `El ${field} admite hasta 30 caracteres`;
  return '';
}

export function companyNameMessage(value, label = 'el nombre de la empresa') {
  const text = String(value ?? '').trim();
  if (!text) return `Ingresa ${label}`;
  if (!COMPANY_NAME_PATTERN.test(text)) {
    return 'El nombre de la empresa solo admite letras, números, puntos y espacios';
  }
  if (!new RegExp(`[${LETTERS}]`).test(text)) {
    return 'El nombre de la empresa debe contener letras';
  }
  if (text.length < 2) return 'Debe tener al menos 2 caracteres';
  if (text.length > 60) return 'Admite hasta 60 caracteres';
  return '';
}

export function lettersOnlyMessage(value, label = 'el texto', { min = 2, max = 200, required = false } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return required ? `Ingresa ${label}` : '';
  if (!LETTERS_ONLY_PATTERN.test(text)) return 'Solo se admiten letras y espacios';
  if (text.length < min) return `Debe tener al menos ${min} caracteres`;
  if (text.length > max) return `Admite hasta ${max} caracteres`;
  return '';
}

export function cleanTextMessage(value, label = 'el texto', { min = 2, max = 200, required = false } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return required ? `Ingresa ${label}` : '';
  if (!CLEAN_TEXT_PATTERN.test(text)) return 'No se admiten símbolos especiales';
  if (text.length < min) return `Debe tener al menos ${min} caracteres`;
  if (text.length > max) return `Admite hasta ${max} caracteres`;
  return '';
}

export function textMessage(value, label, { min = 2, max = 30, required = true } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return required ? `Ingresa ${label}` : '';
  if (text.length < min) return `Debe tener al menos ${min} caracteres`;
  if (text.length > max) return `Admite hasta ${max} caracteres`;
  return '';
}

export function emailMessage(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Ingresa tu correo electrónico';
  if (text.length > 50) return 'El correo admite hasta 50 caracteres';
  if (!EMAIL_PATTERN.test(text)) return 'Ingresa un correo válido (ej: nombre@correo.cl)';
  return '';
}

export function phoneMessage(value) {
  const text = String(value ?? '').trim();
  if (!text || text === CHILE_PHONE_PREFIX) return 'Ingresa tu teléfono';
  if (text.startsWith('+569')) {
    const rest = text.slice(4);
    if (!/^\d+$/.test(rest)) return 'El teléfono solo puede contener números';
    if (rest.length !== 8) return 'El teléfono debe tener 8 dígitos después de +569';
    return '';
  }
  if (!/^\d+$/.test(text)) return 'El teléfono solo puede contener números';
  if (text.length !== 9) return 'El teléfono debe tener 9 dígitos';
  return '';
}

export function birthDateMessage(value, { adult = false, today = new Date() } = {}) {
  if (!value) return 'Ingresa tu fecha de nacimiento';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'La fecha de nacimiento no es válida';
  const birth = new Date(`${value}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return 'La fecha de nacimiento no es válida';
  if (value > todayIso(today)) return 'La fecha de nacimiento no puede ser futura';
  if (value < MIN_BIRTH_DATE) return 'La fecha debe ser posterior al 01/01/1940';
  if (adult) {
    const limit = new Date(today);
    limit.setFullYear(limit.getFullYear() - 18);
    if (value > todayIso(limit)) return 'Debes ser mayor de edad';
  }
  return '';
}

export function streetMessage(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Ingresa la calle';
  if (!STREET_PATTERN.test(text)) return 'La calle solo puede tener letras, números y espacios';
  if (!new RegExp(`[${LETTERS}]`).test(text)) return 'La calle debe contener letras';
  if (text.length < 3) return 'La calle debe tener al menos 3 caracteres';
  if (text.length > 30) return 'La calle admite hasta 30 caracteres';
  return '';
}

export function streetNumberMessage(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Ingresa el número';
  if (!/^\d+$/.test(text)) return 'El número solo puede contener dígitos';
  if (Number(text) < 1) return 'El número debe ser mayor que 0';
  if (text.length > 5) return 'El número admite hasta 5 dígitos';
  return '';
}

export function passwordMessage(value) {
  const text = String(value ?? '');
  if (!text.trim()) return 'Ingresa tu contraseña';
  if (/\s/.test(text)) return 'La contraseña no puede tener espacios';
  if (text.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (text.length > 72) return 'La contraseña admite hasta 72 caracteres';
  if (!/[A-Za-z]/.test(text) || !/\d/.test(text)) {
    return 'La contraseña debe combinar letras y números';
  }
  return '';
}

export function confirmPasswordMessage(password, confirm) {
  if (!String(confirm ?? '').trim()) return 'Confirma tu contraseña';
  if (password !== confirm) return 'Las contraseñas no coinciden';
  return '';
}

export function moneyMessage(value, label = 'el precio', { min = 1, max = 999999999 } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return `Ingresa ${label}`;
  if (!/^\d+$/.test(text)) return 'Solo se admiten números enteros';
  const number = Number(text);
  if (number < min) return `Debe ser mayor o igual a ${min}`;
  if (number > max) return 'El monto es demasiado alto';
  return '';
}

export function integerMessage(value, label = 'la cantidad', { min = 0, max = 100000 } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return `Ingresa ${label}`;
  if (!/^\d+$/.test(text)) return 'Solo se admiten números enteros';
  const number = Number(text);
  if (number < min) return `Debe ser mayor o igual a ${min}`;
  if (number > max) return `Debe ser menor o igual a ${max}`;
  return '';
}

export function urlMessage(value, { required = false } = {}) {
  const text = String(value ?? '').trim();
  if (!text) return required ? 'Ingresa el sitio web' : '';
  if (text.length > 60) return 'El sitio web admite hasta 60 caracteres';
  if (!URL_PATTERN.test(text)) return 'Ingresa un sitio web válido (ej: https://mitienda.cl)';
  return '';
}

// Devuelve solo los campos con error.
export function collectErrors(checks) {
  return Object.fromEntries(Object.entries(checks).filter(([, message]) => Boolean(message)));
}
