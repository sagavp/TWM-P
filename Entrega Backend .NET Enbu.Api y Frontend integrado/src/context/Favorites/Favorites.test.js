import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { FavoritesProvider, useFavorites } from './Favorites';

function Probe() {
  const { ids, toggle } = useFavorites();
  return createElement(
    'button',
    {
      type: 'button',
      onClick: () => toggle({ id: 'cafe', name: 'Café En Grano 1 Kg' }),
    },
    ids.join(',') || 'vacio',
  );
}

test('guarda y quita un favorito', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  render(createElement(FavoritesProvider, null, createElement(Probe)));

  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('cafe');
  expect(log).toHaveBeenCalledWith({ favorito: 'cafe', nombre: 'Café En Grano 1 Kg', guardado: true });

  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('vacio');
  log.mockRestore();
});
