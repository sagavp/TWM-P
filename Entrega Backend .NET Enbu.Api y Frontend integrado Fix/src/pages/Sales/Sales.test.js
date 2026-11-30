import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../theme/theme';
import Sales from './Sales';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage() {
  return render(createElement(ThemeProvider, { theme }, createElement(MemoryRouter, null, createElement(Sales))));
}

test('lista las ventas del último mes y muestra el detalle de una orden', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderPage();

  expect(screen.getByRole('heading', { name: 'Mis Ventas' })).toBeTruthy();
  expect(screen.getByText('Camila Soto')).toBeTruthy();
  expect(screen.queryByText('Pedro Lagos')).toBeNull();

  fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: '1042' } });
  expect(screen.getByText('Camila Soto')).toBeTruthy();
  expect(screen.getByText('Andrés Muñoz')).toBeTruthy();

  fireEvent.change(screen.getByRole('textbox', { name: 'Número De Orden De Compra' }), {
    target: { value: '1042' },
  });
  expect(screen.getByText('Camila Soto')).toBeTruthy();
  expect(screen.queryByText('Andrés Muñoz')).toBeNull();

  fireEvent.change(screen.getByRole('textbox', { name: 'Número De Orden De Compra' }), {
    target: { value: '' },
  });
  fireEvent.change(screen.getByLabelText('Mostrar Por'), { target: { value: 'todas' } });
  expect(screen.getByText('Pedro Lagos')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Info 1042' }));
  expect(screen.getByText('Comprador: Camila Soto')).toBeTruthy();
  expect(screen.getByText('Estado: Entregado')).toBeTruthy();
  expect(screen.getByText('Requiere Despacho: Sí')).toBeTruthy();
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ numero: '1042', comprador: 'Camila Soto' }));

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
