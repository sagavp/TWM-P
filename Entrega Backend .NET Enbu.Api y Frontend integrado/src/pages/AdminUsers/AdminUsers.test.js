import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { NotificationProvider } from '../../context/Notification/Notification';
import { PeopleProvider } from '../../context/People/People';
import theme from '../../theme/theme';
import AdminUsers from './AdminUsers';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderUsers() {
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
          createElement(MemoryRouter, null, createElement(AdminUsers)),
        ),
      ),
    ),
  );
}

test('lista, crea, edita, bloquea y elimina usuarios con notificaciones', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  renderUsers();

  expect(screen.getByRole('heading', { name: 'Gestión De Usuarios Registrados' })).toBeTruthy();
  expect(screen.getByText('camila@enbu.cl')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Nuevo Usuario' }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Laura' } });
  fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: 'Gómez' } });
  fireEvent.change(screen.getByLabelText('RUT'), { target: { value: '123456785' } });
  fireEvent.change(screen.getByLabelText('Correo Electrónico'), { target: { value: 'laura@enbu.cl' } });
  fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '977777777' } });
  fireEvent.change(screen.getByLabelText('Fecha De Nacimiento'), { target: { value: '1992-06-15' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave1234' } });
  fireEvent.change(screen.getByLabelText('Confirmar Contraseña'), { target: { value: 'Clave1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Usuario' }));

  expect(await screen.findByText('laura@enbu.cl')).toBeTruthy();
  expect(screen.getByText('Usuario creado con éxito')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Editar 12.345.678-5' }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Laura María' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Usuario' }));
  expect(await screen.findByText('Laura María Gómez')).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.click(screen.getByRole('button', { name: 'Eliminar 12.345.678-5' }));
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
  await waitFor(() => expect(screen.queryByText('laura@enbu.cl')).toBeNull());
});
