export function formatCartPrice(value) {
  return `$${Number(value).toLocaleString('es-CL')}`;
}
