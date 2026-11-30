const weekdays = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const months = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function pickupDate(from = new Date(), days = 3) {
  const date = new Date(from);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

export function formatPickupLine(date, delivery) {
  const verb = delivery ? 'Llega' : 'Retira';
  return `${verb} ${weekdays[date.getDay()]} ${date.getDate()} De ${months[date.getMonth()]}`;
}
