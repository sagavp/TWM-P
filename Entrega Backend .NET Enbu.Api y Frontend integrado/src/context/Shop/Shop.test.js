import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { nextEstado, ShopProvider, transaccionDe, useShop } from './Shop';

test('avanza el despacho y marca la transacción', () => {
  expect(nextEstado('Recibido')).toBe('En Preparación');
  expect(nextEstado('Entregado')).toBe('Entregado');
  expect(transaccionDe('Entregado')).toBe('Completada');
  expect(transaccionDe('Enviado')).toBe('Pendiente');
  expect(transaccionDe('Cancelada')).toBe('Cancelada');
});

function Probe() {
  const shop = useShop();
  const order = shop.purchases.find((item) => item.numero === '2088');
  return createElement(
    'div',
    null,
    createElement('p', null, `${order.estado}:${order.estadoTransaccion}`),
    createElement('button', { onClick: () => shop.cancelPurchase('2088') }, 'cancelar'),
    createElement(
      'button',
      {
        onClick: () =>
          shop.updateTracking('2104', {
            numero: '80030',
            courier: 'Starken',
            entrega: '8 De Septiembre',
            destino: 'Chillán',
            eventos: [],
          }),
      },
      'envio',
    ),
    createElement('p', null, shop.purchases.find((item) => item.numero === '2104').seguimiento.entrega),
  );
}

test('el vendedor actualiza el envío y el cliente cancela un pedido pendiente', () => {
  render(createElement(ShopProvider, null, createElement(Probe)));
  expect(screen.getByText('Enviado:Pendiente')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'cancelar' }));
  expect(screen.getByText('Cancelada:Cancelada')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'envio' }));
  expect(screen.getByText('8 De Septiembre')).toBeTruthy();
});
