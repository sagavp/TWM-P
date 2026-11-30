import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import { PeopleProvider } from '../../../context/People/People';
import theme from '../../../theme/theme';
import AdminLayout from './AdminLayout';

test('muestra la barra de navegación del administrador y el título', () => {
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        PeopleProvider,
        null,
        createElement(
          MemoryRouter,
          { initialEntries: ['/admin'] },
          createElement(AdminLayout, { title: 'Resumen General' }, createElement('p', null, 'Contenido')),
        ),
      ),
    ),
  );

  expect(screen.getByText('Panel De Administración')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Resumen General' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/admin');
  expect(screen.getByRole('link', { name: 'Usuarios' }).getAttribute('href')).toBe('/admin/usuarios');
  expect(screen.getByRole('link', { name: 'Categorías' }).getAttribute('href')).toBe('/admin/categorias');
  fireEvent.click(screen.getByRole('button', { name: 'Cerrar Sesión' }));
});
