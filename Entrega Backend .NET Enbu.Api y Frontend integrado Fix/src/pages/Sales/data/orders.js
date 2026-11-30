function isoDaysAgo(days) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export const orders = [
  {
    numero: '1042',
    fecha: isoDaysAgo(4),
    comprador: 'Camila Soto',
    estado: 'Entregado',
    requiereDespacho: true,
    productos: ['Notebook 14 Pulgadas'],
  },
  {
    numero: '1038',
    fecha: isoDaysAgo(12),
    comprador: 'Andrés Muñoz',
    estado: 'Enviado',
    requiereDespacho: true,
    productos: ['Audífonos Inalámbricos'],
  },
  {
    numero: '1015',
    fecha: isoDaysAgo(20),
    comprador: 'Valentina Rojas',
    estado: 'En Preparación',
    requiereDespacho: false,
    productos: ['Clases De Matemática'],
  },
  {
    numero: '980',
    fecha: isoDaysAgo(50),
    comprador: 'Pedro Lagos',
    estado: 'Recibido',
    requiereDespacho: true,
    productos: ['Café En Grano 1 Kg'],
  },
];
