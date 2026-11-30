import { createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import theme from '../../../theme/theme';
import AccountSidebar from './AccountSidebar';

function renderSidebar(current) {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(MemoryRouter, null, createElement(AccountSidebar, { current })),
    ),
  );
}

test('marca la sección actual y enlaza ventas y compras', () => {
  renderSidebar('compras');

  expect(screen.getByRole('link', { name: 'Mis Compras' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Mis Ventas' }).getAttribute('href')).toBe('/mis-ventas');
  expect(screen.getByRole('link', { name: 'Mi Perfil' }).getAttribute('href')).toBe('/perfil');
  expect(screen.getByRole('link', { name: 'Favoritos' }).getAttribute('href')).toBe('/favoritos');
  expect(screen.getByRole('link', { name: 'Centro De Ayuda' }).getAttribute('href')).toBe('/centro-de-ayuda');
});
