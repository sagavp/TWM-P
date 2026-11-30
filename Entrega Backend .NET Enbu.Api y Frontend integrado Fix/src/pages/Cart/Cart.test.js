import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { CartProvider, sampleCartLine } from '../../context/Cart/Cart';
import { FavoritesProvider } from '../../context/Favorites/Favorites';
import theme from '../../theme/theme';
import Cart from './Cart';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderCart(initialLines = [sampleCartLine]) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: ['/carro'] },
        createElement(
          FavoritesProvider,
          null,
          createElement(
            CartProvider,
            { initialLines },
            createElement(
              Routes,
              null,
              createElement(Route, { path: '/carro', element: createElement(Cart) }),
              createElement(Route, { path: '/pago', element: createElement('p', null, 'Confirma Y Paga Tu Compra') }),
            ),
          ),
        ),
      ),
    ),
  );
}

test('muestra el carro del frame, actualiza el total y registra el pago', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderCart();

  expect(screen.getByText('Info Producto')).toBeTruthy();
  expect(screen.getAllByText('$13.990')).toHaveLength(2);
  expect(screen.getByRole('heading', { name: 'Resumen De Tu Compra' })).toBeTruthy();
  expect(screen.getByText('El Pago Es 100% Seguro')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Aumentar Cantidad De Info Producto' }));
  expect(screen.getAllByText('$27.980')).toHaveLength(2);
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ carro: 'info-producto', cantidad: 2, precio: 13990 }),
  );

  fireEvent.click(screen.getByRole('button', { name: 'Proceder Con El Pago' }));
  expect(screen.getByText('Confirma Y Paga Tu Compra')).toBeTruthy();
  expect(log).not.toHaveBeenCalledWith(expect.objectContaining({ tipo: 'pago' }));
});

test('no envía el pago si el carro está vacío', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderCart([]);

  expect(screen.getByText('Tu Carro Está Vacío')).toBeTruthy();
  expect(screen.getAllByText('$0').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Proceder Con El Pago' }));
  expect(screen.getByText('Agrega Un Producto Para Continuar')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();
});
