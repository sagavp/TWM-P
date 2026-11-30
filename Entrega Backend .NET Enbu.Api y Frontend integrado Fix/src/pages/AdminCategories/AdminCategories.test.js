import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { CategoriesProvider } from '../../context/Categories/Categories';
import { NotificationProvider } from '../../context/Notification/Notification';
import { PeopleProvider } from '../../context/People/People';
import theme from '../../theme/theme';
import AdminCategories from './AdminCategories';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderCategories() {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(
        NotificationProvider,
        null,
        createElement(
          PeopleProvider,
          null,
          createElement(
            CategoriesProvider,
            null,
            createElement(MemoryRouter, null, createElement(AdminCategories)),
          ),
        ),
      ),
    ),
  );
}

test('crea, edita y elimina categorías jerárquicas con notificaciones', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  renderCategories();

  expect(screen.getByRole('heading', { name: 'Gestión De Categorías' })).toBeTruthy();
  expect(screen.getByText('Servicios Domésticos')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Nueva Categoría' }));
  fireEvent.change(screen.getByLabelText('Nombre De La Categoría'), { target: { value: 'Jardinería Hogar' } });
  fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'Plantas y herramientas' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Categoría' }));

  expect(await screen.findByText('Jardinería Hogar')).toBeTruthy();
  expect(screen.getByText('Categoría creada con éxito')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Editar Jardinería Hogar' }));
  fireEvent.change(screen.getByLabelText('Nombre De La Categoría'), { target: { value: 'Jardinería Y Exterior' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Categoría' }));
  expect(await screen.findByText('Jardinería Y Exterior')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Eliminar Jardinería Y Exterior' }));
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
  await waitFor(() => expect(screen.queryByText('Jardinería Y Exterior')).toBeNull());
}, 15000);
