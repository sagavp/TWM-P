import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test } from 'vitest';
import theme from '../../theme/theme';
import { formatPickupLine, pickupDate } from './pickupDate/pickupDate';
import PurchaseDone from './PurchaseDone';

function renderDone(entry) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: [entry] },
        createElement(Routes, null, createElement(Route, { path: '/compra-terminada', element: createElement(PurchaseDone) })),
      ),
    ),
  );
}

test('confirma la compra del cliente y lleva a mis compras', () => {
  renderDone('/compra-terminada');

  expect(screen.getByRole('heading', { name: 'Confirmación De Compra' })).toBeTruthy();
  expect(screen.getByText('¡Cliente, Recibimos Tu Solicitud De Compra!')).toBeTruthy();
  expect(screen.getByText(formatPickupLine(pickupDate(), false))).toBeTruthy();
  expect(screen.getByText('Te Enviaremos Los Detalles Y Avances Al Correo cliente@enbu.cl')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Ir A Mis Compras' }).getAttribute('href')).toBe('/mis-compras');
});

test('anuncia la llegada cuando el pedido se despacha', () => {
  renderDone({
    pathname: '/compra-terminada',
    state: {
      nombre: 'Ana',
      correo: 'ana@correo.cl',
      retiro: 'Despacho A Domicilio',
      fecha: '2026-09-07',
    },
  });

  expect(screen.getByText('¡Ana, Recibimos Tu Solicitud De Compra!')).toBeTruthy();
  expect(screen.getByText('Llega Lunes 7 De Septiembre')).toBeTruthy();
  expect(screen.getByText('Te Enviaremos Los Detalles Y Avances Al Correo ana@correo.cl')).toBeTruthy();
});
