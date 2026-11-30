import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { FavoritesProvider } from '../../context/Favorites/Favorites';
import theme from '../../theme/theme';
import Favorites from './Favorites';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderPage(initialIds) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        MemoryRouter,
        null,
        createElement(FavoritesProvider, { initialIds }, createElement(Favorites)),
      ),
    ),
  );
}

test('muestra el aviso vacío y permite quitar un favorito', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const view = renderPage();

  expect(screen.getByRole('heading', { name: 'Favoritos' })).toBeTruthy();
  expect(screen.getByText('Todavía no tienes productos favoritos')).toBeTruthy();
  view.unmount();

  renderPage(['cafe']);
  expect(screen.getByText('Café En Grano 1 Kg')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Café En Grano 1 Kg de favoritos' }));
  expect(screen.getByText('Todavía no tienes productos favoritos')).toBeTruthy();
  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ favorito: 'cafe', guardado: false }),
  );
});
