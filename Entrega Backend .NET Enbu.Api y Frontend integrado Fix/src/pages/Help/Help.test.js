import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../theme/theme';
import Help from './Help';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage() {
  return render(createElement(ThemeProvider, { theme }, createElement(MemoryRouter, null, createElement(Help))));
}

async function pick(label, optionName) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const option = await screen.findByRole('option', { name: optionName });
  expect(screen.queryByRole('option', { name: (name) => name === label })).toBeNull();
  fireEvent.click(option);
}

test('permite escribir al vendedor y solicitar un reembolso de una compra entregada', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderPage();

  expect(screen.getByRole('heading', { name: 'Centro De Ayuda' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Centro De Ayuda' }).getAttribute('aria-current')).toBe('page');

  fireEvent.click(screen.getByRole('button', { name: 'Ir A Chatear Con El Vendedor' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(screen.getByText('Elige una orden')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();

  await pick('Orden', '2088 · Casa Del Sonido');
  fireEvent.change(screen.getByRole('textbox', { name: 'Escribe Tu Mensaje' }), {
    target: { value: '¿Cuándo llega el despacho?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(log).toHaveBeenCalledWith({
    tipo: 'mensaje',
    orden: '2088',
    vendedor: 'Casa Del Sonido',
    mensaje: '¿Cuándo llega el despacho?',
  });
  expect(screen.getByText('Mensaje Enviado')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Ir A Reembolso' }));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Orden Entregada' }));
  expect(await screen.findByRole('option', { name: '2104 · Notebook 14 Pulgadas' })).toBeTruthy();
  expect(screen.queryByRole('option', { name: /2088/ })).toBeNull();
  expect(screen.queryByRole('option', { name: (name) => name === 'Orden Entregada' })).toBeNull();
  fireEvent.click(screen.getByRole('option', { name: '2104 · Notebook 14 Pulgadas' }));
  await pick('Motivo', 'Producto Defectuoso');
  fireEvent.click(screen.getByRole('button', { name: 'Solicitar Reembolso' }));
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ tipo: 'reembolso', orden: '2104', estado: 'Solicitada', motivo: 'Producto Defectuoso' }),
  );
  expect(screen.getByText('Orden 2104: Solicitada')).toBeTruthy();
});
