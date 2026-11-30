function isoDaysAgo(days) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export const purchases = [
  {
    numero: '2104',
    fecha: isoDaysAgo(6),
    vendedor: 'Taller Andino',
    estado: 'Entregado',
    requiereDespacho: true,
    productos: ['Notebook 14 Pulgadas'],
    seguimiento: {
      numero: '80030',
      courier: 'Starken',
      entrega: '7 De Septiembre',
      destino: 'Chillán',
      eventos: [
        { texto: 'Pago Confirmado', cuando: '3 De Septiembre 15:46' },
        { texto: 'Pedido Enviado', cuando: '4 De Septiembre 20:30' },
        { texto: 'En Chillán', cuando: '6 De Septiembre 14:32' },
        { texto: 'En Ciudad Destino', cuando: '7 De Septiembre 16:40' },
        { texto: 'Entregado En Destino', cuando: '7 De Septiembre 18:05' },
      ],
    },
  },
  {
    numero: '2088',
    fecha: isoDaysAgo(18),
    vendedor: 'Casa Del Sonido',
    estado: 'Enviado',
    requiereDespacho: true,
    productos: ['Audífonos Inalámbricos'],
    seguimiento: {
      numero: '44118',
      courier: 'Chilexpress',
      entrega: '22 De Octubre',
      destino: 'Santiago',
      eventos: [
        { texto: 'Pago Confirmado', cuando: '16 De Octubre 11:05' },
        { texto: 'Pedido Enviado', cuando: '17 De Octubre 09:40' },
      ],
    },
  },
  {
    numero: '1902',
    fecha: isoDaysAgo(55),
    vendedor: 'Librería Sur',
    estado: 'Recibido',
    requiereDespacho: false,
    productos: ['Café En Grano 1 Kg'],
  },
];
