import bcrypt from 'bcryptjs';

const ROUNDS = 10;

export function isHash(value) {
  return typeof value === 'string' && /^\$2[aby]\$\d{2}\$/.test(value);
}

// Genera el hash bcrypt de una contraseña (síncrono o asíncrono).
export function hashPasswordSync(plain) {
  return bcrypt.hashSync(String(plain), ROUNDS);
}

export function hashPassword(plain) {
  return bcrypt.hash(String(plain), ROUNDS);
}

export function checkPasswordSync(plain, hash) {
  if (!isHash(hash)) return false;
  return bcrypt.compareSync(String(plain), hash);
}

export async function checkPassword(plain, hash) {
  if (!isHash(hash)) return false;
  return bcrypt.compare(String(plain), hash);
}
