import { createElement } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import theme from '../../../../theme/theme';
import RegisterForm from './RegisterForm';

afterEach(() => {
  vi.restoreAllMocks();
});

function renderForm() {
  return render(
    createElement(
      ThemeProvider,
      { theme },
      createElement(MemoryRouter, null, createElement(RegisterForm)),
    ),
  );
}

test('imprime en consola los datos capturados al registrarse con contraseña y hash bcrypt, y muestra mensaje de éxito', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  renderForm();

  fireEvent.change(screen.getByPlaceholderText('Nombre'), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByPlaceholderText('Apellido'), { target: { value: 'Pérez' } });
  fireEvent.change(screen.getByPlaceholderText('Rut'), { target: { value: '123456785' } });
  fireEvent.change(screen.getByPlaceholderText('Correo Electrónico'), {
    target: { value: 'ana@correo.cl' },
  });
  fireEvent.change(screen.getByLabelText('Fecha De Nacimiento'), { target: { value: '1990-05-01' } });
  fireEvent.change(screen.getByPlaceholderText('Teléfono'), { target: { value: '912345678' } });
  fireEvent.change(screen.getByPlaceholderText('Calle'), { target: { value: 'Los Aromos' } });
  fireEvent.change(screen.getByPlaceholderText('Número'), { target: { value: '45' } });
  fireEvent.change(screen.getByLabelText('Región'), { target: { value: 'Metropolitana' } });
  fireEvent.change(screen.getByLabelText('Comuna'), { target: { value: 'Santiago' } });
  fireEvent.change(screen.getByPlaceholderText('Contraseña'), { target: { value: 'Secreta123' } });
  fireEvent.change(screen.getByPlaceholderText('Confirmar Contraseña'), {
    target: { value: 'Secreta123' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Registrarse' }));

  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({
      nombre: 'Ana',
      apellido: 'Pérez',
      rut: '12.345.678-5',
      correo: 'ana@correo.cl',
      fechaNacimiento: '1990-05-01',
      esMayorDeEdad: true,
      telefono: '+56912345678',
      direccion: { calle: 'Los Aromos', numero: '45', comuna: 'Santiago', region: 'Metropolitana' },
      roles: ['cliente'],
      passwordHash: expect.stringMatching(/^\$2[aby]\$/),
    }),
  );
  expect(log.mock.calls[0][0]).not.toHaveProperty('password');
  expect(await screen.findByText('Cuenta registrada con éxito')).toBeTruthy();
});

test('filtra caracteres inválidos, autocompleta +569 y rechaza fechas futuras en el registro', () => {
  renderForm();

  expect(screen.getByPlaceholderText('Teléfono').value).toBe('+569');

  fireEvent.change(screen.getByPlaceholderText('Nombre'), { target: { value: "Ana'-123!" } });
  expect(screen.getByPlaceholderText('Nombre').value).toBe('Ana');

  fireEvent.change(screen.getByPlaceholderText('Apellido'), { target: { value: "Pérez'-99" } });
  expect(screen.getByPlaceholderText('Apellido').value).toBe('Pérez');

  fireEvent.change(screen.getByPlaceholderText('Teléfono'), { target: { value: '+56912abc345678' } });
  expect(screen.getByPlaceholderText('Teléfono').value).toBe('+56912345678');

  fireEvent.change(screen.getByPlaceholderText('Calle'), { target: { value: 'Los Aromos #$%' } });
  expect(screen.getByPlaceholderText('Calle').value).toBe('Los Aromos ');

  fireEvent.change(screen.getByPlaceholderText('Número'), { target: { value: '45abc' } });
  expect(screen.getByPlaceholderText('Número').value).toBe('45');

  fireEvent.change(screen.getByLabelText('Fecha De Nacimiento'), { target: { value: '2099-01-01' } });
  fireEvent.click(screen.getByRole('button', { name: 'Registrarse' }));
  expect(screen.getByText('La fecha de nacimiento no puede ser futura')).toBeTruthy();
});
