import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../theme/theme';
import Review from './Review';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderReview(path) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/calificar/:numero', element: createElement(Review) }),
          createElement(Route, { path: '/mis-compras', element: createElement('p', null, 'Mis Compras') }),
        ),
      ),
    ),
  );
}

test('pide estrellas y reseña antes de guardar la calificación', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderReview('/calificar/2104');

  expect(screen.getByText('Calificar')).toBeTruthy();
  expect(screen.getByPlaceholderText('Texto......')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(screen.getByText('Elige Una Calificación')).toBeTruthy();
  expect(screen.getByText('Escribe Tu Reseña')).toBeTruthy();
  expect(log).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '4 Estrellas' }));
  fireEvent.change(screen.getByLabelText('Deja Tu Reseña'), { target: { value: 'Llegó En Buen Estado' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

  expect(screen.getByText('Reseña Guardada')).toBeTruthy();
  expect(log).toHaveBeenCalledWith({
    tipo: 'resena',
    orden: '2104',
    vendedor: 'Taller Andino',
    productos: ['Notebook 14 Pulgadas'],
    estrellas: 4,
    comentario: 'Llegó En Buen Estado',
  });
});

test('volver regresa a mis compras', () => {
  renderReview('/calificar/2104');

  fireEvent.click(screen.getByRole('link', { name: 'Volver' }));
  expect(screen.getByText('Mis Compras')).toBeTruthy();
});
