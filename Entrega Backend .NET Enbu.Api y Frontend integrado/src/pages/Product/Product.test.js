import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { CartProvider } from '../../context/Cart/Cart';
import { FavoritesProvider } from '../../context/Favorites/Favorites';
import { PeopleContext } from '../../context/People/People';
import theme from '../../theme/theme';
import Product from './Product';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderProduct(path) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(
          FavoritesProvider,
          null,
          createElement(
            CartProvider,
            { initialLines: [] },
            createElement(Routes, null, createElement(Route, { path: '/producto/:id', element: createElement(Product) })),
          ),
        ),
      ),
    ),
  );
}

test('muestra la ficha, el stock de la variante y agrega al carrito', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderProduct('/producto/zapatillas');

  expect(screen.getByRole('heading', { name: 'Zapatillas Urbanas' })).toBeTruthy();
  expect(screen.getByText('Desde $ 49.990')).toBeTruthy();
  expect(screen.queryByLabelText('Talla')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Agregar Al Carrito' }));
  expect(screen.getByText('Elige una talla')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Talla'), { target: { value: '40' } });
  fireEvent.change(screen.getByLabelText('Color'), { target: { value: 'Blanco' } });
  expect(screen.getByText('Stock Disponible: 0')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Agregar Al Carrito' }).disabled).toBe(true);

  fireEvent.change(screen.getByLabelText('Color'), { target: { value: 'Negro' } });
  expect(screen.getByText('Stock Disponible: 2')).toBeTruthy();
  expect(screen.getByText('$ 49.990')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Agregar Al Carrito' }));
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ producto: 'zapatillas', talla: '40', color: 'Negro', cantidad: 1, precio: 49990 }),
  );

  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(screen.getByRole('button', { name: 'Guardado' })).toBeTruthy();
});

test('un producto sin variantes no pide talla ni color', () => {
  renderProduct('/producto/cafe');

  expect(screen.getByRole('heading', { name: 'Café En Grano 1 Kg' })).toBeTruthy();
  expect(screen.queryByLabelText('Talla')).toBeNull();
  expect(screen.queryByLabelText('Color')).toBeNull();
  expect(screen.getByText('Stock Disponible: 20')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Chat Con El Vendedor' }).getAttribute('href')).toBe(
    '/conversacion/cafe',
  );
  expect(screen.getByText(/Café en grano de 1 kg/)).toBeTruthy();
});

test('oculta la respuesta del vendedor para rol cliente y bloquea símbolos en preguntas y reseñas', () => {
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: ['/producto/cafe'] },
        createElement(
          PeopleContext.Provider,
          { value: { currentRole: 'cliente', currentUser: null } },
          createElement(
            FavoritesProvider,
            null,
            createElement(
              CartProvider,
              null,
              createElement(Routes, null, createElement(Route, { path: '/producto/:id', element: createElement(Product) })),
            ),
          ),
        ),
      ),
    ),
  );

  fireEvent.click(screen.getByRole('tab', { name: /Preguntas/ }));
  expect(screen.queryByPlaceholderText('Respuesta Del Vendedor')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Publicar Respuesta' })).toBeNull();

  const questionInput = screen.getByPlaceholderText('Escribe Tu Pregunta');
  fireEvent.change(questionInput, { target: { value: '¿Tienen stock? @#$%' } });
  expect(questionInput.value).toBe('¿Tienen stock? ');

  fireEvent.click(screen.getByRole('tab', { name: /Reseñas/ }));
  const reviewInput = screen.getByPlaceholderText('Escribe Tu Reseña');
  fireEvent.change(reviewInput, { target: { value: 'Muy bueno! @#$%' } });
  expect(reviewInput.value).toBe('Muy bueno! ');
});
