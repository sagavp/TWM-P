import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import UserDialog from './UserDialog';

afterEach(() => {
  vi.restoreAllMocks();
});

test('valida y crea un usuario con RUT formateado, contraseña en consola y hash bcrypt', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const onSave = vi.fn();
  render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(UserDialog, { open: true, user: null, onClose: () => {}, onSave }),
    ),
  );

  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Mario99' } });
  expect(screen.getByLabelText('Nombre').value).toBe('Mario');

  fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: 'Rojas' } });
  fireEvent.change(screen.getByLabelText('RUT'), { target: { value: '198765430' } });
  expect(screen.getByLabelText('RUT').value).toBe('19.876.543-0');

  fireEvent.change(screen.getByLabelText('Correo Electrónico'), { target: { value: 'mario@enbu.cl' } });
  fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '955555555' } });
  fireEvent.change(screen.getByLabelText('Fecha De Nacimiento'), { target: { value: '1995-04-12' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave1234' } });
  fireEvent.change(screen.getByLabelText('Confirmar Contraseña'), { target: { value: 'Clave1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar Usuario' }));

  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      rut: '19.876.543-0',
      nombre: 'Mario',
      apellido: 'Rojas',
      correo: 'mario@enbu.cl',
      telefonos: ['955555555'],
      password: 'Clave1234',
      passwordHash: expect.stringMatching(/^\$2[aby]\$/),
    }),
    false,
  );
  expect(log).toHaveBeenCalled();
  expect(log.mock.calls[0][0]).not.toHaveProperty('password');
});
