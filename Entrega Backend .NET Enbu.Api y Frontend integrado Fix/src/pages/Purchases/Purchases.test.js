import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../theme/theme';
import Purchases from './Purchases';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage() {
  return render(
    createElement(ThemeProvider, { theme }, createElement(MemoryRouter, null, createElement(Purchases))),
  );
}

test('lista las compras del último mes y avisa cuando no hay resultados', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderPage();

  expect(screen.getByRole('heading', { name: 'Mis Compras' })).toBeTruthy();
  expect(screen.getByText('Taller Andino')).toBeTruthy();
  expect(screen.queryByText('Librería Sur')).toBeNull();

  fireEvent.change(screen.getByRole('textbox', { name: 'Buscar' }), { target: { value: '2104' } });
  expect(screen.getByText('Casa Del Sonido')).toBeTruthy();

  fireEvent.change(screen.getByRole('textbox', { name: 'Número De Orden De Compra' }), {
    target: { value: '9999' },
  });
  expect(screen.getByText('No hay resultados')).toBeTruthy();
  expect(screen.queryByText('Taller Andino')).toBeNull();

  fireEvent.change(screen.getByRole('textbox', { name: 'Número De Orden De Compra' }), {
    target: { value: '' },
  });
  fireEvent.change(screen.getByLabelText('Mostrar Por'), { target: { value: 'todas' } });
  expect(screen.getByText('Librería Sur')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Info 2104' }));
  expect(screen.getByText('Vendedor: Taller Andino')).toBeTruthy();
  expect(screen.getByText('Estado: Entregado')).toBeTruthy();
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ numero: '2104', vendedor: 'Taller Andino' }));

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('abre el seguimiento del envío y muestra el resto del recorrido', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderPage();

  expect(screen.getByRole('link', { name: 'Calificar 2104' }).getAttribute('href')).toBe('/calificar/2104');
  expect(screen.queryByRole('link', { name: 'Calificar 2088' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Seguimiento 2104' }));
  expect(screen.getByText('Seguimiento De Envío 80030')).toBeTruthy();
  expect(screen.getByText('Courier Asignado: Starken')).toBeTruthy();
  expect(screen.queryByText('Entregado En Destino, 7 De Septiembre 18:05')).toBeNull();
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ tipo: 'seguimiento', orden: '2104', envio: '80030', courier: 'Starken' }),
  );

  fireEvent.click(screen.getByRole('button', { name: 'Ver Más Del Envío' }));
  expect(screen.getByText('Entregado En Destino, 7 De Septiembre 18:05')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Seguimiento' }));
  await waitFor(() => expect(screen.queryByText('Seguimiento De Envío 80030')).toBeNull());
});
