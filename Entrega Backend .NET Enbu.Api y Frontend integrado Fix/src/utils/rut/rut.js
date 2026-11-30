const MAX_DIGITS = 10;
const MAX_CLEAN_LENGTH = 9;

export function rutDigitCount(value) {
  return (String(value).match(/\d/g) || []).length;
}

export function cleanRut(value) {
  const upper = String(value ?? '').toUpperCase().replace(/[^0-9K]/g, '');
  // La K solo puede ser el dígito verificador (último carácter).
  return upper.replace(/K(?=.)/g, '').slice(0, MAX_CLEAN_LENGTH);
}

// Completa el RUT con puntos y guion mientras se escribe: 12345678K -> 12.345.678-K
export function formatRut(value) {
  const clean = cleanRut(value);
  if (clean.length <= 1) return clean;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  return `${body.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${dv}`;
}

export function rutCheckDigit(body) {
  let sum = 0;
  let factor = 2;
  for (const char of String(body).split('').reverse()) {
    sum += Number(char) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const rest = 11 - (sum % 11);
  if (rest === 11) return '0';
  if (rest === 10) return 'K';
  return String(rest);
}

export function isValidRut(value) {
  const clean = cleanRut(value);
  if (!/^\d{7,8}[0-9K]$/.test(clean)) return false;
  return rutCheckDigit(clean.slice(0, -1)) === clean.slice(-1);
}

// Mensaje de error de un RUT, o '' si es válido. Un RUT vacío lo resuelve quien llama.
export function rutMessage(value) {
  const text = String(value ?? '').trim();
  if (text === '') return '';
  const clean = cleanRut(text);
  if (!/^\d{7,8}[0-9K]$/.test(clean)) return 'Ingresa un RUT con formato 12.345.678-5';
  if (rutCheckDigit(clean.slice(0, -1)) !== clean.slice(-1)) {
    return 'El dígito verificador del RUT no es válido';
  }
  return '';
}

export function sameRut(a, b) {
  return cleanRut(a) !== '' && cleanRut(a) === cleanRut(b);
}

// Compatibilidad con el código anterior.
export function clampRut(value) {
  let digits = 0;
  let result = '';
  let hasCheck = false;

  for (const char of String(value)) {
    if (char >= '0' && char <= '9') {
      if (hasCheck || digits >= MAX_DIGITS) continue;
      digits += 1;
      result += char;
    } else if (char === '.' || char === '-') {
      result += char;
    } else if ((char === 'k' || char === 'K') && !hasCheck) {
      hasCheck = true;
      result += 'K';
    }
  }

  return result;
}

export function rutLimitMessage(value) {
  const text = String(value ?? '').trim();
  if (text === '') return '';
  const body = text.replace(/[.\-]/g, '');
  if (rutDigitCount(text) > MAX_DIGITS || !/^\d{1,10}K?$/i.test(body)) {
    return 'El RUT admite como máximo 10 dígitos';
  }
  return rutMessage(text);
}
