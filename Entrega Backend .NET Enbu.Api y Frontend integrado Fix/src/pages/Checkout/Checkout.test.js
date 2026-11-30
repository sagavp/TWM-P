import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { CartProvider, sampleCartLine } from '../../context/Cart/Cart';
import PurchaseDone from '../PurchaseDone/PurchaseDone';
import { formatPickupLine, pickupDate } from '../PurchaseDone/pickupDate/pickupDate';
import theme from '../../theme/theme';
import Checkout from './Checkout';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderCheckout(initialLines = [sampleCartLine]) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: ['/pago'] },
        createElement(
          CartProvider,
          { initialLines },
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/pago', element: createElement(Checkout) }),
            createElement(Route, { path: '/compra-terminada', element: createElement(PurchaseDone) }),
          ),
        ),
      ),
    ),
  );
}

test('exige entrega, retiro y medio antes de registrar el pago', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderCheckout();

  expect(screen.getByRole('heading', { name: 'Confirma Y Paga Tu Compra' })).toBeTruthy();
  expect(screen.getByText('Mejores Opciones De Entrega:')).toBeTruthy();
  expect(screen.getByText('Neto (Sin IVA):')).toBeTruthy();
  expect(screen.getByText('IVA (19%):')).toBeTruthy();
  expect(screen.getAllByText('$13.990').length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole('button', { name: 'Pagar Ahora' }));
  expect(screen.getByText('Indica El Punto De Entrega')).toBeTruthy();
  expect(screen.getByText('Elige Dónde Retirar El Producto')).toBeTruthy();
  expect(screen.getByText('Elige El Método De Pago')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Punto De Entrega'), { target: { value: 'Local 12, Santiago' } });
  fireEvent.change(screen.getByLabelText('Retirar El Producto'), { target: { value: 'Retiro En Tienda' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Tarjeta' }));
  fireEvent.change(screen.getByLabelText('Últimos 4 Dígitos'), { target: { value: '1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pagar Ahora' }));

  expect(screen.getByRole('heading', { name: 'Confirmación De Compra' })).toBeTruthy();
  expect(screen.getByText('¡Cliente, Recibimos Tu Solicitud De Compra!')).toBeTruthy();
  expect(screen.getByText(formatPickupLine(pickupDate(), false))).toBeTruthy();
  const payload = log.mock.calls[0][0];
  expect(payload).toEqual(
    expect.objectContaining({
      tipo: 'pago',
      puntoDeEntrega: 'Local 12, Santiago',
      retiro: 'Retiro En Tienda',
      medio: 'Tarjeta',
      ultimosDigitos: '1234',
      codigoTransferencia: null,
      envio: 0,
      total: 13990,
      productos: [expect.objectContaining({ nombre: 'Info Producto', cantidad: 1, color: 'Azul' })],
    }),
  );
  expect(payload.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(payload.neto + payload.iva).toBe(13990);
});

test('no cobra un carro vacío', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderCheckout([]);

  expect(screen.getAllByText('$0').length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText('Punto De Entrega'), { target: { value: 'Casa' } });
  fireEvent.change(screen.getByLabelText('Retirar El Producto'), { target: { value: 'Despacho A Domicilio' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Onepay' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pagar Ahora' }));
  expect(screen.getByText('Agrega Un Producto Para Continuar')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();
});
